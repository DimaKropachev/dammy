package domain

import (
	"errors"
	"fmt"
	"strings"
)

type Problem string

func (e Problem) Error() string { return string(e) }

var ErrMissing = errors.New("not found")

// Monetary values are integer kopecks, including per-copy adjustments.
type Choice struct {
	Name  string `json:"name"`
	Extra int64  `json:"extra"`
}
type Group struct {
	Name    string   `json:"name"`
	Choices []Choice `json:"choices"`
}
type Product struct {
	ID          int64   `json:"id"`
	Name        string  `json:"name"`
	Category    string  `json:"category"`
	Description string  `json:"description"`
	Image       string  `json:"image"`
	Price       int64   `json:"price"`
	Minimum     int     `json:"minimum"`
	Options     []Group `json:"options"`
	Active      bool    `json:"active"`
	Version     int     `json:"version"`
}

func valid(s string, max int) bool { return strings.TrimSpace(s) != "" && len([]rune(s)) <= max }
func (p Product) Validate() error {
	if !valid(p.Name, 80) || !valid(p.Category, 50) || !valid(p.Description, 500) || p.Price < 1 || p.Price > 10000000 || p.Minimum < 1 || p.Minimum > 100000 || len(p.Options) > 10 || p.Options == nil {
		return Problem("Проверьте название, описание, цену и минимальный тираж")
	}
	switch p.Image {
	case "booklets", "cards", "flyers", "books", "stickers", "cups", "posters", "bags", "shirts":
	default:
		return Problem("Выберите изображение")
	}
	names := map[string]bool{}
	for _, g := range p.Options {
		if !valid(g.Name, 50) || names[g.Name] || len(g.Choices) == 0 || len(g.Choices) > 20 {
			return Problem("Проверьте названия и варианты параметров")
		}
		names[g.Name] = true
		seen := map[string]bool{}
		for i, c := range g.Choices {
			if !valid(c.Name, 80) || seen[c.Name] || c.Extra < 0 || c.Extra > 10000000 || i == 0 && c.Extra != 0 {
				return Problem("Укажите уникальные варианты. Первый вариант должен быть без доплаты")
			}
			seen[c.Name] = true
		}
	}
	return nil
}

type Selection struct {
	ProductID int64 `json:"productId"`
	Version   int   `json:"version"`
	Quantity  int   `json:"quantity"`
	Choices   []int `json:"choices"`
	Rush      bool  `json:"rush"`
}
type Line struct {
	Selection
	Name    string   `json:"name"`
	Image   string   `json:"image"`
	Details []string `json:"details"`
	Amount  int64    `json:"amount"`
	Files   []File   `json:"files"`
}

func (p Product) Calculate(s Selection) (Line, error) {
	var l Line
	if !p.Active || p.ID != s.ProductID {
		return l, Problem("Товар недоступен. Удалите его из корзины")
	}
	if p.Version != s.Version {
		return l, Problem("Условия изменились. Настройте товар заново")
	}
	if s.Quantity < p.Minimum || s.Quantity > 100000 {
		return l, Problem(fmt.Sprintf("Допустимый тираж от %d до 100 000 шт.", p.Minimum))
	}
	if len(s.Choices) != len(p.Options) {
		return l, Problem("Укажите все параметры")
	}
	unit := p.Price
	l = Line{Selection: s, Name: p.Name, Image: p.Image, Details: []string{}, Files: []File{}}
	for i, g := range p.Options {
		k := s.Choices[i]
		if k < 0 || k >= len(g.Choices) {
			return Line{}, Problem("Недопустимый вариант")
		}
		c := g.Choices[k]
		unit += c.Extra
		l.Details = append(l.Details, g.Name+" • "+c.Name)
	}
	l.Amount = unit * int64(s.Quantity)
	if s.Rush {
		l.Amount = (l.Amount*130 + 50) / 100
	}
	return l, nil
}

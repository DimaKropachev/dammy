package domain

import (
	"regexp"
	"strings"
	"time"
)

type User struct {
	ID       int64  `json:"id"`
	Email    string `json:"email"`
	Name     string `json:"name"`
	Role     string `json:"role"`
	Phone    string `json:"phone"`
	Verified bool   `json:"verified"`
	Hash     []byte `json:"-"`
}

func (u User) Admin() bool { return u.Role == "admin" }

type File struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Size int    `json:"size"`
	Data []byte `json:"-"`
}
type Contact struct {
	Name     string `json:"name"`
	Phone    string `json:"phone"`
	Comment  string `json:"comment"`
	Delivery string `json:"delivery"`
	Address  string `json:"address"`
	Payment  string `json:"payment"`
}
type Event struct {
	Status string    `json:"status"`
	At     time.Time `json:"at"`
}
type Order struct {
	ID    int64  `json:"id"`
	Owner int64  `json:"-"`
	Email string `json:"email"`
	Contact
	Lines    []Line  `json:"lines"`
	Total    int64   `json:"total"`
	Spent    int64   `json:"spent"`
	Shipping int64   `json:"shipping"`
	History  []Event `json:"history"`
}
type Settings struct {
	SMS     string `json:"sms"`
	Pickup  string `json:"pickup"`
	Courier int64  `json:"courier"`
}

var phone = regexp.MustCompile(`^\+?[0-9]{10,15}$`)

func (c Contact) Validate() error {
	clean := strings.NewReplacer(" ", "", "-", "", "(", "", ")", "").Replace(c.Phone)
	if !valid(c.Name, 80) || len(c.Phone) > 40 || !phone.MatchString(clean) {
		return Problem("Укажите имя и телефон из 10–15 цифр")
	}
	if len([]rune(c.Comment)) > 1000 || len([]rune(c.Address)) > 300 {
		return Problem("Слишком длинный комментарий или адрес")
	}
	if c.Delivery != "pickup" && (c.Delivery != "courier" || !valid(c.Address, 300)) {
		return Problem("Укажите способ получения и адрес курьера")
	}
	if c.Payment != "cash" && c.Payment != "card" {
		return Problem("Выберите способ оплаты при получении")
	}
	return nil
}

func CanChange(from, to string) bool {
	switch from {
	case "new":
		return to == "accepted" || to == "cancelled"
	case "accepted":
		return to == "printing" || to == "cancelled"
	case "printing":
		return to == "ready" || to == "cancelled"
	case "ready":
		return to == "completed" || to == "cancelled"
	}
	return false
}

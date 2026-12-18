package usecase

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"path/filepath"
	"printly/internal/domain"
	"regexp"
	"strings"
)

type Checkout struct {
	domain.Contact
	Items    []domain.Selection `json:"items"`
	Spend    int64              `json:"spend"`
	Expected int64              `json:"expected"`
	Key      string             `json:"key"`
}

var keyPattern = regexp.MustCompile("^[A-Za-z0-9_-]{16,80}$")

const MaxFile = 10 << 20
const MaxTotal = 40 << 20

func validateFile(f *domain.File) error {
	mime := map[string]string{".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".pdf": "application/pdf"}
	if len(f.Data) == 0 || len(f.Data) > MaxFile || len(f.Name) > 240 || strings.ContainsAny(f.Name, "/\\\r\n") || mime[strings.ToLower(filepath.Ext(f.Name))] != http.DetectContentType(f.Data) {
		return domain.Problem("Нужен файл PDF, PNG или JPEG размером до 10 МБ с корректным расширением")
	}
	id := make([]byte, 16)
	rand.Read(id)
	f.ID = hex.EncodeToString(id)
	f.Size = len(f.Data)
	return nil
}
func (s Service) Place(ctx context.Context, u domain.User, c Checkout, files [][]domain.File) (domain.Order, error) {
	var o domain.Order
	if u.ID <= 0 {
		return o, Forbidden
	}
	if err := c.Contact.Validate(); err != nil {
		return o, err
	}
	if !keyPattern.MatchString(c.Key) || len(c.Items) < 1 || len(c.Items) > 20 || len(files) != len(c.Items) {
		return o, domain.Problem("Проверьте корзину. Допускается от 1 до 20 позиций")
	}
	o.Owner = u.ID
	o.Email = u.Email
	o.Contact = c.Contact
	if o.Delivery == "courier" {
		o.Shipping = s.Settings.Courier
	} else {
		o.Address = ""
	}
	o.Total = o.Shipping
	size := 0
	for i, item := range c.Items {
		l, err := s.Quote(ctx, item)
		if err != nil {
			return o, err
		}
		if len(files[i]) < 1 || len(files[i]) > 5 {
			return o, domain.Problem("Прикрепите от 1 до 5 макетов для каждой позиции")
		}
		for _, f := range files[i] {
			if err := validateFile(&f); err != nil {
				return o, err
			}
			size += f.Size
			if size > MaxTotal {
				return o, domain.Problem("Общий размер файлов превышает 40 МБ")
			}
			l.Files = append(l.Files, f)
		}
		o.Total += l.Amount
		o.Lines = append(o.Lines, l)
	}
	if err := o.Redeem(c.Spend); err != nil {
		return o, err
	}
	if o.Total != c.Expected {
		return o, domain.Problem("Сумма изменилась. Обновите страницу и проверьте корзину")
	}
	return s.orders.CreateOrder(ctx, c.Key, o)
}

func (s Service) List(ctx context.Context, u domain.User, all bool) ([]domain.Order, error) {
	if u.ID <= 0 || (all && !u.Staff()) {
		return nil, Forbidden
	}
	owner := u.ID
	if all {
		owner = 0
	}
	return s.orders.Orders(ctx, owner)
}

func (s Service) Download(ctx context.Context, u domain.User, id string) (domain.File, error) {
	if u.ID <= 0 {
		return domain.File{}, Forbidden
	}
	owner := u.ID
	if u.Staff() {
		owner = 0
	}
	return s.orders.Attachment(ctx, owner, id)
}
func (s Service) Advance(ctx context.Context, u domain.User, id int64, from, to string) error {
	if !u.Staff() {
		return Forbidden
	}
	if !domain.CanChange(from, to) {
		return domain.Problem("Недопустимый переход статуса")
	}
	return s.orders.Change(ctx, id, from, to)
}

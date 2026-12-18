package usecase

import (
	"context"
	"printly/internal/domain"
	"testing"
)

type fake struct {
	Catalog
	OrderRepository
	count int
}

func (f *fake) Product(context.Context, int64) (domain.Product, error) {
	return domain.Samples()[0], nil
}
func (f *fake) CreateOrder(_ context.Context, _ string, o domain.Order) (domain.Order, error) {
	f.count++
	return o, nil
}
func TestPlace(t *testing.T) {
	db := &fake{}
	service := New(nil, db, db, domain.Settings{Courier: 35000})
	ctx := context.Background()
	user := domain.User{ID: 5}
	c := Checkout{Contact: domain.Contact{Name: "Test", Phone: "+7 999 123-45-67", Payment: "card", Delivery: "courier", Address: "Street 1"}, Key: "0123456789abcdefgh", Items: []domain.Selection{{Quantity: 100, Choices: []int{0, 0, 0, 0, 0}}}, Expected: 94000}
	files := [][]domain.File{{{Name: "sample.pdf", Data: []byte("%PDF-1.6")}}}
	if _, err := service.Place(ctx, user, c, [][]domain.File{{}}); err == nil {
		t.Fatal("missing layout")
	}
	files[0][0].Name = "file.jpg"
	if _, err := service.Place(ctx, user, c, files); err == nil {
		t.Fatal("extension mismatch")
	}
	files[0][0].Name = "sample.pdf"
	c.Expected = 1
	if _, err := service.Place(ctx, user, c, files); err == nil {
		t.Fatal("forged total")
	}
	c.Expected = 94000
	o, err := service.Place(ctx, user, c, files)
	if err != nil || o.Total != 94000 || db.count != 1 || o.Owner != user.ID {
		t.Fatalf("%+v %v", o, err)
	}
	if service.Advance(ctx, user, 1, "new", "accepted") != Forbidden {
		t.Fatal("client changed status")
	}
}

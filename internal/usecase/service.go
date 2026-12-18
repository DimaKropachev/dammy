package usecase

import (
	"context"
	"printly/internal/domain"
	"time"
)

type Accounts interface {
	Profile(context.Context, int64) (domain.Profile, error)
	Seen(context.Context, int64, time.Time) error
	Clients(context.Context) ([]domain.Client, error)
	Rename(context.Context, int64, string) error
	SaveCode(context.Context, string, []byte) error
	CheckCode(context.Context, string, []byte) error
	CreateUser(context.Context, domain.User) (domain.User, error)
	ByEmail(context.Context, string) (domain.User, error)
	SaveSession(context.Context, int64, []byte) error
	Current(context.Context, []byte) (domain.User, error)
	Revoke(context.Context, []byte) error
}
type Catalog interface {
	Products(context.Context, bool) ([]domain.Product, error)
	Product(context.Context, int64) (domain.Product, error)
	SaveProduct(context.Context, domain.Product) error
}
type OrderRepository interface {
	CreateOrder(context.Context, string, domain.Order) (domain.Order, error)
	Orders(context.Context, int64) ([]domain.Order, error)
	Change(context.Context, int64, string, string) error
	Attachment(context.Context, int64, string) (domain.File, error)
}
type Service struct {
	accounts Accounts
	catalog  Catalog
	orders   OrderRepository
	SMS      Sender
	Settings domain.Settings
}

func New(accounts Accounts, catalog Catalog, orders OrderRepository, settings domain.Settings) *Service {
	return &Service{accounts: accounts, catalog: catalog, orders: orders, Settings: settings}
}

func (s Service) Products(ctx context.Context, u domain.User, includeHidden bool) ([]domain.Product, error) {
	if includeHidden && !u.Admin() {
		return nil, Forbidden
	}
	return s.catalog.Products(ctx, includeHidden)
}

const Forbidden = domain.Problem("Нет доступа")

func (s Service) SaveProduct(ctx context.Context, u domain.User, p domain.Product) error {
	if !u.Admin() {
		return Forbidden
	}
	if err := p.Validate(); err != nil {
		return err
	}
	return s.catalog.SaveProduct(ctx, p)
}
func (s Service) Quote(ctx context.Context, item domain.Selection) (domain.Line, error) {
	p, err := s.catalog.Product(ctx, item.ProductID)
	if err != nil {
		return domain.Line{}, err
	}
	return p.Calculate(item)
}

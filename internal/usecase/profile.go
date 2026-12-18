package usecase

import (
	"context"
	"crypto/rand"
	"fmt"
	"math/big"
	"printly/internal/domain"
	"regexp"
	"strings"
	"time"
)

type Sender interface {
	Send(context.Context, string, string) error
}

var russianPhone = regexp.MustCompile("^7[0-9]{10}$")

func normalize(v string) string {
	p := strings.NewReplacer(" ", "", "-", "", "(", "", ")", "").Replace(strings.TrimSpace(v))
	p = strings.TrimPrefix(p, "+")
	if len(p) == 11 && p[0] == '8' {
		p = "7" + p[1:]
	}
	if len(p) == 10 {
		p = "7" + p
	}
	return p
}
func (s Service) Code(ctx context.Context, number string) (string, error) {
	phone := normalize(number)
	if !russianPhone.MatchString(phone) {
		return "", domain.Problem("Укажите телефон в формате +7 999 123-45-67")
	}
	demo := s.Settings.SMS == "demo"
	if !demo && s.SMS == nil {
		return "", domain.Problem("Подтверждение телефона отключено")
	}
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	code := fmt.Sprintf("%06d", n)
	if err = s.accounts.SaveCode(ctx, phone, Digest(s.Settings.SMS+":"+phone+":"+code)); err != nil {
		return "", err
	}
	if demo {
		return code, nil
	}
	if err = s.SMS.Send(ctx, phone, code); err != nil {
		return "", domain.Problem("Не удалось отправить SMS. Повторите через минуту")
	}
	return "", nil
}
func (s Service) Profile(ctx context.Context, u domain.User) (domain.Profile, error) {
	if u.ID <= 0 {
		return domain.Profile{}, Forbidden
	}
	return s.accounts.Profile(ctx, u.ID)
}
func (s Service) Seen(ctx context.Context, u domain.User, until time.Time) error {
	if u.ID <= 0 {
		return Forbidden
	}
	return s.accounts.Seen(ctx, u.ID, until)
}
func (s Service) Rename(ctx context.Context, u domain.User, name string) error {
	name = strings.TrimSpace(name)
	if u.ID <= 0 {
		return Forbidden
	}
	if name == "" || len([]rune(name)) > 80 {
		return domain.Problem("Укажите имя до 80 символов")
	}
	return s.accounts.Rename(ctx, u.ID, name)
}
func (s Service) Clients(ctx context.Context, u domain.User) ([]domain.Client, error) {
	if !u.Staff() {
		return nil, Forbidden
	}
	return s.accounts.Clients(ctx)
}

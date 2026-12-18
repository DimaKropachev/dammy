package usecase

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"golang.org/x/crypto/bcrypt"
	"net/mail"
	"printly/internal/domain"
	"strings"
)

type Credentials struct {
	Phone    string `json:"phone"`
	Code     string `json:"code"`
	Email    string `json:"email"`
	Password string `json:"password"`
	Name     string `json:"name"`
}

func (c Credentials) user(role string) (domain.User, error) {
	email := strings.ToLower(strings.TrimSpace(c.Email))
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email || len(email) > 254 || !strings.Contains(strings.SplitN(email, "@", 2)[1], ".") {
		return domain.User{}, domain.Problem("Проверьте электронную почту")
	}
	name := strings.TrimSpace(c.Name)
	if len(name) == 0 || len([]rune(name)) > 80 {
		return domain.User{}, domain.Problem("Укажите имя до 80 символов")
	}
	if len([]rune(c.Password)) < 8 || len(c.Password) > 72 {
		return domain.User{}, domain.Problem("Пароль должен содержать от 8 символов до 72 байт")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(c.Password), bcrypt.DefaultCost)
	return domain.User{Email: email, Name: name, Role: role, Hash: hash}, err
}

func (s Service) Bootstrap(ctx context.Context, c Credentials) error {
	return s.BootstrapRole(ctx, c, "admin")
}
func (s Service) BootstrapRole(ctx context.Context, c Credentials, role string) error {
	if role != "admin" && role != "manager" {
		return Forbidden
	}
	u, err := s.accounts.ByEmail(ctx, strings.ToLower(strings.TrimSpace(c.Email)))
	if err == nil {
		if u.Role != role {
			return errors.New("staff email already registered for another role")
		}
		return nil
	}
	if !errors.Is(err, domain.ErrMissing) {
		return err
	}
	u, err = c.user(role)
	if err != nil {
		return err
	}
	_, err = s.accounts.CreateUser(ctx, u)
	return err
}
func (s Service) Current(ctx context.Context, token string) (domain.User, error) {
	return s.accounts.Current(ctx, Digest(token))
}

func (s Service) SignOut(ctx context.Context, token string) error {
	return s.accounts.Revoke(ctx, Digest(token))
}
func Digest(token string) []byte { sum := sha256.Sum256([]byte(token)); return sum[:] }
func (s Service) Authenticate(ctx context.Context, c Credentials, register bool) (domain.User, string, error) {
	var u domain.User
	var err error
	if register {
		u, err = c.user("client")
		if err == nil && s.Settings.SMS != "" {
			u.Phone = normalize(c.Phone)
			if !russianPhone.MatchString(u.Phone) || len(c.Code) != 6 {
				return domain.User{}, "", domain.Problem("Подтвердите телефон шестизначным кодом")
			}
			err = s.accounts.CheckCode(ctx, u.Phone, Digest(s.Settings.SMS+":"+u.Phone+":"+c.Code))
			u.Verified = err == nil && s.Settings.SMS == "exolve"
		}
		if err == nil {
			u, err = s.accounts.CreateUser(ctx, u)
		}
	} else {
		login := strings.ToLower(strings.TrimSpace(c.Email))
		if !strings.Contains(login, "@") {
			login = normalize(login)
		}
		u, err = s.accounts.ByEmail(ctx, login)
		if errors.Is(err, domain.ErrMissing) || err == nil && (len(c.Password) > 72 || bcrypt.CompareHashAndPassword(u.Hash, []byte(c.Password)) != nil) {
			err = domain.Problem("Проверьте логин и пароль")
		}
	}
	if err != nil {
		return domain.User{}, "", err
	}
	token := make([]byte, 32)
	rand.Read(token)
	value := hex.EncodeToString(token)
	return u, value, s.accounts.SaveSession(ctx, u.ID, Digest(value))
}

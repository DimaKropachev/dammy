package postgres

import (
	"context"
	"errors"
	"github.com/jackc/pgx/v5/pgconn"
	"printly/internal/domain"
)

func (s *Store) CreateUser(ctx context.Context, u domain.User) (domain.User, error) {
	err := s.db.QueryRow(ctx, "INSERT INTO accounts(email,name,role,password_hash,phone,phone_verified) VALUES($1,$2,$3,$4,NULLIF($5,''),$6) RETURNING id", u.Email, u.Name, u.Role, u.Hash, u.Phone, u.Verified).Scan(&u.ID)
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		err = domain.Problem("Этот телефон или почта уже зарегистрированы")
	}
	return u, err
}
func (s *Store) ByEmail(ctx context.Context, email string) (u domain.User, err error) {
	err = s.db.QueryRow(ctx, "SELECT id,email,name,role,password_hash,coalesce(phone,''),phone_verified FROM accounts WHERE email=$1 OR phone=$1", email).Scan(&u.ID, &u.Email, &u.Name, &u.Role, &u.Hash, &u.Phone, &u.Verified)
	return u, missing(err)
}
func (s *Store) SaveSession(ctx context.Context, id int64, digest []byte) error {
	_, err := s.db.Exec(ctx, "WITH expired AS (DELETE FROM sessions WHERE expires<=now()) INSERT INTO sessions(owner,digest) VALUES($1,$2)", id, digest)
	return err
}
func (s *Store) Current(ctx context.Context, digest []byte) (u domain.User, err error) {
	err = s.db.QueryRow(ctx, "SELECT id,email,name,role,coalesce(phone,''),phone_verified FROM accounts JOIN sessions ON owner=id WHERE digest=$1 AND expires>now()", digest).Scan(&u.ID, &u.Email, &u.Name, &u.Role, &u.Phone, &u.Verified)
	return u, missing(err)
}
func (s *Store) Revoke(ctx context.Context, digest []byte) error {
	_, err := s.db.Exec(ctx, "DELETE FROM sessions WHERE digest=$1", digest)
	return err
}

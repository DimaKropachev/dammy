package postgres

import (
	"context"
	"github.com/jackc/pgx/v5"
	"printly/internal/domain"
	"time"
)

func (s *Store) Profile(ctx context.Context, id int64) (p domain.Profile, err error) {
	err = s.db.QueryRow(ctx, "SELECT balance FROM bonus_accounts WHERE owner=$1", id).Scan(&p.Balance)
	if err != nil {
		return p, missing(err)
	}
	rows, err := s.db.Query(ctx, "SELECT order_id,reason,points,created FROM bonus_ledger WHERE owner=$1 ORDER BY created DESC", id)
	if err != nil {
		return p, err
	}
	p.Ledger, err = pgx.CollectRows(rows, pgx.RowToStructByPos[domain.Entry])
	if err != nil {
		return p, err
	}
	rows, err = s.db.Query(ctx, "SELECT order_id,status,at,coalesce(at<=seen_until,false) FROM notifications JOIN accounts ON owner=id WHERE owner=$1 ORDER BY at DESC", id)
	if err != nil {
		return p, err
	}
	p.Notices, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (n domain.Notice, err error) {
		err = row.Scan(&n.OrderID, &n.Status, &n.At, &n.Read)
		return
	})
	return
}
func (s *Store) Seen(ctx context.Context, id int64, until time.Time) error {
	_, err := s.db.Exec(ctx, "UPDATE accounts SET seen_until=greatest(seen_until,least($2,now())) WHERE id=$1", id, until)
	return err
}
func (s *Store) Rename(ctx context.Context, id int64, name string) error {
	_, err := s.db.Exec(ctx, "UPDATE accounts SET name=$2 WHERE id=$1", id, name)
	return err
}
func (s *Store) Clients(ctx context.Context) ([]domain.Client, error) {
	rows, err := s.db.Query(ctx, `SELECT a.name,a.email,coalesce(a.phone,(SELECT contact->>'phone' FROM orders WHERE owner=a.id ORDER BY id DESC LIMIT 1),''),b.balance FROM accounts a JOIN bonus_accounts b ON a.id=b.owner WHERE a.role='client' ORDER BY a.id DESC`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[domain.Client])
}
func (s *Store) SaveCode(ctx context.Context, phone string, hash []byte) error {
	tag, err := s.db.Exec(ctx, `INSERT INTO phone_codes(phone,digest) VALUES ($1,$2) ON CONFLICT(phone) DO UPDATE SET digest=$2,issued=now(),attempts=0 WHERE phone_codes.issued < now()-interval '60 seconds'`, phone, hash)
	if err == nil && tag.RowsAffected() == 0 {
		return domain.Problem("Запросите новый код через минуту")
	}
	return err
}
func (s *Store) CheckCode(ctx context.Context, phone string, hash []byte) error {
	var ok bool
	err := s.db.QueryRow(ctx, `UPDATE phone_codes SET attempts=CASE WHEN digest=$2 THEN 5 ELSE attempts+1 END WHERE phone=$1 AND attempts<5 AND issued>now()-interval '5 minutes' RETURNING digest=$2`, phone, hash).Scan(&ok)
	if err != nil && err != pgx.ErrNoRows {
		return err
	}
	if !ok {
		return domain.Problem("Код неверный или устарел")
	}
	return nil
}

package postgres

import (
	"context"
	"github.com/jackc/pgx/v5"
	"printly/internal/domain"
)

const orderQuery = "SELECT o.id,owner,a.email,contact,lines,total,shipping,history,spent FROM orders o JOIN accounts a ON a.id=o.owner "

func readOrder(r pgx.Row) (o domain.Order, err error) {
	err = r.Scan(&o.ID, &o.Owner, &o.Email, &o.Contact, &o.Lines, &o.Total, &o.Shipping, &o.History, &o.Spent)
	return o, missing(err)
}
func (s *Store) Orders(ctx context.Context, owner int64) ([]domain.Order, error) {
	rows, err := s.db.Query(ctx, orderQuery+"WHERE ($1::bigint=0 OR owner=$1) ORDER BY o.id DESC", owner)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (domain.Order, error) { return readOrder(r) })
}
func (s *Store) CreateOrder(ctx context.Context, key string, o domain.Order) (domain.Order, error) {
	err := pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		// Keep the quoted product revisions stable until the order and all files commit.
		for _, line := range o.Lines {
			var version int
			if err := tx.QueryRow(ctx, "SELECT version FROM products WHERE id=$1 AND active FOR SHARE", line.ProductID).Scan(&version); err != nil {
				return missing(err)
			}
			if version != line.Version {
				return conflict
			}
		}
		err := tx.QueryRow(ctx, "INSERT INTO orders(owner,request_key,contact,lines,total,shipping,spent) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(owner,request_key) DO NOTHING RETURNING id,history", o.Owner, key, o.Contact, o.Lines, o.Total, o.Shipping, o.Spent).Scan(&o.ID, &o.History)
		if err == pgx.ErrNoRows {
			o, err = readOrder(tx.QueryRow(ctx, orderQuery+"WHERE owner=$1 AND request_key=$2", o.Owner, key))
			return err
		}
		if err != nil {
			return err
		}
		if o.Spent > 0 {
			if _, err = tx.Exec(ctx, "SELECT id FROM accounts WHERE id=$1 FOR UPDATE", o.Owner); err != nil {
				return err
			}
			var balance int64
			if err = tx.QueryRow(ctx, "SELECT balance FROM bonus_accounts WHERE owner=$1", o.Owner).Scan(&balance); err != nil {
				return err
			}
			if balance < o.Spent {
				return domain.Problem("Недостаточно бонусов. Обновите баланс")
			}
			if _, err = tx.Exec(ctx, "INSERT INTO bonus_ledger(order_id,owner,reason,points) VALUES ($1,$2,'spend',$3)", o.ID, o.Owner, -o.Spent); err != nil {
				return err
			}
		}
		for _, line := range o.Lines {
			for _, file := range line.Files {
				if _, err = tx.Exec(ctx, "INSERT INTO attachments(id,order_id,filename,data) VALUES ($1,$2,$3,$4)", file.ID, o.ID, file.Name, file.Data); err != nil {
					return err
				}
			}
		}
		return nil
	})
	return o, err
}
func (s *Store) Change(ctx context.Context, id int64, from, to string) error {
	return pgx.BeginFunc(ctx, s.db, func(tx pgx.Tx) error {
		var o domain.Order
		err := tx.QueryRow(ctx, "UPDATE orders SET status=$1::text, history=history || jsonb_build_object('status',$1::text,'at',now()) WHERE id=$2 AND status=$3 RETURNING owner,total,shipping,spent", to, id, from).Scan(&o.Owner, &o.Total, &o.Shipping, &o.Spent)
		if err == pgx.ErrNoRows {
			return conflict
		}
		if err != nil {
			return err
		}
		var points int64
		var reason string
		switch to {
		case "completed":
			points = o.Reward()
			reason = "earn"
		case "cancelled":
			points = o.Spent
			reason = "refund"
		}
		if points > 0 {
			_, err = tx.Exec(ctx, "INSERT INTO bonus_ledger(order_id,owner,reason,points) VALUES ($1,$2,$3,$4)", id, o.Owner, reason, points)
		}
		return err
	})
}
func (s *Store) Attachment(ctx context.Context, owner int64, id string) (f domain.File, err error) {
	err = s.db.QueryRow(ctx, "SELECT filename,data FROM attachments f JOIN orders o ON o.id=f.order_id WHERE f.id=$1 AND ($2::bigint=0 OR o.owner=$2)", id, owner).Scan(&f.Name, &f.Data)
	return f, missing(err)
}

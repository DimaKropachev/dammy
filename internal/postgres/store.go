package postgres

import (
	"context"
	_ "embed"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"printly/internal/domain"
)

type Store struct{ db *pgxpool.Pool }

//go:embed 001_init.sql
var schema string

//go:embed 002_dammi.sql
var dammi string

func Open(ctx context.Context, url string) (*Store, error) {
	db, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	s := &Store{db}
	err = pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(728381)"); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, schema); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, "CREATE TABLE IF NOT EXISTS migrations(version integer PRIMARY KEY)"); err != nil {
			return err
		}
		tag, err := tx.Exec(ctx, "INSERT INTO migrations VALUES(2) ON CONFLICT DO NOTHING")
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 1 {
			if _, err = tx.Exec(ctx, dammi); err != nil {
				return err
			}
		}
		var empty bool
		if err := tx.QueryRow(ctx, "SELECT NOT EXISTS(SELECT FROM products)").Scan(&empty); err != nil {
			return err
		}
		if empty {
			for _, p := range domain.Samples() {
				if err := p.Validate(); err != nil {
					return err
				}
				if _, err := tx.Exec(ctx, insertProduct, p.Active, p); err != nil {
					return err
				}
			}
		} else if tag.RowsAffected() == 1 {
			samples := domain.Samples()
			// Only upgrade the original, untouched sample. Keep edited products and all order snapshots intact.
			if _, err = tx.Exec(ctx, `UPDATE products SET spec=$1,version=version+1 WHERE id=1 AND version=1 AND spec->>'name'='Визитки' AND spec->>'image'='cards' AND jsonb_array_length(spec->'options')=4`, samples[0]); err != nil {
				return err
			}
			if _, err = tx.Exec(ctx, "INSERT INTO products(active,spec) SELECT true,$1 WHERE NOT EXISTS(SELECT FROM products WHERE spec->>'name'='Буклеты')", samples[len(samples)-1]); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		db.Close()
		return nil, err
	}
	return s, nil
}
func (s *Store) Close() { s.db.Close() }
func missing(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ErrMissing
	}
	return err
}

const conflict = domain.Problem("Данные уже изменились. Обновите страницу")

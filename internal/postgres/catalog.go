package postgres

import (
	"context"
	"github.com/jackc/pgx/v5"
	"printly/internal/domain"
)

const insertProduct = "INSERT INTO products(active,spec) VALUES($1,$2)"

func readProduct(row pgx.Row) (p domain.Product, err error) {
	err = row.Scan(&p, &p.ID, &p.Version, &p.Active)
	return p, missing(err)
}
func (s *Store) Products(ctx context.Context, all bool) ([]domain.Product, error) {
	rows, err := s.db.Query(ctx, "SELECT spec,id,version,active FROM products WHERE active OR $1 ORDER BY id", all)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (domain.Product, error) { return readProduct(row) })
}
func (s *Store) Product(ctx context.Context, id int64) (domain.Product, error) {
	return readProduct(s.db.QueryRow(ctx, "SELECT spec,id,version,active FROM products WHERE id=$1", id))
}
func (s *Store) SaveProduct(ctx context.Context, p domain.Product) error {
	if p.ID == 0 {
		_, err := s.db.Exec(ctx, insertProduct, p.Active, p)
		return err
	}
	result, err := s.db.Exec(ctx, "UPDATE products SET active=$1,spec=$2,version=version+1 WHERE id=$3 AND version=$4", p.Active, p, p.ID, p.Version)
	if err == nil && result.RowsAffected() == 0 {
		return conflict
	}
	return err
}

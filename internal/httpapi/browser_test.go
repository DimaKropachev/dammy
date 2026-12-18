package httpapi_test

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"github.com/jackc/pgx/v5"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"printly/internal/domain"
	"printly/internal/httpapi"
	"printly/internal/postgres"
	"printly/internal/usecase"
	"testing"
)

// Each run has a private schema, application port and administrator.
func TestBrowser(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires TEST_DATABASE_URL and built web/dist")
	}
	ctx := context.Background()
	db, err := pgx.Connect(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	schema := "test_" + hex.EncodeToString(randBytes(10))
	if _, err = db.Exec(ctx, "create schema "+schema); err != nil {
		t.Fatal(err)
	}
	defer db.Exec(ctx, "drop schema "+schema+" cascade")
	loc, err := url.Parse(dsn)
	if err != nil {
		t.Fatal(err)
	}
	q := loc.Query()
	q.Set("search_path", schema)
	loc.RawQuery = q.Encode()
	repo, err := postgres.Open(ctx, loc.String())
	if err != nil {
		t.Fatal(err)
	}
	defer repo.Close()
	svc := usecase.New(repo, repo, repo, domain.Settings{SMS: "demo", Pickup: "Test", Courier: 35000})
	password := hex.EncodeToString(randBytes(16))
	if err = svc.Bootstrap(ctx, usecase.Credentials{Name: "Team", Email: "team@example.org", Password: password}); err != nil {
		t.Fatal(err)
	}
	if err = svc.BootstrapRole(ctx, usecase.Credentials{Name: "Manager", Email: "manager@example.org", Password: password}, "manager"); err != nil {
		t.Fatal(err)
	}
	web, err := filepath.Abs("../../web")
	if err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(httpapi.New(svc, filepath.Join(web, "dist"), false))
	defer server.Close()
	cmd := exec.Command("node", "tests/order.mjs")
	cmd.Dir = web
	cmd.Env = append(os.Environ(), "APP_URL="+server.URL, "TEST_PASSWORD="+password)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%s: %v", out, err)
	} else {
		t.Log(string(out))
	}
}
func randBytes(n int) []byte { v := make([]byte, n); rand.Read(v); return v }

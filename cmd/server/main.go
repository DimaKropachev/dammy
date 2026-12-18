package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"printly/internal/domain"
	"printly/internal/exolve"
	"printly/internal/httpapi"
	"printly/internal/postgres"
	"printly/internal/usecase"
	"strconv"
	"syscall"
	"time"
)

func env(key, fallback string) string {
	if x := os.Getenv(key); x != "" {
		return x
	}
	return fallback
}
func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if os.Getenv("DATABASE_URL") == "" {
		log.Fatal("DATABASE_URL is required")
	}
	store, err := postgres.Open(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()
	fee, err := strconv.ParseInt(env("COURIER_RUB", "350"), 10, 64)
	if err != nil || fee < 0 || fee > 100000 {
		log.Fatal("Invalid COURIER_RUB")
	}
	svc := usecase.New(store, store, store, domain.Settings{
		Pickup:  env("PICKUP", "Новосибирск, ул. Ленина, 10"),
		Courier: fee * 100,
	})
	if token := os.Getenv("EXOLVE_TOKEN"); token != "" {
		number := os.Getenv("EXOLVE_NUMBER")
		if number == "" {
			log.Fatal("EXOLVE_NUMBER required")
		}
		svc.SMS = exolve.Sender{Token: token, Number: number}
		svc.Settings.SMS = "exolve"
	} else if os.Getenv("DEMO_SMS") == "true" {
		svc.Settings.SMS = "demo"
	}
	if email := os.Getenv("MANAGER_EMAIL"); email != "" {
		if err = svc.BootstrapRole(ctx, usecase.Credentials{Email: email, Password: os.Getenv("MANAGER_PASSWORD"), Name: "Менеджер"}, "manager"); err != nil {
			log.Fatalf("MANAGER_EMAIL / MANAGER_PASSWORD: %v", err)
		}
	}
	if email := os.Getenv("ADMIN_EMAIL"); email != "" {
		if err = svc.Bootstrap(ctx, usecase.Credentials{Email: email, Password: os.Getenv("ADMIN_PASSWORD"), Name: "Администратор"}); err != nil {
			log.Fatalf("ADMIN_EMAIL / ADMIN_PASSWORD: %v", err)
		}
	}
	server := http.Server{
		Addr:              env("ADDR", "127.0.0.1:38172"),
		Handler:           httpapi.New(svc, env("WEB_DIR", "web/dist"), os.Getenv("SECURE_COOKIE") == "true"),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      3 * time.Minute,
		IdleTimeout:       60 * time.Second,
	}
	done := make(chan struct{})
	go func() {
		<-ctx.Done()
		timeout, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		server.Shutdown(timeout)
		close(done)
	}()
	log.Print("Dammi listening on ", server.Addr)
	if err = server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	<-done
}

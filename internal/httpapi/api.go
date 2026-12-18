package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"strconv"
	"time"

	"printly/internal/domain"
	"printly/internal/usecase"
)

type api struct {
	service *usecase.Service
	secure  bool
	limiter throttle
	codes   throttle
}
type endpoint func(http.ResponseWriter, *http.Request, domain.User) (any, error)
type access int

const (
	public access = iota
	signed
	staff
	administrator
)

func New(s *usecase.Service, web string, secure bool) http.Handler {
	a := &api{service: s, secure: secure}
	mux := http.NewServeMux()
	route := func(pattern string, level access, fn endpoint) {
		mux.HandleFunc(pattern, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-store")
			var u domain.User
			var err error
			if cookie, e := r.Cookie("session"); e == nil {
				u, err = s.Current(r.Context(), cookie.Value)
				if err != nil && !errors.Is(err, domain.ErrMissing) {
					fail(w, err)
					return
				}
			}
			if level >= signed && u.ID == 0 {
				http.Error(w, "Войдите в аккаунт", 401)
				return
			}
			if level == staff && !u.Staff() || level == administrator && !u.Admin() {
				fail(w, usecase.Forbidden)
				return
			}
			result, err := fn(w, r, u)
			if err != nil {
				fail(w, err)
				return
			}
			if result == nil {
				return
			}
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(result)
		})
	}
	route("POST /api/code", public, a.code)
	route("GET /api/profile", signed, a.profile)
	route("PATCH /api/profile", signed, a.profile)
	route("POST /api/seen", signed, a.seen)
	route("GET /api/admin/clients", staff, a.clients)
	route("GET /api/start", public, a.start)
	route("POST /api/login", public, a.auth)
	route("POST /api/register", public, a.auth)
	route("POST /api/logout", public, a.logout)
	route("POST /api/quote", public, a.quote)
	route("GET /api/orders", signed, a.list)
	route("POST /api/orders", signed, a.place)
	route("GET /api/files/{id}", signed, a.download)
	route("GET /api/admin/orders", staff, a.list)
	route("PATCH /api/admin/orders/{id}", staff, a.change)
	route("GET /api/admin/products", administrator, a.products)
	route("POST /api/admin/products", administrator, a.save)
	mux.Handle("GET /api/", http.NotFoundHandler())
	mux.Handle("GET /", http.FileServer(http.Dir(web)))
	safe := http.NewCrossOriginProtection().Handler(mux)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'")
		safe.ServeHTTP(w, r)
	})
}
func fail(w http.ResponseWriter, err error) {
	var problem domain.Problem
	switch {
	case errors.Is(err, usecase.Forbidden):
		http.Error(w, "Нет доступа", 403)
	case errors.Is(err, domain.ErrMissing):
		http.Error(w, "Не найдено", 404)
	case errors.As(err, &problem):
		http.Error(w, problem.Error(), 400)
	default:
		log.Println("API:", err)
		http.Error(w, "Ошибка сервера. Попробуйте ещё раз", 500)
	}
}
func decode(w http.ResponseWriter, r *http.Request, value any) error {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 128<<10))
	d.DisallowUnknownFields()
	if d.Decode(value) != nil || d.Decode(&struct{}{}) != io.EOF {
		return domain.Problem("Проверьте данные формы")
	}
	return nil
}
func (a *api) start(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	items, err := a.service.Products(r.Context(), u, false)
	return map[string]any{"user": u, "products": items, "settings": a.service.Settings}, err
}
func (a *api) quote(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	var item domain.Selection
	if err := decode(w, r, &item); err != nil {
		return nil, err
	}
	return a.service.Quote(r.Context(), item)
}
func (a *api) products(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	return a.service.Products(r.Context(), u, true)
}
func (a *api) save(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	var p domain.Product
	if err := decode(w, r, &p); err != nil {
		return nil, err
	}
	return true, a.service.SaveProduct(r.Context(), u, p)
}
func (a *api) list(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	return a.service.List(r.Context(), u, r.URL.Path == "/api/admin/orders")
}
func (a *api) change(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	var v struct{ From, To string }
	if err := decode(w, r, &v); err != nil {
		return nil, err
	}
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return nil, domain.ErrMissing
	}
	return true, a.service.Advance(r.Context(), u, id, v.From, v.To)
}
func (a *api) cookie(w http.ResponseWriter, value string, seconds int) {
	http.SetCookie(w, &http.Cookie{Name: "session", Value: value, Path: "/", MaxAge: seconds, HttpOnly: true, Secure: a.secure, SameSite: http.SameSiteLaxMode})
}
func (a *api) auth(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	if !a.limiter.allow(r.RemoteAddr, time.Now()) {
		http.Error(w, "Слишком много попыток. Подождите минуту", 429)
		return nil, nil
	}
	var c usecase.Credentials
	if err := decode(w, r, &c); err != nil {
		return nil, err
	}
	user, token, err := a.service.Authenticate(r.Context(), c, r.URL.Path == "/api/register")
	if err == nil {
		a.cookie(w, token, 30*86400)
	}
	return user, err
}
func (a *api) logout(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	if c, err := r.Cookie("session"); err == nil {
		if err = a.service.SignOut(r.Context(), c.Value); err != nil {
			return nil, err
		}
	}
	a.cookie(w, "", -1)
	return true, nil
}

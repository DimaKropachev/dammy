package httpapi

import (
	"net/http"
	"printly/internal/domain"
	"time"
)

func (a *api) code(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	if !a.codes.allow(r.RemoteAddr, time.Now()) {
		http.Error(w, "Повторите через минуту", 429)
		return nil, nil
	}
	var input struct{ Phone string }
	if err := decode(w, r, &input); err != nil {
		return nil, err
	}
	code, err := a.service.Code(r.Context(), input.Phone)
	return map[string]string{"demoCode": code}, err
}
func (a *api) profile(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	if r.Method == "PATCH" {
		var input struct{ Name string }
		if err := decode(w, r, &input); err != nil {
			return nil, err
		}
		return true, a.service.Rename(r.Context(), u, input.Name)
	}
	return a.service.Profile(r.Context(), u)
}
func (a *api) seen(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	var input struct{ Until time.Time }
	if err := decode(w, r, &input); err != nil {
		return nil, err
	}
	return true, a.service.Seen(r.Context(), u, input.Until)
}
func (a *api) clients(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	return a.service.Clients(r.Context(), u)
}

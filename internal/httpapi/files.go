package httpapi

import (
	"encoding/json"
	"io"
	"mime"
	"net/http"
	"printly/internal/domain"
	"printly/internal/usecase"
	"strconv"
)

func (a *api) place(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	r.Body = http.MaxBytesReader(w, r.Body, usecase.MaxTotal+(1<<20))
	if err := r.ParseMultipartForm(4 << 20); err != nil {
		return nil, domain.Problem("Не удалось принять файлы. Общий лимит 40 МБ")
	}
	defer r.MultipartForm.RemoveAll()
	var c usecase.Checkout
	if err := json.Unmarshal([]byte(r.PostFormValue("order")), &c); err != nil || len(c.Items) > 20 {
		return nil, domain.Problem("Проверьте состав заказа")
	}
	files := make([][]domain.File, len(c.Items))
	for i := range files {
		parts := r.MultipartForm.File["files"+strconv.Itoa(i)]
		if len(parts) > 5 {
			return nil, domain.Problem("Максимум 5 файлов на позицию")
		}
		for _, p := range parts {
			if p.Size > usecase.MaxFile {
				return nil, domain.Problem("Размер файла превышает 10 МБ")
			}
			file, err := p.Open()
			if err != nil {
				return nil, err
			}
			data, err := io.ReadAll(file)
			file.Close()
			if err != nil {
				return nil, err
			}
			files[i] = append(files[i], domain.File{Name: p.Filename, Data: data})
		}
	}
	return a.service.Place(r.Context(), u, c, files)
}
func (a *api) download(w http.ResponseWriter, r *http.Request, u domain.User) (any, error) {
	f, err := a.service.Download(r.Context(), u, r.PathValue("id"))
	if err != nil {
		return nil, err
	}
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": f.Name}))
	w.Header().Set("Content-Type", "application/octet-stream")
	w.Write(f.Data)
	return nil, nil
}

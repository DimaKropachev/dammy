package exolve

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

type Sender struct{ Token, Number string }

func (s Sender) Send(ctx context.Context, phone, code string) error {
	body, err := json.Marshal(map[string]string{"number": s.Number, "destination": phone, "text": "Дамми. Код подтверждения " + code + ". Никому не сообщайте код."})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.exolve.ru/messaging/v1/SendSMS", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+s.Token)
	req.Header.Set("Content-Type", "application/json")
	client := http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return fmt.Errorf("sms status %d", res.StatusCode)
	}
	return nil
}

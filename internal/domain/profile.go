package domain

import "time"

type Entry struct {
	OrderID int64     `json:"orderId"`
	Reason  string    `json:"reason"`
	Points  int64     `json:"points"`
	At      time.Time `json:"at"`
}
type Notice struct {
	OrderID int64 `json:"orderId"`
	Event
	Read bool `json:"read"`
}
type Profile struct {
	Balance int64    `json:"balance"`
	Ledger  []Entry  `json:"ledger"`
	Notices []Notice `json:"notices"`
}
type Client struct {
	Name    string `json:"name"`
	Email   string `json:"email"`
	Phone   string `json:"phone"`
	Balance int64  `json:"balance"`
}

func (u User) Staff() bool { return u.Admin() || u.Role == "manager" }

// One point buys one ruble. Delivery never earns points or qualifies for redemption.
func (o *Order) Redeem(points int64) error {
	if points < 0 || points > (o.Total-o.Shipping)*30/10000 {
		return Problem("Бонусами можно оплатить до 30% стоимости печати")
	}
	o.Total -= points * 100
	o.Spent = points
	return nil
}
func (o Order) Reward() int64 { return (o.Total - o.Shipping) * 5 / 10000 }

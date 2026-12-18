package domain

import "testing"

func TestQuote(t *testing.T) {
	p := Samples()[0]
	s := Selection{Quantity: 100, Choices: []int{0, 0, 1, 1, 0}, Rush: true}
	l, err := p.Calculate(s)
	if err != nil || l.Amount != 148200 {
		t.Fatalf("quote=%+v err=%v", l, err)
	}
	for _, bad := range []Selection{
		{Quantity: 99, Choices: s.Choices},
		{Quantity: 101, Choices: s.Choices, Version: 2},
		{Quantity: 101, Choices: []int{0, 0, 0, -1}},
		{Quantity: 101, Choices: []int{0, 0}},
		{Quantity: 100001, Choices: s.Choices},
	} {
		if _, err = p.Calculate(bad); err == nil {
			t.Errorf("accepted %+v", bad)
		}
	}
}
func TestCatalog(t *testing.T) {
	for _, p := range Samples() {
		if err := p.Validate(); err != nil {
			t.Fatal(err)
		}
		s := Selection{Quantity: p.Minimum, Choices: make([]int, len(p.Options))}
		l, err := p.Calculate(s)
		if err != nil || l.Amount != int64(p.Minimum)*p.Price {
			t.Fatal(p.Name)
		}
		p.Active = false
		if _, err = p.Calculate(s); err == nil {
			t.Fatal("hidden product accepted")
		}
	}
}
func TestLifecycle(t *testing.T) {
	for _, pair := range [][2]string{{"new", "completed"}, {"cancelled", "accepted"}, {"ready", "printing"}, {"completed", "cancelled"}} {
		if CanChange(pair[0], pair[1]) {
			t.Fatal(pair)
		}
	}
	for _, pair := range [][2]string{{"new", "accepted"}, {"accepted", "printing"}, {"printing", "ready"}, {"ready", "completed"}, {"new", "cancelled"}} {
		if !CanChange(pair[0], pair[1]) {
			t.Fatal(pair)
		}
	}
}

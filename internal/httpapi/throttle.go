package httpapi

import (
	"net"
	"sync"
	"time"
)

type throttle struct {
	mu    sync.Mutex
	reset time.Time
	hits  map[string]int
}

func (t *throttle) allow(addr string, now time.Time) bool {
	ip, _, _ := net.SplitHostPort(addr)
	t.mu.Lock()
	defer t.mu.Unlock()
	if now.After(t.reset) {
		t.hits = make(map[string]int)
		t.reset = now.Add(time.Minute)
	}
	t.hits[ip]++
	return t.hits[ip] <= 20
}

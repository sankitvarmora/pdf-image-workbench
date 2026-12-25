package httpx

import (
	"log/slog"
	"math"
	"net/http"
	"net/netip"
	"slices"
	"strconv"
	"strings"

	"github.com/sankitvarmora/pdf-image-workbench/api/internal/config"
)

// allowOrigins lets our own website call the API from the browser.
func (s *Server) allowOrigins(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := w.Header()
		header.Set("X-Content-Type-Options", "nosniff")
		header.Set("Cache-Control", "no-store")
		// The answers are JSON. If a browser opens one as a page, nothing in it may run.
		header.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		// Browsers ignore this over plain HTTP, such as on localhost.
		header.Set("Strict-Transport-Security", "max-age=31536000")
		header.Add("Vary", "Origin")
		origin := r.Header.Get("Origin")
		if origin != "" && slices.Contains(s.AllowedOrigins, origin) {
			header.Set("Access-Control-Allow-Origin", origin)
			header.Set("Access-Control-Expose-Headers", "Retry-After")
			if r.Method == http.MethodOptions {
				header.Set("Access-Control-Allow-Methods", "GET, POST, DELETE")
				header.Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
				header.Set("Access-Control-Max-Age", "3600")
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// limitRate counts requests per address, or per group of addresses when `keyOf` makes one key
// for all of them. The limit is the same for every visitor.
func (s *Server) limitRate(name string, rate config.Rate, keyOf func(netip.Addr) string, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		key := name + ":" + keyOf(s.clientIP(r))
		allowed, wait, err := s.Jobs.Allow(r.Context(), key, rate.Count, rate.Window)
		if err != nil {
			serverError(w, r, "rate limit", err)
			return
		}
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(int(math.Ceil(wait.Seconds()))))
			writeProblem(w, problemRate)
			return
		}
		next(w, r)
	}
}

// clientIP finds the visitor's address. Anyone can send X-Forwarded-For, so it counts only
// when it comes from one of our proxies. Proxies add to its end, so it is read from there.
func (s *Server) clientIP(r *http.Request) netip.Addr {
	remote, err := netip.ParseAddrPort(r.RemoteAddr)
	if err != nil {
		return netip.Addr{}
	}
	addr := remote.Addr().Unmap()
	forwarded := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
	for _, text := range slices.Backward(forwarded) {
		if !s.isProxy(addr) {
			break
		}
		next, err := netip.ParseAddr(strings.TrimSpace(text))
		if err != nil {
			break
		}
		addr = next.Unmap()
	}
	return addr
}

func (s *Server) isProxy(addr netip.Addr) bool {
	return slices.ContainsFunc(s.TrustedProxies, func(p netip.Prefix) bool { return p.Contains(addr) })
}

// rateKey groups IPv6 addresses by /64, because one connection usually has all of those.
func rateKey(addr netip.Addr) string {
	if addr.Is6() {
		if prefix, err := addr.WithZone("").Prefix(64); err == nil {
			return prefix.Addr().String()
		}
	}
	return addr.String()
}

// rangeKey groups the addresses that one owner often has together: a /24 of IPv4, or a /48
// of IPv6. Without it, someone with many addresses gets the limit once for each.
func rangeKey(addr netip.Addr) string {
	bits := 24
	if addr.Is6() {
		bits = 48
	}
	if prefix, err := addr.WithZone("").Prefix(bits); err == nil {
		return prefix.String()
	}
	return addr.String()
}

// limitUploads turns requests away when too many uploads run, instead of filling the disk.
func limitUploads(slots chan struct{}, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
			next(w, r)
		default:
			slog.Warn("too many uploads at the same time")
			writeBusy(w)
		}
	}
}

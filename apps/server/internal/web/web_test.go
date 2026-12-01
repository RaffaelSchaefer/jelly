package web_test

import (
	"compress/gzip"
	"io"
	"maps"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/RaffaelSchaefer/jelly/apps/server/internal/web"
)

func TestServesPagesWithSecurityHeaders(t *testing.T) {
	handler := newHandler(t, fstest.MapFS{
		"stage/index.html": {Data: []byte("<title>Stage</title>")},
		"stage/main.js":    {Data: []byte("run()")},
		".gitkeep":         {Data: []byte{}},
	})

	response := request(t, handler, "/stage/", nil)
	if response.Code != http.StatusOK || !strings.Contains(response.Body.String(), "Stage") {
		t.Fatalf("page: status %d, body %q", response.Code, response.Body.String())
	}
	policy := response.Header().Get("Content-Security-Policy")
	if !strings.Contains(policy, "script-src 'self'") {
		t.Errorf("policy %q does not limit scripts", policy)
	}
	if response.Header().Get("Referrer-Policy") != "no-referrer" {
		t.Error("the stage key could leak through the referrer")
	}
	if script := request(t, handler, "/stage/main.js", nil); script.Code != http.StatusOK {
		t.Errorf("script: status %d", script.Code)
	}
}

func TestServesTheAdminPage(t *testing.T) {
	handler := newHandler(t, fstest.MapFS{
		"admin/index.html": {Data: []byte("<title>Admin</title>")},
	})
	response := request(t, handler, "/admin/", nil)
	if response.Code != http.StatusOK || !strings.Contains(response.Body.String(), "Admin") {
		t.Fatalf("page: status %d, body %q", response.Code, response.Body.String())
	}
	if response.Header().Get("Content-Security-Policy") == "" {
		t.Error("the admin page has no content security policy")
	}
}

func TestHidesEverythingOutsideThePages(t *testing.T) {
	handler := newHandler(t, fstest.MapFS{
		"stage/index.html": {Data: []byte("page")},
		".gitkeep":         {Data: []byte{}},
	})
	for _, path := range []string{"/", "/.gitkeep", "/unknown"} {
		if response := request(t, handler, path, nil); response.Code != http.StatusNotFound {
			t.Errorf("%s: status %d, want 404", path, response.Code)
		}
	}
}

func TestSendsScriptsGzippedToBrowsersThatAcceptIt(t *testing.T) {
	script := strings.Repeat("run();", 1000)
	handler := newHandler(t, fstest.MapFS{"stage/main.js": {Data: []byte(script)}})

	zipped := request(
		t,
		handler,
		"/stage/main.js",
		http.Header{"Accept-Encoding": {"gzip, deflate, br"}},
	)
	if zipped.Header().Get("Content-Encoding") != "gzip" {
		t.Fatalf("encoding %q, want gzip", zipped.Header().Get("Content-Encoding"))
	}
	if !strings.HasPrefix(zipped.Header().Get("Content-Type"), "text/javascript") {
		t.Errorf("type %q, the browser would refuse it", zipped.Header().Get("Content-Type"))
	}
	reader, err := gzip.NewReader(zipped.Body)
	if err != nil {
		t.Fatal(err)
	}
	if unpacked, err := io.ReadAll(reader); err != nil || string(unpacked) != script {
		t.Errorf("unpacked script differs, error %v", err)
	}

	plain := request(t, handler, "/stage/main.js", nil)
	if plain.Header().Get("Content-Encoding") != "" || plain.Body.String() != script {
		t.Error("a browser without gzip did not get the plain script")
	}
}

func TestLetsBrowsersKeepScriptsUntilTheyChange(t *testing.T) {
	handler := newHandler(t, fstest.MapFS{"stage/main.js": {Data: []byte("run()")}})
	tags := map[string]string{}
	for _, encoding := range []string{"", "gzip"} {
		first := request(t, handler, "/stage/main.js", http.Header{"Accept-Encoding": {encoding}})
		tags[encoding] = first.Header().Get("ETag")
		again := request(t, handler, "/stage/main.js", http.Header{
			"Accept-Encoding": {encoding},
			"If-None-Match":   {tags[encoding]},
		})
		if tags[encoding] == "" || again.Code != http.StatusNotModified || again.Body.Len() != 0 {
			t.Errorf("encoding %q: tag %q, again status %d", encoding, tags[encoding], again.Code)
		}
	}
	if tags[""] == tags["gzip"] {
		t.Error("plain and gzipped script share a tag")
	}
}

func TestEmbeddedHandlerStartsWithoutABuild(t *testing.T) {
	if _, err := web.NewHandler(); err != nil {
		t.Fatal(err)
	}
}

func newHandler(t *testing.T, files fstest.MapFS) http.Handler {
	t.Helper()
	handler, err := web.NewFileHandler(files)
	if err != nil {
		t.Fatal(err)
	}
	return handler
}

func request(
	t *testing.T,
	handler http.Handler,
	path string,
	headers http.Header,
) *httptest.ResponseRecorder {
	t.Helper()
	recorder := httptest.NewRecorder()
	page := httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, http.NoBody)
	maps.Copy(page.Header, headers)
	handler.ServeHTTP(recorder, page)
	return recorder
}

// Package web serves the browser pages. Sources are in `web/`, the build output is embedded.
package web

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"strconv"
	"strings"
	"time"
)

//go:generate go tool esbuild ../../web/stage/index.html ../../web/stage/main.ts ../../web/stage/page.css ../../web/admin/index.html ../../web/admin/main.ts ../../web/admin/page.css --bundle --minify --target=es2022 --loader:.html=copy --loader:.glsl=text --loader:.glb=dataurl --outbase=../../web --outdir=dist --log-level=warning

const (
	// Scripts, styles and requests stay on this server, even if a player name holds markup.
	contentSecurityPolicy = "default-src 'none'; script-src 'self'; style-src 'self'; " +
		"img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; " +
		"frame-ancestors 'none'"
	distDir = "dist"
	// The page scripts. The one of the stage holds three.js and all models, several megabytes.
	scriptPattern  = "*/*.js"
	acceptEncoding = "Accept-Encoding"
	gzipEncoding   = "gzip"
	entityTag      = "ETag"
)

// builtFiles holds the build output. Without a build it has only `.gitkeep`, and pages answer 404.
//
//go:embed all:dist
var builtFiles embed.FS

// listPagePatterns returns the routes with a page. Everything else stays private to the embed.
func listPagePatterns() []string {
	return []string{"GET /stage/", "GET /admin/"}
}

// NewHandler serves the embedded pages.
func NewHandler() (http.Handler, error) {
	files, err := fs.Sub(builtFiles, distDir)
	if err != nil {
		return nil, fmt.Errorf("open built pages: %w", err)
	}
	return NewFileHandler(files)
}

// NewFileHandler serves the pages from `files`, with the security headers on every response.
// Scripts go out gzipped to browsers that accept it, and a tag of their content lets the browser
// keep them until they change.
func NewFileHandler(files fs.FS) (http.Handler, error) {
	scripts, err := prepareScripts(files)
	if err != nil {
		return nil, err
	}
	mux := http.NewServeMux()
	fileServer := serveScripts(scripts, http.FileServerFS(files))
	for _, pattern := range listPagePatterns() {
		mux.Handle(pattern, fileServer)
	}
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		headers := writer.Header()
		headers.Set("Content-Security-Policy", contentSecurityPolicy)
		headers.Set("X-Content-Type-Options", "nosniff")
		// The stage key is part of the link and must not leak to other sites.
		headers.Set("Referrer-Policy", "no-referrer")
		headers.Set("Cache-Control", "no-cache")
		mux.ServeHTTP(writer, request)
	}), nil
}

// pageScript is a page script, prepared once at the start.
type pageScript struct {
	compressed []byte
	// Tags of the content, one per encoding, because the bytes differ.
	plainTag      string
	compressedTag string
}

// prepareScripts returns every page script by its path on the server.
func prepareScripts(files fs.FS) (map[string]pageScript, error) {
	names, err := fs.Glob(files, scriptPattern)
	if err != nil {
		return nil, fmt.Errorf("find scripts: %w", err)
	}
	scripts := make(map[string]pageScript, len(names))
	for _, name := range names {
		script, err := prepareScript(files, name)
		if err != nil {
			return nil, err
		}
		scripts["/"+name] = script
	}
	return scripts, nil
}

// prepareScript gzips a script and tags it by its content.
func prepareScript(files fs.FS, name string) (pageScript, error) {
	data, err := fs.ReadFile(files, name)
	if err != nil {
		return pageScript{}, fmt.Errorf("read %s: %w", name, err)
	}
	var compressed bytes.Buffer
	writer, err := gzip.NewWriterLevel(&compressed, gzip.BestCompression)
	if err == nil {
		_, err = writer.Write(data)
		err = errors.Join(err, writer.Close())
	}
	if err != nil {
		return pageScript{}, fmt.Errorf("compress %s: %w", name, err)
	}
	sum := sha256.Sum256(data)
	contentTag := hex.EncodeToString(sum[:])
	return pageScript{
		compressed:    compressed.Bytes(),
		plainTag:      strconv.Quote(contentTag),
		compressedTag: strconv.Quote(contentTag + "-" + gzipEncoding),
	}, nil
}

// serveScripts answers for the scripts and leaves everything else to `next`. A browser that sends
// the tag of its copy again gets "304 Not Modified" and keeps it.
func serveScripts(scripts map[string]pageScript, next http.Handler) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		script, found := scripts[request.URL.Path]
		if !found {
			next.ServeHTTP(writer, request)
			return
		}
		headers := writer.Header()
		headers.Add("Vary", acceptEncoding)
		if !strings.Contains(request.Header.Get(acceptEncoding), gzipEncoding) {
			// The file server checks the tag as well.
			headers.Set(entityTag, script.plainTag)
			next.ServeHTTP(writer, request)
			return
		}
		headers.Set(entityTag, script.compressedTag)
		headers.Set("Content-Encoding", gzipEncoding)
		content := bytes.NewReader(script.compressed)
		http.ServeContent(writer, request, request.URL.Path, time.Time{}, content)
	})
}

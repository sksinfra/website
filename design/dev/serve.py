# Serves the site on a port, with the scratch dev folder overlaid at /__dev/. No caching.
import http.server, os, sys
ROOT, DEV, PORT = sys.argv[1], sys.argv[2], int(sys.argv[3])
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = path.split('?')[0].split('#')[0]
        base, rel = (DEV, p[len('/__dev/'):]) if p.startswith('/__dev/') else (ROOT, p.lstrip('/'))
        full = os.path.normpath(os.path.join(base, rel))
        if not full.startswith(os.path.abspath(base)): return os.path.join(base, 'nope')
        if os.path.isdir(full): full = os.path.join(full, 'index.html')
        if not os.path.exists(full) and os.path.exists(full + '.html'): full += '.html'
        return full
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()

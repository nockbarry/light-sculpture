#!/usr/bin/env python3
"""Local server for the studio: static files, plus POST /save which writes PNGs into renders/. Run: python3 serve.py [port]"""
import http.server, os, re, sys, urllib.parse
ROOT = os.path.dirname(os.path.abspath(__file__))
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_POST(self):
        u = urllib.parse.urlparse(self.path); n = int(self.headers.get('Content-Length') or 0)
        # only our own page may write
        if self.headers.get('Origin') != 'http://' + (self.headers.get('Host') or '') or n > 64 << 20: return self.send_error(403)
        body = self.rfile.read(n)
        if u.path == '/log': print('[page]', body.decode('utf8', 'replace')[:4000], flush=True)
        elif u.path == '/save' and body[:4] == b'\x89PNG':
            name = re.sub(r'[^\w-]+', '-', urllib.parse.parse_qs(u.query).get('name', ['image'])[0])[:80]
            os.makedirs(ROOT + '/renders', exist_ok=True)
            with open(f'{ROOT}/renders/{name}.png', 'wb') as f: f.write(body)
        elif u.path == '/part':
            q = urllib.parse.parse_qs(u.query); d, n = (re.sub(r'[^\w-]+', '-', q.get(k, ['x'])[0])[:60] for k in ('piece', 'name')); ext = 'svg' if q.get('ext') == ['svg'] else 'stl'
            os.makedirs(f'{ROOT}/parts/{d}', exist_ok=True)
            with open(f'{ROOT}/parts/{d}/{n}.{ext}', 'wb') as f: f.write(body)
        elif u.path == '/museum': # prerendered light for the museum
            name = re.sub(r'[^\w-]+', '-', urllib.parse.parse_qs(u.query).get('name', ['light'])[0])[:40]
            os.makedirs(ROOT + '/museum', exist_ok=True)
            with open(f'{ROOT}/museum/{name}.bin', 'wb') as f: f.write(body)
        else: return self.send_error(404)
        self.send_response(204); self.end_headers()
    def log_message(self, *a): pass
if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8471
    print(f'Lightart studio: http://localhost:{port}', flush=True)
    http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()

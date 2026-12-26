#!/usr/bin/env python3
"""Render a list of stills with headless Edge (Windows GPU, from WSL). Usage: tools/shoot.py shots.json [timeout_s]"""
import subprocess, sys, os, threading, time, http.server
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import serve
EDGE = '/mnt/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'; PROFILE = r'C:\tmp\edge-lightart'
done = threading.Event(); failed = []
class H(serve.H):
    def do_POST(self):
        r = self.rfile
        class Tap:
            def read(s, n):
                b = r.read(n)
                if self.path == '/log':
                    if b == b'BATCH DONE': done.set()
                    elif b'Error' in b[:200] or b' at ' in b: failed.append(1); done.set()
                return b
        self.rfile = Tap(); super().do_POST(); self.rfile = r
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
f, _, q = sys.argv[1].partition('?'); a = os.path.relpath(os.path.abspath(f), serve.ROOT) + ('?'+q if q else ''); url = f'http://localhost:{srv.server_port}/' + (a if f.endswith('.html') else '?batch=' + a)
p = subprocess.Popen([EDGE, '--headless=new', f'--user-data-dir={PROFILE}', '--no-first-run', '--ignore-gpu-blocklist', *os.environ.get('EDGE_ARGS','').split(), '--use-angle=d3d11', '--window-size=1400,900', url], cwd='/mnt/c/Windows', stdout=subprocess.DEVNULL, stderr=open(os.environ.get('EDGE_LOG', os.devnull), 'w'))
ok = done.wait(float(sys.argv[2]) if len(sys.argv) > 2 else 110); time.sleep(.3)
# stop only the Edge started with our private profile
subprocess.run(['powershell.exe', '-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='msedge.exe'\" | ? { $_.CommandLine -like '*edge-lightart*' } | % { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"], cwd='/mnt/c/Windows', stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print('ok' if ok and not failed else 'FAILED' if failed else 'TIMED OUT'); sys.exit(not ok or bool(failed))

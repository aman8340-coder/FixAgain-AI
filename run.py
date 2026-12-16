"""Local classroom edition. Start with python run.py. No third-party requirements."""
import contextlib
import json
import os
import secrets
import threading
import webbrowser
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from service import BASE, connect, initialize, get_user, state, process, auth, clock, check, CONFIG, LABELS

def build_page():
    html=(BASE/'web/index.html').read_text('utf-8')
    data = dict(blocks=CONFIG['blocks'],assets=CONFIG['assets'],labels=LABELS)
    return html.replace('/*CONFIG*/','const config='+json.dumps(data)+';')

class Server(ThreadingHTTPServer):
    def __init__(self,port,path,password=None):
        self.path=path
        self.sessions={}
        with contextlib.closing(connect(path)) as db:
            initialize(db,password)
            self.demo=bool(db.execute("SELECT id FROM users WHERE id=4 AND password IS NULL").fetchone())
        super().__init__(('127.0.0.1',port),Handler)

class Handler(BaseHTTPRequestHandler):
    def reply(self,body,kind='application/json',status=200,cookie=None):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Length',str(len(body)))
        if cookie is not None:
            self.send_header('Set-Cookie','fixagain='+cookie+'; Path=/; HttpOnly; SameSite=Strict')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path=urlsplit(self.path).path
        if path in ('/','/index.html'):
            return self.reply(build_page().encode(),'text/html; charset=utf-8')
        assets={'/chat.js':'text/javascript','/app.js':'text/javascript','/icons.js':'text/javascript','/style.css':'text/css',
                '/campus.svg':'image/svg+xml','/fonts/400Regular.woff':'font/woff','/fonts/700Bold.woff':'font/woff'}
        if path not in assets:
            return self.reply(b'Not found','text/plain',404)
        self.reply((BASE/'web'/path[1:]).read_bytes(),assets[path])

    def do_POST(self):
        try:
            host=self.headers.get('Host')
            check(host in [f'{h}:{self.server.server_port}' for h in ('127.0.0.1','localhost')],'Use the local link.')
            check(self.headers.get('Origin','http://'+host)=='http://'+host,'Invalid origin.')
            check(self.path=='/api' and self.headers.get_content_type()=='application/json','Expected JSON.')
            size=int(self.headers.get('Content-Length',0))
            check(0<size<=630000,'Request too large.')
            d=json.loads(self.rfile.read(size))
            check(isinstance(d,dict) and isinstance(d.get('op'),str),'Invalid request.')
            op=d['op']
            cookies=SimpleCookie(self.headers.get('Cookie',''))
            token=cookies['fixagain'].value if 'fixagain' in cookies else ''
            uid,expires=self.server.sessions.get(token,(None,0))
            if expires<clock():
                self.server.sessions.pop(token,None)
                uid=None
            cookie=None
            with contextlib.closing(connect(self.server.path)) as db, db:
                db.execute('BEGIN IMMEDIATE')
                if op in ('signup','login','demo','logout'):
                    uid=None if op=='logout' else auth(db,op,d,self.server.demo)
                    self.server.sessions.pop(token,None)
                    cookie=secrets.token_hex(32) if uid else ''
                    if uid:
                        self.server.sessions[cookie]=(uid,clock()+28800)
                user=get_user(db,uid)
                if op in ('state','signup','login','demo','logout'):
                    result=state(db,user,self.server.demo)
                else:
                    check(user,'Session expired. Refresh and sign in.')
                    result=process(db,user,op,d)
            self.reply(json.dumps(result).encode(),cookie=cookie)
        except (ValueError,TypeError,OverflowError) as exc:
            self.reply(json.dumps({'error':str(exc)}).encode(),status=400)
        except Exception:
            self.reply(b'{"error":"Could not save. Refresh and try again."}',status=500)
            raise

if __name__=='__main__':
    pwd=os.environ.get('FIXAGAIN_ADMIN_PASSWORD')
    directory=BASE/'data'
    directory.mkdir(exist_ok=True)
    path=directory/('campus.sqlite3' if pwd else 'demo.sqlite3')
    for port in range(8765,8795):
        try:
            httpd=Server(port,path,pwd)
            break
        except OSError:
            continue
    else:
        raise SystemExit('Local ports 8765-8794 unavailable.')
    url=f'http://127.0.0.1:{port}'
    print('FixAgain AI  |  '+url+'  |  Press Ctrl+C to stop.',flush=True)
    if not os.getenv('FIXAGAIN_NO_BROWSER'):
        threading.Timer(.5,webbrowser.open,args=(url,)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()

from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json,csv,os,sys,webbrowser,threading
from urllib.parse import urlsplit,parse_qs
os.chdir(Path(__file__).resolve().parent)
live='--live' in sys.argv
if live:
    from engine import search
def read(name):
    with open(name+'.csv',encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))
rows=read('results/top10')
summary=read('results/summary')
queries=read('evaluation/queries')
per=read('results/per_query')
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):
        super().__init__(*args,directory='web',**kw)
    def send(self,x):
        b=json.dumps(x,ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        u=urlsplit(self.path)
        if u.path=='/info':
            return self.send(dict(live=live,queries=queries,summary=summary,per=per))
        if u.path=='/find':
            q=parse_qs(u.query).get('q',[''])[0].strip()
            if not 1<=len(q)<=240:return self.send({'error':'Gunakan 1–240 karakter.'})
            if live:
                return self.send(json.loads(search(q,10).to_json(orient='records',double_precision=12)))
            return self.send([r for r in rows if r['query'].casefold()==q.casefold()])
        super().do_GET()
if __name__=='__main__':
    server=HTTPServer(('127.0.0.1',8765),Handler)
    print('http://127.0.0.1:8765',flush=True)
    if '--open' in sys.argv:threading.Timer(.6,webbrowser.open,args=['http://127.0.0.1:8765']).start()
    server.serve_forever()

"""Read-only, subnet-limited Astrarium HTTP origin with single byte ranges."""
import argparse, ipaddress, json, mimetypes, re, http.client
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import unquote,urlsplit,quote

class Server(ThreadingHTTPServer):
    request_queue_size=64
    def verify_request(self,request,addr):
        request.settimeout(25)
        return ipaddress.ip_address(addr[0]) in self.network

class Handler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,pattern,*args):
        if args and str(args[1:2]) not in ("('200',)","('206',)","('304',)"):
            super().log_message(pattern,*args)
    def do_HEAD(self):self.serve(False)
    def do_GET(self):self.serve(True)
    def upstream(self,key,body):
        conn=http.client.HTTPConnection(self.server.source,timeout=25)
        try:
            headers={k:self.headers[k] for k in ('Range','If-None-Match') if k in self.headers}
            conn.request('GET' if body else 'HEAD','/'+quote(key),headers=headers)
            response=conn.getresponse()
        except (OSError,http.client.HTTPException):
            conn.close()
            return self.send_error(503)
        try:
            self.send_response(response.status)
            for k,v in response.getheaders():
                if k.lower() in ('content-type','content-length','content-range','accept-ranges','cache-control','content-security-policy','etag'):
                    self.send_header(k,v)
            self.send_header('X-Astrarium-Source','upstream')
            self.end_headers()
            if body:
                while chunk:=response.read(262144):self.wfile.write(chunk)
        except (OSError,http.client.HTTPException):self.close_connection=True
        finally:conn.close()

    def serve(self,body):
        host,port=self.server.server_address
        if self.headers.get('Host','').lower() not in self.server.hosts:
            return self.send_error(403)
        try:key=unquote(urlsplit(self.path).path,errors='strict').lstrip('/')
        except ValueError:return self.send_error(400)
        if key.startswith('lcars/'):key=key[6:]
        if key in ('','projector','projector/'):
            key='index.html' if not key else 'saucer-world.html'
        if key.endswith('/'):key+='index.html'
        if any(not part or part.startswith('.') for part in key.split('/')) or '\\' in key or '\0' in key or key.endswith('.tmp'):
            return self.send_error(404)
        if self.server.source and key in self.server.sizes:
            try:ready=(self.server.root/key).stat().st_size==self.server.sizes[key]
            except FileNotFoundError:ready=False
            if not ready:return self.upstream(key,body)
        try:
            file=(self.server.root/key).resolve(strict=True)
            if not file.is_relative_to(self.server.root) or not file.is_file():return self.send_error(404)
            f=file.open('rb')
        except (OSError,RuntimeError):return self.send_error(404)
        with f:
            info=file.stat()
            size=info.st_size
            tag=f'"{info.st_mtime_ns:x}-{size:x}"'
            if self.headers.get('If-None-Match')==tag:
                self.send_response(304);self.send_header('ETag',tag);self.end_headers();return
            start,end=0,size-1
            byte_range=self.headers.get('Range')
            if byte_range:
                match=re.fullmatch(r'bytes=(\d{0,18})-(\d{0,18})',byte_range)
                if match:
                    left,right=match.groups()
                    if left:
                        start=int(left)
                        if right:end=min(end,int(right))
                    elif right:start=max(0,size-int(right))
                    else:match=None
                if not match or start>end:
                    self.send_response(416);self.send_header('Content-Range',f'bytes */{size}')
                    self.send_header('Content-Length','0');self.end_headers();return
            self.send_response(206 if byte_range else 200)
            if byte_range:self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
            mime={'.js':'text/javascript','.mjs':'text/javascript','.mid':'audio/midi','.m4a':'audio/mp4',
                  '.glb':'model/gltf-binary','.gz':'application/gzip','.jsonl':'application/x-ndjson'}.get(file.suffix)
            self.send_header('Content-Type',mime or mimetypes.guess_type(key)[0] or 'application/octet-stream')
            self.send_header('Content-Length',str(max(0,end-start+1)))
            self.send_header('Cache-Control','no-cache')
            self.send_header('ETag',tag)
            self.send_header('Accept-Ranges','bytes')
            self.send_header('Content-Security-Policy',"connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob: data:; script-src 'self' blob: 'unsafe-inline' 'unsafe-eval'; frame-src 'self' blob:; object-src 'none'; base-uri 'self'")
            self.end_headers()
            if not body:return
            f.seek(start)
            left=end-start+1
            try:
                while left>0:
                    buf=f.read(min(left,256*1024))
                    if not buf:break
                    self.wfile.write(buf);left-=len(buf)
            except (ConnectionError,TimeoutError):self.close_connection=True

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('pack',type=Path)
    p.add_argument('--address',required=True,help='Private IPv4 interface and prefix, e.g. 192.168.1.53/24')
    p.add_argument('--port',type=int,default=8932)
    p.add_argument('--host-alias',action='append',default=[])
    p.add_argument('--source',help='Private origin host:port during migration')
    args=p.parse_args()
    addr=ipaddress.IPv4Interface(args.address)
    if not addr.ip.is_private or addr.ip.is_unspecified or not addr.network.is_private: p.error('Use a private interface and subnet')
    root=args.pack.resolve(strict=True)
    manifest=json.loads((root/'manifest.json').read_text())
    if 'core' not in manifest['groups']:p.error('Build the content pack first')
    with Server((str(addr.ip),args.port),Handler) as s:
        s.network=addr.network
        s.root=root
        s.hosts={str(addr.ip),f'{addr.ip}:{args.port}',*args.host_alias}
        s.source=args.source
        if args.source:
            from mirror import entries
            s.sizes={name:size for name,size,_ in entries(root)}
        print('Serving',root,'at',f'http://{addr.ip}:{args.port}/',flush=True)
        s.serve_forever()

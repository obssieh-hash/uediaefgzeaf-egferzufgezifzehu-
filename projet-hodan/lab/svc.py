#!/usr/bin/env python3
"""Services métier du labo.  svc.py NOM PORT:tls:CERT|PORT:http|PORT:raw ...
tls  -> HTTPS avec le certificat de la PKI Hodan (vérifiable par curl --cacert)
http -> HTTP clair ; raw -> bannière TCP (ex. SSH)"""
import http.server, socketserver, ssl, sys, threading, os
NOM, PKI = sys.argv[1], os.environ.get("PKI", ".")

def handler(port):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            b = f"{NOM} OK port {port} client {self.client_address[0]}\n".encode()
            self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        def log_message(self, *a): pass
    return H

class T(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True; allow_reuse_address = True

class Raw(socketserver.ThreadingTCPServer):
    daemon_threads = True; allow_reuse_address = True

class RawH(socketserver.BaseRequestHandler):
    def handle(self):
        self.request.sendall(f"SSH-2.0-{NOM}\r\n".encode())

for spec in sys.argv[2:]:
    p = spec.split(":"); port = int(p[0])
    if p[1] == "raw":
        s = Raw((os.environ.get("BIND", "0.0.0.0"), port), RawH)
    else:
        s = T((os.environ.get("BIND", "0.0.0.0"), port), handler(port))
        if p[1] == "tls":
            ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            ctx.load_cert_chain(f"{PKI}/certs/{p[2]}.crt", f"{PKI}/private/{p[2]}.key")
            s.socket = ctx.wrap_socket(s.socket, server_side=True)
    threading.Thread(target=s.serve_forever, daemon=True).start()
threading.Event().wait()

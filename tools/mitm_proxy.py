#!/usr/bin/env python3
"""国服客户端 HTTPS 中间人抓包代理（零第三方依赖：openssl CLI + 标准库 ssl）。

首跑自动生成根证书 tools/ca/ca.crt（需安装到 iPhone 并完全信任，见 README 提示）。
CONNECT 隧道按主机即时签发叶子证书并解密，请求记入 mitm_requests.log。
默认应答 502；后续通过 mitm_rules.json 升级为本地应答器。
"""
import socketserver
import http.server
import subprocess
import tempfile
import threading
import socket as socketmod
import ssl as sslmod
import sys
import os
from datetime import datetime

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8899
HERE = os.path.dirname(os.path.abspath(__file__))
CA_DIR = os.path.join(HERE, 'ca')
CA_CRT = os.path.join(CA_DIR, 'ca.crt')
CA_KEY = os.path.join(CA_DIR, 'ca.key')
LOG = os.path.join(HERE, 'mitm_requests.log')

# 还活着的主机：转发到真实服务器（B 站通用设施 + Apple）。其余解密记录后本地应答。
PASSTHROUGH_SUFFIXES = ('apple.com',)
PASSTHROUGH_HOSTS = {
    'static.biligame.net', 'api.biligame.net', 'p.biligame.com',
    'api.bilibili.com',
}
_leaf_lock = threading.Lock()
_leaf_serial = [2]


def log(*parts):
    line = ' | '.join(str(p) for p in parts)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(f'{datetime.now().strftime("%H:%M:%S")} {line}\n')
    print(line[:240], flush=True)


def ensure_ca():
    if os.path.exists(CA_CRT) and os.path.exists(CA_KEY):
        return
    os.makedirs(CA_DIR, exist_ok=True)
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                    '-keyout', CA_KEY, '-out', CA_CRT, '-days', '3650',
                    '-subj', '/CN=Magia Probe CA/O=MagiaOffline'],
                   check=True, capture_output=True)
    log('已生成根证书', CA_CRT)


def leaf_cert(host):
    """为 host 签发叶子证书（含 SAN），缓存在 ca/leafs/<host>.pem。"""
    safe = host.replace('*', '_')
    pem = os.path.join(CA_DIR, 'leafs', f'{safe}.pem')
    key = os.path.join(CA_DIR, 'leafs', f'{safe}.key')
    os.makedirs(os.path.dirname(pem), exist_ok=True)
    with _leaf_lock:
        if not (os.path.exists(pem) and os.path.exists(key)):
            _leaf_serial[0] += 1
            serial = _leaf_serial[0]
            subprocess.run(['openssl', 'req', '-new', '-newkey', 'rsa:2048', '-nodes',
                            '-keyout', key, '-out', os.path.join(CA_DIR, 'leafs', f'{safe}.csr'),
                            '-subj', f'/CN={host}'], check=True, capture_output=True)
            with tempfile.NamedTemporaryFile('w', suffix='.cnf', delete=False) as ext:
                ext.write(f'subjectAltName=DNS:{host}\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n')
                ext_path = ext.name
            subprocess.run(['openssl', 'x509', '-req', '-in', os.path.join(CA_DIR, 'leafs', f'{safe}.csr'),
                            '-CA', CA_CRT, '-CAkey', CA_KEY, '-set_serial', str(serial),
                            '-days', '825', '-out', pem, '-extfile', ext_path],
                           check=True, capture_output=True)
            os.unlink(ext_path)
            os.unlink(os.path.join(CA_DIR, 'leafs', f'{safe}.csr'))
    return pem, key


# 死接口的本地伪造应答（按 主机+路径 匹配；SDK 常见信封格式）
FAKE_RULES = [
    (('line1-sdk-app-api.biligame.net', '/api/agreement/config'),
     200, 'application/json', '{"code":0,"message":"success","data":{"agreement_list":[],"user_agreement":{},"show":false}}'),
]

# 兜底：所有游戏专属死域名（line1/line3 的 sdk/login/log 等）任意路径 → 通用成功信封
FAKE_ALL_HOSTS = (
    'line1-sdk-app-api.biligame.net', 'line3-sdk-app-api.biligame.net',
    'line3-sdk-center-login-sh.biligame.net', 'line3-sdkcenter-login.bilibiligame.net',
    'line1-sdk-center-login-sh.biligame.net',
    'line1-login.biligame.net', 'line3-login.biligame.net',
    'line1-log.biligame.net', 'line1-realtime-api.biligame.net',
    'line3-realtime-api.biligame.net', 'gameinfoc.biligame.net',
)


class InnerHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def __init__(self, rfile, wfile):
        self.rfile = rfile
        self.wfile = wfile
        self.raw_requestline = None
        self.requestline = ''
        self.command = ''
        self.path = ''
        self.request_version = ''
        self.headers = None
        self.close_connection = True
        self.server = None
        self.client_address = ('', 0)

    def _handle(self):
        host = self.headers.get('Host', '?')
        path = self.path.split('?')[0]
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else b''
        head = body[:600].decode('utf-8', 'replace').replace('\n', '\\n')
        log(f'{self.command} {self.path}  HOST={host}', f'BODY={head}')
        for (rule_host, rule_path), status, ctype, payload in FAKE_RULES:
            if host == rule_host and path == rule_path:
                data = payload.encode('utf-8')
                try:
                    self.send_response(status)
                    self.send_header('Content-Type', ctype)
                    self.send_header('Content-Length', str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
                    log(f'  → 规则应答 {status} {payload[:80]}')
                except Exception:
                    pass
                return
        if host in FAKE_ALL_HOSTS:
            data = b'{"code":0,"message":"success","data":{}}'
            try:
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                log(f'  → 兜底应答 200 通用信封')
            except Exception:
                pass
            return
        try:
            self.send_response(502)
            self.send_header('Content-Length', '0')
            self.end_headers()
        except Exception:
            pass

    do_GET = _handle
    do_POST = _handle
    do_PUT = _handle
    do_DELETE = _handle
    do_HEAD = _handle

    def log_message(self, *args):
        pass


def passthrough(host):
    for suffix in PASSTHROUGH_SUFFIXES:
        if host == suffix or host.endswith('.' + suffix):
            return True
    return host in PASSTHROUGH_HOSTS


def relay(a, b):
    try:
        while True:
            data = a.recv(65536)
            if not data:
                break
            b.sendall(data)
    except Exception:
        pass
    finally:
        try:
            b.shutdown(socketmod.SHUT_WR)
        except Exception:
            pass


class Proxy(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 30

    def do_GET(self):
        # 证书下载口：iPhone Safari 访问 http://<MacIP>:8899/ca.crt
        if self.path.startswith('/ca.crt'):
            with open(CA_CRT, 'rb') as f:
                data = f.read()
            self.send_response(200)
            self.send_header('Content-Type', 'application/x-x509-ca-cert')
            self.send_header('Content-Disposition', 'attachment; filename="magia-probe-ca.crt"')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        self.send_response(501)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_CONNECT(self):
        host_port = self.path
        host = host_port.split(':')[0]
        if passthrough(host):
            # 活主机：TCP 透明转发，不碰证书
            log('PASSTHROUGH', host_port)
            try:
                self.send_response(200, 'Connection Established')
                self.end_headers()
                upstream = socketmod.create_connection((host, 443), timeout=15)
                t1 = threading.Thread(target=relay, args=(self.connection, upstream), daemon=True)
                t2 = threading.Thread(target=relay, args=(upstream, self.connection), daemon=True)
                t1.start()
                t2.start()
                t1.join(60)
                upstream.close()
            except Exception as e:
                log(f'  转发异常 {host_port}: {e}')
            return
        log('CONNECT', host_port)
        try:
            self.send_response(200, 'Connection Established')
            self.end_headers()
            pem, key = leaf_cert(host)
            ctx = sslmod.SSLContext(sslmod.PROTOCOL_TLS_SERVER)
            ctx.load_cert_chain(pem, key)
            try:
                tls = ctx.wrap_socket(self.connection, server_side=True)
            except Exception as e:
                log(f'  TLS 握手失败 {host}: {e}')
                return
            self.connection = tls
            self.rfile = self.connection.makefile('rb', self.rbufsize)
            self.wfile = self.connection.makefile('wb', self.wbufsize)
            # 在解密后的隧道内处理内层 HTTP（单请求后关闭，不做 keep-alive）
            inner = InnerHandler(self.rfile, self.wfile)
            try:
                inner.handle_one_request()
            except Exception as e:
                log(f'  内层处理异常 {host}: {e}')
            try:
                tls.close()
            except Exception:
                pass
        except Exception as e:
            log(f'CONNECT 处理异常 {host_port}: {e}')

    def log_message(self, *args):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == '__main__':
    ensure_ca()
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(f'\n===== MITM 会话开始 {datetime.now()} =====\n')
    print(f'MITM 代理监听 0.0.0.0:{PORT}，日志：{LOG}')
    print(f'iPhone 需安装并完全信任根证书：{CA_CRT}')
    print('（AirDrop/邮件把 ca.crt 发到 iPhone → 设置里安装描述文件 →')
    print('  设置→通用→关于本机→证书信任设置→打开「Magia Probe CA」完全信任）')
    try:
        ip = subprocess.check_output(['ipconfig', 'getifaddr', 'en0'], text=True).strip()
        print(f'iPhone Wi-Fi 代理：{ip}:{PORT}')
    except Exception:
        pass
    try:
        Server(('0.0.0.0', PORT), Proxy).serve_forever()
    except KeyboardInterrupt:
        print('\n已停止')

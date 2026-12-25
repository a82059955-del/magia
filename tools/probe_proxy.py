#!/usr/bin/env python3
"""国服图鉴版启动请求抓包代理（零依赖）。

用法：在 Mac 上运行本脚本（默认 8899 端口），iPhone 连同一 Wi-Fi，
设置 Wi-Fi 的 HTTP 代理为 <Mac局域网IP>:8899，然后打开国服客户端。
所有请求（主机/路径/头/体）记入 probe_requests.log，默认应答 502。
"""
import socketserver
import http.server
import sys
import os
from datetime import datetime

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8899
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'probe_requests.log')


def log(*parts):
    line = ' | '.join(str(p) for p in parts)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(f'{datetime.now().strftime("%H:%M:%S")} {line}\n')
    print(line[:220], flush=True)


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def _handle(self):
        # 绝对式请求（代理模式）的 host 在 self.path 里
        host = self.headers.get('Host', '?')
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else b''
        head = body[:400].decode('utf-8', 'replace').replace('\n', '\\n')
        log(f'{self.command} {self.path}  HOST={host}  UA={self.headers.get("User-Agent", "?")[:60]}', f'BODY={head}')
        try:
            self.send_response(502)
            self.send_header('Content-Length', '0')
            self.end_headers()
        except Exception:
            pass

    do_GET = _handle
    do_POST = _handle
    do_PUT = _handle
    do_HEAD = _handle

    def do_CONNECT(self):
        log(f'CONNECT {self.path}（HTTPS 隧道——仅记录不转发）')
        try:
            self.send_response(502)
            self.send_header('Content-Length', '0')
            self.end_headers()
        except Exception:
            pass

    def log_message(self, *args):
        pass


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == '__main__':
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(f'\n===== 会话开始 {datetime.now()} =====\n')
    print(f'抓包代理监听 0.0.0.0:{PORT}，日志：{LOG}')
    print('iPhone Wi-Fi 代理设置为：', end='')
    try:
        import subprocess
        ip = subprocess.check_output(['ipconfig', 'getifaddr', 'en0'], text=True).strip()
        print(f'{ip}:{PORT}')
    except Exception:
        print(f'<Mac局域网IP>:{PORT}（用 ipconfig getifaddr en0 查看）')
    try:
        Server(('0.0.0.0', PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        print('\n已停止')

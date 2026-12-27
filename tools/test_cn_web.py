"""Run the production HTTP code against fixtures or an extracted offline-web/www."""
import ctypes as c
import http.client
from pathlib import Path
import os
import re
import socket
import subprocess
import sys
import tempfile
import threading

src = Path(__file__).resolve().parents[1] / 'original/cn-offline/MagiaWebHTTP.c'
with tempfile.TemporaryDirectory() as tmp:
    lib = Path(tmp) / 'web.so'
    subprocess.run([os.getenv('CC','cc'), '-Wall','-Wextra','-Werror','-shared','-fPIC',
                    str(src),'-o',str(lib)],check=True)
    web = c.CDLL(str(lib))
    web.magiaWebServe.argtypes = [c.c_int,c.c_int,c.c_char_p,c.POINTER(c.c_char_p)]
    root = Path(sys.argv[1]) if len(sys.argv)>1 else Path(tmp) / 'www'
    base = root / 'magica'
    if len(sys.argv)==1:
        base.mkdir(parents=True)
        (base/'index.html').write_text('<script src="engine.js"></script>')
        (base/'engine.js').write_text('window.test=1')
        (base/'master.bin').write_bytes(bytes(range(256))*1024)
        (base/'link').symlink_to(src)
    directory = os.open(root,os.O_RDONLY)
    listener = socket.socket(fileno=web.magiaWebListen())
    assert listener.getsockname()==('127.0.0.1',8982)
    listener.settimeout(5)
    def get(path, status=200, method='GET', headers=None):
        result=[]
        def once():
            conn,_=listener.accept()
            with conn:
                kind=c.c_char_p()
                result.append(web.magiaWebServe(conn.fileno(),directory,b'test',c.byref(kind)))
        worker=threading.Thread(target=once)
        worker.start()
        client=http.client.HTTPConnection('127.0.0.1',8982,timeout=10)
        client.request(method,path,headers={'Cookie':'x=y; mg14=test'} if headers is None else headers)
        response=client.getresponse()
        data=response.read()
        worker.join()
        client.close()
        assert response.status==status and result==[status],(path,response.status,result)
        return response,data
    res,index=get('/magica/index.html?v=1',headers={'X-Magia-Entry':'test'})
    assert res.getheader('Set-Cookie').startswith('mg14=test;')
    assert index==(base/'index.html').read_bytes()
    scripts=re.findall(rb"""<script\b[^>]*?\bsrc=["']([^"']+)["']""",index,re.I)
    assert scripts
    for script in scripts:
        name=script.decode()
        res,body=get('/magica/'+name)
        assert 'javascript' in res.getheader('Content-Type') and body==(base/name).read_bytes()
    assert get('/magica/master.bin')[1]==(base/'master.bin').read_bytes()
    assert get('/magica/master.bin',method='HEAD')[1]==b''
    get('/magica/index.html',403,headers={})
    get('/magica/index.html',403,headers={'Host':'example.org','Cookie':'mg14=test'})
    get('/magica/master.bin',403,headers={'X-Magia-Entry':'test'})
    get('/magica/master.bin',405,method='POST')
    for path in ['/magica/../magica/index.html','/magica/%2e%2e/magica/index.html',
                 '/magica/index.html%00','/magica/link','/magica/','/magica/missing','/index.html']:
        get(path,404)
    listener.close()
    os.close(directory)
    print('Loopback HTTP passed: index,',len(scripts),'scripts, master, HEAD, access and path checks')

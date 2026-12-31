"""CN client V24. No additional controls, codecs or save changes."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v23 import stage as previous

def stage(root,audit=True):
    previous(root)
    p=Path(root)/'www/magica/entry.js'
    s=p.read_text()
    s=once(s,"     window.__mgStory18?.('live',id)","""     window.__mgStory18?.('live',id)
     requestAnimationFrame(()=>{
       if(request!==seq||!inHome())return
       window.mgHomeRefresh23()
     })""")
    p.write_text(s)
    if audit:
        from cn_audit24 import build
        build(root)

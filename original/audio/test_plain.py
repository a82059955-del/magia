"""Generate synthetic silent audio only. Run from any directory on Linux."""
import struct, tempfile, subprocess, zipfile
from pathlib import Path

def crc(b):
 c=0
 for x in b:
  c ^=x<<8
  for _ in range(8):c=((c<<1)^(0x8005 if c&32768 else 0))&65535
 return b+struct.pack('>H',c)
h=b'HCA\0'+struct.pack('>HH',512,64)+b'fmt\0'+struct.pack('>IIHH',0x1000000+44100,44,128,128)+b'comp'+struct.pack('>H',128)+bytes([1,15,1,0,64,64,0,0,0,0])+b'ciph\0\0pad\0'
data=(crc(h.ljust(62,b'\0'))+crc(b'\xff\xff'+bytes(124))*44)
import sys
if sys.argv[1:]==['--fixture']:
 Path('plain.hca').write_bytes(data)
 sys.exit(0)
with tempfile.TemporaryDirectory() as d:
 def run(*cmd):subprocess.run(cmd,cwd=d,check=True)
 Path(d,'plain.hca').write_bytes(data)
 run('cc','-std=c11','-Wall',str(Path(__file__).resolve().with_name('test_plain.c')),'-lz','-o','check')
 for mode in [zipfile.ZIP_STORED,zipfile.ZIP_DEFLATED]:
  with zipfile.ZipFile(Path(d,'voices.zip'),'w',mode) as z:
   z.writestr('test/sound_native/voice/vo_test_01_hca.hca',data)
  run('./check','voices.zip')
import struct,sys
b=open(sys.argv[1],'rb').read();p=32
for i in range(struct.unpack_from('<I',b,16)[0]):
 c,n=struct.unpack_from('<II',b,p)
 if c==2:
  a,m,o,l=struct.unpack_from('<4I',b,p+8)
  for j in range(m):
   x,t,_,d,v=struct.unpack_from('<IBBHQ',b,a+j*16)
   if t==1:print(b[o+x:].split(b'\0',1)[0].decode(),d>>8)
 if c==12:print('lib',b[p+24:p+n].split(b'\0')[0])
 if c==50:print('platform',struct.unpack_from('<3I',b,p+8))
 p+=n

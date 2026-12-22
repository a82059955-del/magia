import re,json
from pathlib import Path
def bundle(dest,source=Path(".")):
 modules={}
 def walk(name):
  if name in modules:return
  f=source/'offline/src'/(name+'.js')
  code=f.read_text()
  modules[name]=code
  for dep in re.findall(r"""require\(['"]\./([\w-]+)['"]\)""",code):walk(dep)
 for name in ('profiles','session','offline-transport'):walk(name)
 reader=(source/'offline/tools/read-compact-catalog.js').read_text().replace("const fs=require('node:fs');",'').replace('module.exports=function','const decode=function').replace('const b=Buffer.isBuffer(file)?file:fs.readFileSync(file);',"""const b=new Uint8Array(file), view=new DataView(file);
 b.readUInt32BE=i=>view.getUint32(i);b.readDoubleBE=i=>view.getFloat64(i);
 """).replace('b.subarray(0,8).toString()', 'new TextDecoder().decode(b.subarray(0,8))')
 with dest.open('w') as out:
  out.write('(function(){const factories={}, cache={};\n')
  for n,code in modules.items():
   out.write('factories["./'+n+'"]=function(module,exports,require){\n'+code+'\n};\n')
  out.write(Path(__file__).with_name('saves.js').read_text()+'\n'+reader+'\n'+Path(__file__).with_name('start.js').read_text()+'\n})();')
 print(len(modules),dest.stat().st_size)

import subprocess,pathlib,os,collections,sys
def imports(file):
 lines=subprocess.check_output(['python3','cross/symbols.py',file],text=True).splitlines()
 libs=[s.split("'")[1] for s in lines if s.startswith('lib ')]
 return {s.split()[0]:libs[int(s.split()[1])-1] if libs else '' for s in lines if s.startswith('_')}
ref=imports(sys.argv[1])
ref['_OBJC_CLASS_$_NSArray']='/System/Library/Frameworks/Foundation.framework/Foundation'
groups=collections.defaultdict(list)
for sym in imports('/tmp/main91.o'):groups[ref[sym]].append(sym)
args=[]
for i,(name,syms) in enumerate(groups.items()):
 t=pathlib.Path('/tmp/framework91%d.tbd'%i)
 t.write_text("""--- !tapi-tbd
tbd-version: 4
targets: [ arm64-ios ]
install-name: '%s'
exports:
  - targets: [ arm64-ios ]
    symbols: [ %s ]
...
"""%(name,', '.join(syms)))
 if 'libSystem.B' in name:pathlib.Path('/tmp/libSystem.tbd').write_bytes(t.read_bytes())
 else:args.append(str(t))
subprocess.run([os.environ['LD64'],'-arch','arm64','-platform_version','ios','16.0','16.0','-pie','-no_adhoc_codesign','-o','/tmp/Magia91','/tmp/main91.o','/tmp/libSystem.tbd',*args],check=True)
imports91=imports('/tmp/Magia91')
for sym,lib in imports91.items():
 if ref.get(sym)!=lib:print('Check',sym,lib,ref.get(sym))

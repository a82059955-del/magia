// Use Node's --require for upstream integration tests, with MAGIA_WEB pointing
// at the staged www/magica. A test may import extra host-only fixture helpers.
'use strict'
const fs=require('node:fs'), path=require('node:path')
const src=fs.readFileSync(path.join(process.env.MAGIA_WEB,'engine.js'),'utf8')
const end=src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog'))
if(end<0)throw Error('Missing native entry')
const {r,decode,names,codec}=new Function('return '+src.slice(0,end)+
  'return {r:require,decode,names:Object.keys(factories),codec:JSON}})()')()
const offline=path.dirname(path.dirname(path.resolve(process.argv[1])))
for(const k of names){
  const file=path.resolve(offline,'src',k+'.js')
  if(fs.existsSync(file))require.cache[file]={id:file,filename:file,loaded:true,exports:r(k)}
}
const reader=path.resolve(offline,'tools/read-compact-catalog.js')
require.cache[reader]={id:reader,filename:reader,loaded:true,
    exports:input=>decode(new Uint8Array(Buffer.isBuffer(input)?input:fs.readFileSync(input)).buffer)}
// Two Android allocation tests spy on the global stringify method. WK captures
// its own reference before loading jQuery, so install the spy on that same object.
if(path.basename(process.argv[1])==='patrol-claim-replay.test.js')global.JSON=codec

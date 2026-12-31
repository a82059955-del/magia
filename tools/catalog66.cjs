// SPDX-License-Identifier: GPL-3.0-only
// Read-only audit input for the 1.8.5 assets/magia/offline/catalog.json.
// References point to previously decoded objects. Preserve shared identity
// so traversing every encounter won't count shared skills repeatedly.
'use strict'
const assert = require('node:assert/strict')

function decode(bytes) {
  assert.equal(bytes.toString('ascii',0,8),'MCATBIN1')
  let at=8
  const u32=()=>{ const n=bytes.readUInt32BE(at); at+=4; return n }
  const count=u32(), root=u32(), size=u32()
  assert(size===bytes.length-at && count<=size && root<count)
  const rows=[]
  function ref() {
    const i=u32()
    assert(i<rows.length,'invalid catalog reference')
    return rows[i]
  }
  for(let i=0;i<count;i++){
    const type=bytes.readUInt8(at++)
    if(type<3){ rows.push([null,false,true][type]); continue }
    if(type===3){ rows.push(bytes.readDoubleBE(at)); at+=8; continue }
    const length=u32()
    if(type===4){
      assert(length<=bytes.length-at)
      rows.push(bytes.toString('utf8',at,at+length))
      at+=length
      continue
    }
    assert(length<=(bytes.length-at)/4)
    if(type===5){ rows.push(Array.from({length},ref)); continue }
    assert.equal(type,6)
    const row=Object.create(null)
    for(let j=0;j<length;j++){
      const name=ref()
      assert(typeof name==='string' && !Object.hasOwn(row,name))
      row[name]=ref()
    }
    if(length>16){
      const seen=new Uint8Array(length)
      for(let j=0;j<length;j++){
        const index=u32()
        assert(index<length && !seen[index])
        seen[index]=1
      }
    }
    rows.push(row)
  }
  assert.equal(at,bytes.length)
  return rows[root]
}

function artifacts(skill,arts) {
  return Object.keys(skill).filter(k=>/^artId[1-9]\d*$/.test(k)&&skill[k])
    .sort((a,b)=>Number(a.slice(5))-Number(b.slice(5))).map(key=>{
      const id=skill[key]
      assert.equal(arts[id]?.artId,id)
      return id
    })
}
module.exports={decode,artifacts}

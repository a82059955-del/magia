// Standalone lab only: the previous host offers two files. Keep all virtual
// slots in one atomic document under a separate bundle ID. No shared user files.
function labStorage(native){
 let pending=Promise.resolve()
 return (op,slot,value)=>{
   const job=pending.then(async()=>{
     const raw=await native('read','auto')
     const obj=raw?JSON.parse(raw):{format:'magia-lab-47',slots:{}}
     if(obj.format!=='magia-lab-47'||!obj.slots)throw Error('测试档案格式异常')
     if(op==='read')return obj.slots[slot]??''
     if(slot==='export'){
       const box=document.createElement('textarea')
       box.readOnly=true;box.value=value;box.style.width='94%'
       document.body.append(box);box.focus();box.select()
       return '下方文本，请全选复制并保存为 JSON'
     }
     obj.slots[slot]=value
     const next=JSON.stringify(obj)
     if(next.length>40*1024*1024)throw Error('独立测试版总存档空间不足')
     return native('write','auto',next)
   })
   pending=job.catch(()=>{})
   return job
 }
}

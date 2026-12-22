window.calls=[]
function gameCommand(c){
  calls.push(String(c).slice(0,130))
  if(c==='game:70,nativeCallback')setTimeout(()=>nativeCallback(''),10)
  if(c.startsWith('game:60,')){
    const images=JSON.parse(c.slice(8))
    const apply=()=>document.querySelectorAll('img[data-nativeimgkey]').forEach(img=>{
      const file=images[img.dataset.nativeimgkey] || img.dataset.src
      if(!file || !/^resource\/image_native\/[a-zA-Z0-9_./-]+$/.test(file) || file.includes('..'))return
      const url='/magica/'+file
      if(img.getAttribute('src')!==url)img.src=url
    })
    apply()
    requestAnimationFrame(apply)
  }
  if(c.startsWith('game:410,')){
    const {filedir,filename}=JSON.parse(c.slice(9))
    if(/\.(png|jpg)$/.test(filename)){
      const url=new URL('/magica/'+filedir+filename,location.origin)
      document.body.style.background='center/cover no-repeat url("'+url.href+'")'
    }
  }
}
window.webkit={messageHandlers:{gameCommand:{postMessage:gameCommand}}}

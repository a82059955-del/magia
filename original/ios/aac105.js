let watchingAAC=false
function renderAAC(key,s){
 const a=s.aac||{},phase=a.phase
 watchingAAC=false
 if(!['12','13'].includes(key)||!s.ready)return
 const phaseName={index:'正在索引',running:'转换中',paused:'已暂停',space:'空间不足',error:'请重新校验语音包',done:'扫描完成'}
 const done=a.done||0,total=a.total||0,skip=a.skip||0
 const label=phaseName[phase]||'等待索引'
 $('status').textContent='已安装 · AAC '+label+(total?' · '+done+'/'+total+' · 已转 '+(done-skip)+' · 跳过 '+skip:'')
 if(total){
   $('progress').max=total
   $('progress').value=done
 }
 watchingAAC=!phase||phase==='index'||phase==='running'
 if(phase==='running')action('暂停转换',k=>invoke(k,'aacPause'))
 if(phase==='paused'||phase==='space')action('继续转换',k=>invoke(k,'aacResume'))
}

// SPDX-License-Identifier: GPL-3.0-only
// The two news columns and the close button use a 1024px canvas. The
// fixed popup is outside #baseContainer, so it cannot inherit its scale.
function fitAnnounce7112(popup){
 const el=popup.popupView.el,host=el.parentElement,view=window.visualViewport
 if(!host||!el.classList.contains('announcementPopup'))return
 const fit=()=>{
   if(!el.isConnected)return
   const box=host.getBoundingClientRect()
   const w=Math.min(box.width,view?.width||box.width),h=Math.min(box.height,view?.height||box.height)
   if(!(w>0&&h>0))return
   const scale=Math.min(1,w/1024,h/576)
   const style=el.style
   if(scale===1&&w===box.width&&h===box.height){
     for(const key of ['zoom','width','height','left','top'])style.removeProperty(key)
   }else{
     style.setProperty('zoom',String(scale))
     style.setProperty('width',Math.max(1024,w/scale)+'px','important')
     style.setProperty('height',Math.max(576,h/scale)+'px','important')
     style.setProperty('left',(view?.offsetLeft||0)/scale+'px','important')
     style.setProperty('top',(view?.offsetTop||0)/scale+'px','important')
   }
 }
 const observer=window.ResizeObserver&&new ResizeObserver(fit)
 observer?.observe(host)
 view?.addEventListener('resize',fit)
 window.addEventListener('resize',fit)
 popup.releaseAnnounce7112=()=>{
   observer?.disconnect()
   view?.removeEventListener('resize',fit)
   window.removeEventListener('resize',fit)
   popup.releaseAnnounce7112=null
 }
 fit()
}

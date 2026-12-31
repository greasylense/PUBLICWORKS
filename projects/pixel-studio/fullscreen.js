'use strict';
(()=>{
  const stage=document.getElementById('stage'),enter=document.getElementById('fullscreen'),exit=document.getElementById('exitFullscreen');
  let previousOverflow='',restoreFocus=null;
  const nativeElement=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const active=()=>nativeElement()===stage||stage.classList.contains('fullscreen-fallback');
  function sync(){
    const enabled=active();enter.setAttribute('aria-label',enabled?'Exit fullscreen visualizer':'Enter fullscreen visualizer');
    enter.textContent=enabled?'↙ Exit fullscreen':'⛶ Fullscreen';
    if(!enabled&&restoreFocus){restoreFocus.focus();restoreFocus=null}
  }
  function fallback(){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';stage.classList.add('fullscreen-fallback');sync();exit.focus()}
  async function toggle(){
    if(active()){
      if(stage.classList.contains('fullscreen-fallback')){stage.classList.remove('fullscreen-fallback');document.body.style.overflow=previousOverflow;sync()}
      else{try{if(document.exitFullscreen)await document.exitFullscreen();else await document.webkitExitFullscreen?.()}catch{exit.focus()}}
      return;
    }
    restoreFocus=document.activeElement;
    try{
      if(stage.requestFullscreen)await stage.requestFullscreen();
      else if(stage.webkitRequestFullscreen)await stage.webkitRequestFullscreen();
      else{fallback();return}
      sync();exit.focus();
    }catch{fallback()}
  }
  enter.onclick=toggle;exit.onclick=toggle;
  document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&stage.classList.contains('fullscreen-fallback')){event.preventDefault();toggle();return}
    const target=event.target;
    if(event.key.toLowerCase()==='f'&&!event.repeat&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!target.isContentEditable&&!['INPUT','TEXTAREA','SELECT','AUDIO','VIDEO'].includes(target.tagName)){event.preventDefault();toggle()}
  });
})();

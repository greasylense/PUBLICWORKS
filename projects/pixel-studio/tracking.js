'use strict';
(()=>{
  const el=id=>document.getElementById(id),clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
  let worker=null,ready=false,busy=false,lastFrame=-Infinity,generation=0,timeout=null,lastResult=0;
  let neutralPalm=null,currentZoom=1,lastZoomTime=0,lastGestureTime=0;
  let gestureState={x:.5,y:.5,pinch:0,spread:0,twist:0,tilt:0,proximity:0};
  let hands=[],face=[],expressions=[],available={hands:false,face:false};
  const wanted=()=>el('trackHands').checked||el('trackFace').checked;
  const status=message=>{el('trackingStatus').textContent=message};
  function reset(){hands=[];face=[];expressions=[];lastResult=0;neutralPalm=null;currentZoom=1;lastZoomTime=0;lastGestureTime=0;gestureState={x:.5,y:.5,pinch:0,spread:0,twist:0,tilt:0,proximity:0}}
  function stop(){generation++;worker?.terminate();worker=null;ready=busy=false;clearTimeout(timeout);reset()}
  function start(){
    if(worker||!wanted())return;
    if(!window.Worker||!window.createImageBitmap){status('Tracking is unavailable in this browser. Camera and audio effects still work.');return}
    status('Loading hand and face models…');const run=++generation;
    try{worker=new Worker('tracking-worker.js');
      timeout=setTimeout(()=>{stop();status('Tracking download timed out. Check your connection, then toggle tracking to retry.')},45000);
      worker.onmessage=({data})=>{
        if(run!==generation)return;
        if(data.type==='ready'){clearTimeout(timeout);available={hands:data.hands,face:data.face};ready=true;status(data.hands&&data.face?'Ready. Start the webcam to track your hands and face.':data.hands||data.face?'Only '+(data.hands?'hand':'face')+' tracking loaded. Toggle to retry both.':'Models unavailable. Toggle tracking to retry.');if(!data.hands&&!data.face)stop()}
        if(data.type==='result'){busy=false;hands=data.hands;face=data.face;expressions=data.expressions;lastResult=performance.now();status((el('trackHands').checked?hands.length+' hand'+(hands.length===1?'':'s'):'Hands off')+' / '+(el('trackFace').checked?(face.length?'Face tracked':'No face'):'Face off'))}
        if(data.type==='error'){stop();status(data.message)}
      };
      worker.onerror=()=>{stop();status('Tracking could not start. Check your connection and toggle tracking to retry.')};
      worker.postMessage({type:'init'});
    }catch{stop();status('Tracking is unavailable. Camera and audio effects still work.')}
  }
  for(const id of ['trackHands','trackFace'])el(id).onchange=()=>{reset();if(wanted())start();else{stop();status('Tracking off.')}};
  const point=p=>({x:el('mirror').checked?1-p.x:p.x,y:p.y});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const fresh=()=>performance.now()-lastResult<450;
  function handControl(index){
    if(!el('trackHands').checked||!hands.length||!fresh())return null;
    const hand=hands[index%hands.length];
    const palm=Math.max(.025,distance(hand[0],hand[9]));
    return {...point(hand[9]),pinch:clamp(1-distance(hand[4],hand[8])/palm/ .85)};
  }
  function palmSize(hand){return (distance(hand[0],hand[9])+distance(hand[5],hand[17]))/2}
  function handZoom(){
    const now=performance.now(),dt=lastZoomTime?Math.min(.1,Math.max(0,(now-lastZoomTime)/1000)):1/60;lastZoomTime=now;
    let target=1;
    if(el('handZoom').checked&&el('trackHands').checked&&hands.length&&fresh()){
      const size=palmSize(hands[0]);
      if(size>.015){
        if(neutralPalm===null)neutralPalm=size;
        const ratio=size/neutralPalm;
        const strength=Number(el('trackingStrength').value)/100;
        target=clamp(1+(ratio-1)*strength*1.6,.6,1.8);
      }
    }
    currentZoom+=(target-currentZoom)*(1-Math.exp(-7*dt));
    return currentZoom;
  }
  el('resetHandZoom').onclick=()=>{neutralPalm=el('trackHands').checked&&hands.length&&fresh()?palmSize(hands[0]):null;el('trackingStatus').textContent='Zoom reset. This hand distance is now the neutral view.'};
  el('handZoom').onchange=()=>{neutralPalm=null};
  function faceControl(){
    if(!el('trackFace').checked||!face.length||!fresh())return null;
    const value=name=>expressions.find(c=>c.categoryName===name)?.score||0;
    return {...point(face[1]),smile:(value('mouthSmileLeft')+value('mouthSmileRight'))/2,jaw:value('jawOpen'),tilt:clamp((point(face[263]).y-point(face[33]).y)*3,-1,1)};
  }
  window.pixelTracking={
    zoom:handZoom,
    gestures(){
      const hand=handControl(0),head=faceControl();
      const other=hands.length>1?handControl(1):null;
      let twist=0;
      if(hand){const wrist=point(hands[0][0]),middle=point(hands[0][9]);twist=clamp((Math.atan2(middle.x-wrist.x,wrist.y-middle.y))/Math.PI,-.75,.75)}
      let proximity=0;if(hand){const size=palmSize(hands[0]);if(size>.015){if(neutralPalm===null)neutralPalm=size;proximity=clamp((size/neutralPalm-1)*2,-.5,1)}}
      const target={proximity,x:hand?hand.x:.5,y:hand?hand.y:.5,pinch:hand?hand.pinch:0,spread:hand&&other?clamp(distance(hand,other)/.65):0,twist,tilt:head?head.tilt:0};
      const now=performance.now(),dt=lastGestureTime?Math.min(.1,(now-lastGestureTime)/1000):1/60;lastGestureTime=now;
      for(const key of Object.keys(target))gestureState[key]+=(target[key]-gestureState[key])*(1-Math.exp(-9*dt));
      const strength=Number(el('trackingStrength').value)/100;
      return {...gestureState,strength};
    },
    update(video,timestamp,live){
      if(!live){if(lastResult){reset();status(wanted()?'Ready. Start the webcam to track.':'Tracking off.')}return}
      if(!wanted()||!ready||busy||video?.readyState<2||timestamp-lastFrame<83)return;
      busy=true;lastFrame=timestamp;const run=generation;
      createImageBitmap(video,{resizeWidth:480,resizeHeight:Math.max(1,Math.round(480*video.videoHeight/video.videoWidth))}).then(frame=>{
        if(run!==generation||!worker){frame.close();return}
        worker.postMessage({type:'frame',frame,timestamp,hands:el('trackHands').checked&&available.hands,face:el('trackFace').checked&&available.face},[frame]);
      }).catch(()=>{if(run===generation){busy=false;reset();status('Camera frame unavailable. Tracking will retry.')}});
    },
    apply(region,index){
      const amount=Number(el('trackingStrength').value)/100;
      if(!amount)return region;
      const hand=handControl(index),head=faceControl();if(!hand&&!head)return region;
      const r={...region};
      if(hand){const pull=amount*.48;r.x+=(hand.x-(r.x+r.w/2))*pull;r.y+=(hand.y-(r.y+r.h/2))*pull;
        r.w*=1+hand.pinch*amount*.7;r.h*=1+hand.pinch*amount*.35;r.sample=r.sample*(1-amount*.6)+hand.x*100*amount*.6;
        r.blend=Math.max(r.blend,35*amount+hand.pinch*amount*30)}
      if(head){r.x+=(head.x-.5)*amount*.14;r.y+=(head.y-.5)*amount*.14;r.w*=1+head.jaw*amount*.35;r.sample+=head.tilt*amount*20;r.blend=Math.max(r.blend,head.jaw*amount*25)}
      r.w=clamp(r.w,.005,.98);r.h=clamp(r.h,.005,.98);r.x=clamp(r.x,0,1-r.w);r.y=clamp(r.y,0,1-r.h);r.sample=clamp(r.sample,0,100);r.blend=clamp(r.blend,0,100);return r;
    },
    hue(){const head=faceControl();return head?head.smile*Number(el('trackingStrength').value)*1.2:0},
    draw(ctx,W,H){
      if(!el('trackingGuides').checked||!fresh())return;
      ctx.save();ctx.lineWidth=Math.max(1,W/800);ctx.strokeStyle='#d8fa62';ctx.fillStyle='#d8fa62';
      if(el('trackHands').checked)for(const hand of hands){
        for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,13,17,0],[9,10,11,12],[13,14,15,16],[17,18,19,20]]){
          ctx.beginPath();chain.forEach((id,i)=>{const p=point(hand[id]);ctx[i?'lineTo':'moveTo'](p.x*W,p.y*H)});ctx.stroke()}
        for(const id of [4,8]){const p=point(hand[id]);ctx.beginPath();ctx.arc(p.x*W,p.y*H,4,0,Math.PI*2);ctx.fill()}
      }
      if(el('trackFace').checked&&face.length){ctx.strokeStyle='#73e8ff';ctx.beginPath();const outline=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];outline.forEach((id,i)=>{const p=point(face[id]);ctx[i?'lineTo':'moveTo'](p.x*W,p.y*H)});ctx.closePath();ctx.stroke()}
      ctx.restore();
    },reset,stop
  };
  window.addEventListener('pagehide',stop);
})();

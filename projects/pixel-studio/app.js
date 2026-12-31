'use strict';
const $=id=>document.getElementById(id), canvas=$('canvas'),ctx=canvas.getContext('2d'), base=document.createElement('canvas'),bc=base.getContext('2d');
let live=false,cameraStream=null,micStream=null,audioContext=null,analyser=null,audioSamples=null,micSource=null,cameraRequest=0,micRequest=0;
let musicURL=null,musicSource=null,musicDestination=null,scene=0,lastCutTime=-1000,previousBassEnergy=0;
let previousBandEnergy=new Float32Array(12),bandHits=new Float32Array(12),bandPeaks=new Float32Array(12).fill(.2);
let frequencyData=null,frequencyBands=new Float32Array(12),bass=0,mids=0,highs=0,beat=0,visualPhase=0,lastAudioTime=0;
let bodyMotion={x:.5,y:.5,energy:0};
let motionLevel=0,soundLevel=0,previousPixels=null,lastMotionTime=0,animationTime=0;
const zoomCanvas=document.createElement('canvas'),zoomContext=zoomCanvas.getContext('2d');
const motionCanvas=document.createElement('canvas');motionCanvas.width=64;motionCanvas.height=48;
const motionContext=motionCanvas.getContext('2d',{willReadFrequently:true});
let media=null,isVideo=false,regions=[],selected=null,serial=0,drag=null,url=null,recording=false,recorder=null,statusTimer;
const notify=message=>{$('status').textContent=message;$('status').style.display='block';clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('status').style.display='none',4000)};
function resize(w,h){const scale=Math.min(1,1600/Math.max(w,h));canvas.width=base.width=Math.round(w*scale);canvas.height=base.height=Math.round(h*scale)}
function demo(){resize(1000,900);bc.fillStyle='#fafaf5';bc.fillRect(0,0,1000,900);let g=bc.createRadialGradient(500,420,5,500,460,330);g.addColorStop(0,'#ffef9a');g.addColorStop(.3,'#f7a735');g.addColorStop(.65,'#ed6024');g.addColorStop(1,'#9d3b35');bc.fillStyle=g;bc.beginPath();bc.ellipse(500,470,260,320,-.4,0,Math.PI*2);bc.fill();bc.fillStyle='#e9caba';bc.beginPath();bc.ellipse(660,600,110,190,.6,0,Math.PI*2);bc.fill();bc.fillStyle='#343c35';bc.beginPath();bc.ellipse(380,345,55,90,-.4,0,Math.PI*2);bc.fill();bc.fillStyle='#f7eecc';bc.beginPath();bc.ellipse(405,322,13,23,-.4,0,Math.PI*2);bc.fill();scatter()}
function makeRegion(x,y,w,h,axis='x'){return{id:++serial,x,y,w,h,axis,sample:50,slice:1,blend:100}}
function scatter(){if(recording)return;regions=[];for(let i=0;i<12;i++){let x=.08+Math.random()*.7,y=.06+Math.random()*.73;regions.push(makeRegion(x,y,Math.min(.1+Math.random()*.23,1-x),Math.min(.08+Math.random()*.24,1-y),i%2?'x':'y'))}selected=regions.at(-1);sync();render()}
function render(guides=$('guides').checked,trackingGuides=true){if(isVideo&&media?.readyState>=2){bc.save();if(live&&$('mirror').checked){bc.translate(base.width,0);bc.scale(-1,1)}bc.drawImage(media,0,0,base.width,base.height);bc.restore()}ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save();const musicMode=isMusicMode();const zoom=musicMode?1+bass*.025+beat*.012:1;ctx.translate(canvas.width/2,canvas.height/2);ctx.scale(zoom,zoom);ctx.drawImage(base,-canvas.width/2,-canvas.height/2);ctx.restore();const W=canvas.width,H=canvas.height;const sourceVisibility=Number($('sourceVisibility').value)/100;const guideRegions=[];const mode=$('effectMode').value;if(mode!=='pixel')drawVisualMode(mode,W,H);if(mode==='pixel')for(const [index,r] of regions.entries()){const effect=live?window.pixelTracking.apply(musicMode?musicRegion(r,index,regions.length):reactiveRegion(r),index):(musicMode?musicRegion(r,index,regions.length):reactiveRegion(r));if(effect.blend<.1)continue;const x=effect.x*W,y=effect.y*H,w=effect.w*W,h=effect.h*H;ctx.globalAlpha=effect.blend/100;ctx.imageSmoothingEnabled=false;const color=colorStyle(r);if(color&&musicMode)color.amount*=effect.blend/Math.max(1,r.blend);ctx.filter=color?`saturate(${1+color.amount*3}) contrast(${1+color.amount*.25})`:'none';if(effect.axis==='x'){let sw=Math.min(r.slice,w),sx=Math.max(0,Math.min(W-sw,x+(w-sw)*effect.sample/100));ctx.drawImage(base,sx,y,sw,h,x,y,w,h)}else{let sh=Math.min(r.slice,h),sy=Math.max(0,Math.min(H-sh,y+(h-sh)*effect.sample/100));ctx.drawImage(base,x,sy,w,sh,x,y,w,h)}ctx.filter='none';ctx.globalAlpha=1;paintColor(r,x,y,w,h,color);if(guides&&!recording)guideRegions.push({r,x,y,w,h})}if(sourceVisibility>0){ctx.save();ctx.globalAlpha=sourceVisibility;ctx.drawImage(base,0,0);ctx.restore()}for(const {r,x,y,w,h} of guideRegions){ctx.strokeStyle=r===selected?'#617b14':'#30352d88';ctx.lineWidth=r===selected?2:1;ctx.strokeRect(x,y,w,h);ctx.fillStyle=r===selected?'#d8fa62':'#f5f5ec';ctx.fillRect(x,y,Math.min(w,80),22);ctx.fillStyle='#20211e';ctx.font='10px monospace';ctx.fillText(String(r.id).padStart(2,'0')+' '+(r.axis==='x'?'→':'↓'),x+5,y+14)}if(live){const handZoom=window.pixelTracking.zoom();if(Math.abs(handZoom-1)>.001){if(zoomCanvas.width!==W||zoomCanvas.height!==H){zoomCanvas.width=W;zoomCanvas.height=H}zoomContext.clearRect(0,0,W,H);zoomContext.drawImage(canvas,0,0);ctx.save();ctx.fillStyle='#080808';ctx.fillRect(0,0,W,H);ctx.translate(W/2,H/2);ctx.scale(handZoom,handZoom);ctx.drawImage(zoomCanvas,-W/2,-H/2);ctx.restore()}if(trackingGuides&&!recording){ctx.save();ctx.translate(W/2,H/2);ctx.scale(handZoom,handZoom);ctx.translate(-W/2,-H/2);window.pixelTracking.draw(ctx,W,H);ctx.restore()}}}
function sync(){const list=$('regions');list.replaceChildren();regions.forEach(r=>{let b=document.createElement('button');b.className='region'+(r===selected?' selected':'');b.textContent='REGION '+String(r.id).padStart(2,'0')+'  '+(r.axis==='x'?'→':'↓');b.onclick=()=>{if(recording)return;selected=r;sync();render()};list.append(b)});$('settings').hidden=!selected;if(selected){$('direction').value=selected.axis;for(const k of ['sample','slice','blend']){$(k).value=selected[k];$(k+'Value').value=selected[k]+(k==='slice'?' px':'%')}}}
for(const k of ['sample','slice','blend','direction'])$(k).oninput=()=>{if(!selected||recording)return;selected[k==='direction'?'axis':k]=k==='direction'?$(k).value:Number($(k).value);sync();render()};
$('guides').onchange=()=>render();$('scatter').onclick=scatter;$('clear').onclick=()=>{if(recording)return;regions=[];selected=null;sync();render()};$('add').onclick=()=>{if(recording)return;selected=makeRegion(.25,.25,.3,.3);regions.push(selected);sync();render()};$('remove').onclick=()=>{if(recording)return;regions=regions.filter(r=>r!==selected);selected=regions.at(-1)||null;sync();render()};
function point(e){const b=canvas.getBoundingClientRect();return{x:Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),y:Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))}}
canvas.onpointerdown=e=>{if(recording||$('effectMode').value!=='pixel')return;const p=point(e),hit=[...regions].reverse().find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);if(hit){selected=hit;drag={type:'move',start:p,x:hit.x,y:hit.y}}else{selected=makeRegion(p.x,p.y,.001,.001);regions.push(selected);drag={type:'draw',start:p}}canvas.setPointerCapture(e.pointerId);sync();render()};
canvas.onpointermove=e=>{if(!drag)return;const p=point(e);if(drag.type==='draw'){selected.x=Math.min(p.x,drag.start.x);selected.y=Math.min(p.y,drag.start.y);selected.w=Math.max(.001,Math.abs(p.x-drag.start.x));selected.h=Math.max(.001,Math.abs(p.y-drag.start.y))}else{selected.x=Math.max(0,Math.min(1-selected.w,drag.x+p.x-drag.start.x));selected.y=Math.max(0,Math.min(1-selected.h,drag.y+p.y-drag.start.y))}render()};
function endDrag(){if(drag?.type==='draw'&&(selected.w<.008||selected.h<.008)){regions=regions.filter(r=>r!==selected);selected=regions.at(-1)||null}drag=null;sync();render()}canvas.onpointerup=endDrag;canvas.onpointercancel=endDrag;
$('file').onchange=async e=>{const file=e.target.files[0];if(!file||recording)return;if(!/^(image|video)\//.test(file.type)){notify('Choose an image or video file.');return}stopLive();media?.pause?.();if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);isVideo=file.type.startsWith('video/');media=document.createElement(isVideo?'video':'img');media.onerror=()=>notify('This media format could not be opened. Try PNG, JPEG, or MP4.');const loaded=isVideo?'loadeddata':'load';media.addEventListener(loaded,()=>{resize(isVideo?media.videoWidth:media.naturalWidth,isVideo?media.videoHeight:media.naturalHeight);if(!isVideo)bc.drawImage(media,0,0,base.width,base.height);regions=[];selected=null;$('filename').textContent=file.name.toUpperCase();$('play').disabled=$('seek').disabled=!isVideo;$('record').disabled=!isVideo||typeof MediaRecorder==='undefined'||!canvas.captureStream;$('seek').max=isVideo&&Number.isFinite(media.duration)?media.duration:1;$('seek').value=0;$('play').textContent='▶ Play';$('time').textContent=isVideo?'0:00 / '+format(media.duration):'STILL IMAGE';sync();render()},{once:true});if(isVideo){media.playsInline=true;media.preload='auto';media.onended=()=>{$('play').textContent='▶ Play'};media.onseeked=()=>render()}media.src=url;e.target.value=''};
function format(t){if(!Number.isFinite(t))return'0:00';return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
$('play').onclick=async()=>{if(!isVideo||live||recording)return;if(media.paused){try{await media.play();$('play').textContent='Ⅱ Pause'}catch{notify('Video playback could not start.')}}else{media.pause();$('play').textContent='▶ Play'}};$('seek').oninput=()=>{if(isVideo&&!live&&!recording)media.currentTime=Number($('seek').value)};
function download(blob,name){const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),10000)}
$('export').onclick=()=>{render(false,false);canvas.toBlob(blob=>{if(blob)download(blob,'pixel-studio.png');else notify('Export failed. Please try again.');render()},'image/png')};
$('record').onclick=async()=>{if(recording){recorder.stop();return}if(!isVideo&&!musicSource)return;const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!mime){notify('WebM video export is unavailable in this browser. Export a frame instead.');return}const chunks=[],stream=canvas.captureStream(30);try{if(musicDestination){for(const track of musicDestination.stream.getAudioTracks())stream.addTrack(track.clone())}if(!live&&isVideo&&!musicSource){media.pause();media.currentTime=0;await new Promise(resolve=>{if(media.readyState>=2&&!media.seeking)resolve();else media.addEventListener('seeked',resolve,{once:true})});}recording=true;render(false);recorder=new MediaRecorder(stream,{mimeType:mime});recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>{recording=false;if(!live&&isVideo)media.pause();stream.getTracks().forEach(t=>t.stop());download(new Blob(chunks,{type:mime}),'pixel-studio.webm');$('record').textContent=musicSource?'Record music video (WebM)':live?'Record live (WebM)':'Export video (WebM)';$('play').textContent='▶ Play';render();notify(musicSource?'Music video exported with the track.':'Video exported without audio.')};recorder.start();if(isVideo)await media.play();if(musicSource){await audioContext.resume();await $('musicPlayer').play();}$('record').textContent='■ Stop export';notify(musicSource?'Recording picture and music. Click Stop export to save.':live?'Recording live. Click Stop export to save. Audio is used for reactions only.':'Recording from the start in real time. Video exports without audio.')}catch{recording=false;if(recorder?.state==='recording')recorder.stop();stream.getTracks().forEach(t=>t.stop());notify('Video export could not start.')}};
function loop(timestamp=0){animationTime=timestamp/1000;window.pixelTracking.update(media,timestamp,live);if(live||analyser)updateInputs(timestamp);if(analyser||recording||(isVideo&&media&&!media.paused))render();if(isVideo&&media){if(live){$('time').textContent='● LIVE';}else{$('seek').value=media.currentTime;$('time').textContent=format(media.currentTime)+' / '+format(media.duration)}if(!live&&!musicSource&&recording&&media.ended&&recorder.state==='recording')recorder.stop()}requestAnimationFrame(loop)}demo();loop();

function reactiveRegion(r){
  if(!live&&!analyser)return r;
  const motion=$('motionReact').checked?motionLevel:0;
  const sound=$('soundReact').checked?soundLevel:0;
  const strength=Number($('reactionStrength').value)/100;
  const phase=r.id*1.71;
  const audioOn=$('soundReact').checked&&!!analyser;
  const band=audioOn?frequencyBands[(r.id-1)%frequencyBands.length]:0;
  const low=audioOn?bass:0,mid=audioOn?mids:0,high=audioOn?highs:0;
  const hit=audioOn?beat:0;
  const energy=Math.min(1,motion*2.5+band*1.6+sound*.35)*strength;
  if(!energy)return r;
  const wave=Math.sin(visualPhase+animationTime*(.6+motion*2)+phase);
  const drift=Math.cos(visualPhase*.7+phase);
  const pulse=Math.min(1,band*.8+low*.6+hit*.4);
  const w=Math.min(.95,Math.max(.015,r.w*(1+strength*(pulse*4+motion*(wave+1)))));
  const h=Math.min(.95,Math.max(.015,r.h*(1+strength*(band*2+high*1.5+motion*(1-wave)))));
  return {...r,w,h,x:Math.max(0,Math.min(1-w,r.x+(r.w-w)/2+wave*(mid+motion)*strength*.35)),
    y:Math.max(0,Math.min(1-h,r.y+(r.h-h)/2+drift*(band+motion)*strength*.28)),
    sample:Math.max(0,Math.min(100,r.sample+wave*energy*80+Math.sin(animationTime*24+phase)*high*strength*30)),
    blend:r.blend};
}
function updateInputs(timestamp){
  if(live&&timestamp-lastMotionTime>=50&&media?.readyState>=2){
    motionContext.drawImage(media,0,0,64,48);
    const pixels=motionContext.getImageData(0,0,64,48).data;
    let change=0,weightedX=0,weightedY=0;
    if(previousPixels){for(let i=0;i<pixels.length;i+=4){const delta=(Math.abs(pixels[i]-previousPixels[i])+Math.abs(pixels[i+1]-previousPixels[i+1])+Math.abs(pixels[i+2]-previousPixels[i+2]))/3;const weight=Math.max(0,delta-5);change+=weight;weightedX+=weight*((i/4)%64)/63;weightedY+=weight*Math.floor(i/4/64)/47}}
    const target=Math.min(1,change/(64*48*255)*(4+Number($('motionSensitivity').value)*.9));
    motionLevel=motionLevel*.45+target*.55;
    const moving=change>64*48*1.5;
    const bodyX=moving?weightedX/change:.5,bodyY=moving?weightedY/change:.5;
    bodyMotion.x+=(bodyX-bodyMotion.x)*.2;bodyMotion.y+=(bodyY-bodyMotion.y)*.2;bodyMotion.energy=motionLevel;
    previousPixels=pixels;lastMotionTime=timestamp;
  }
  let sound=0;
  if(analyser){analyser.getByteTimeDomainData(audioSamples);for(const value of audioSamples)sound+=((value-128)/128)**2;sound=Math.min(1,Math.max(0,Math.sqrt(sound/audioSamples.length)-.008)*(1+Number($('soundSensitivity').value)*.22))}
  soundLevel=soundLevel*.55+sound*.45;
  const dt=lastAudioTime?Math.min(.1,(timestamp-lastAudioTime)/1000):1/60;lastAudioTime=timestamp;
  if(analyser){
    analyser.getByteFrequencyData(frequencyData);
    const gain=.65+Number($('soundSensitivity').value)/45;const responsiveness=Number($('musicSensitivity').value)/100;let flux=0;
    for(let band=0;band<frequencyBands.length;band++){
      const lo=45*Math.pow(16000/45,band/frequencyBands.length);
      const hi=45*Math.pow(16000/45,(band+1)/frequencyBands.length);
      const start=Math.max(1,Math.floor(lo*analyser.fftSize/audioContext.sampleRate));
      const end=Math.min(frequencyData.length,Math.max(start+1,Math.ceil(hi*analyser.fftSize/audioContext.sampleRate)));
      let total=0;for(let bin=start;bin<end;bin++)total+=frequencyData[bin]/255;
      const raw=Math.max(0,total/Math.max(1,end-start)-.09);
      const rise=Math.max(0,raw-previousBandEnergy[band]);previousBandEnergy[band]=raw;
      bandHits[band]=Math.max(bandHits[band]*Math.exp(-(14+responsiveness*12)*dt),Math.min(1,rise*(4+responsiveness*12)));
      bandPeaks[band]=Math.max(.2,raw,bandPeaks[band]*Math.exp(-.5*dt));
      const absolute=Math.min(1,raw*gain);
      const adaptive=Math.min(1,raw/bandPeaks[band]);
      const target=absolute*(1-responsiveness*.65)+adaptive*responsiveness*.65;
      flux+=rise*(band<4?1.3:1);
      const rate=target>frequencyBands[band]?80+responsiveness*80:14+responsiveness*16;
      frequencyBands[band]+=(target-frequencyBands[band])*(1-Math.exp(-rate*dt));
    }
    const average=(start,end)=>frequencyBands.slice(start,end).reduce((a,b)=>a+b,0)/(end-start);
    let rawBass=0;const bassEnd=Math.min(frequencyData.length,Math.ceil(220*analyser.fftSize/audioContext.sampleRate));for(let i=2;i<bassEnd;i++)rawBass+=frequencyData[i]/255;rawBass/=Math.max(1,bassEnd-2);
    const onset=Math.max(0,rawBass-previousBassEnergy);previousBassEnergy=rawBass;
    if(((onset>.075-responsiveness*.04&&rawBass>.15)||(flux/12>.065-responsiveness*.035))&&timestamp-lastCutTime>140){beat=1;if($('beatCuts').checked)scene++;lastCutTime=timestamp}
    const nextBass=average(0,4);beat=Math.max(beat*Math.exp(-(12+responsiveness*8)*dt),Math.min(1,Math.max(0,nextBass-bass)*7));
    bass=nextBass;mids=average(4,8);highs=average(8,12);
    visualPhase+=dt*(.6+bass*4+mids*3);
  }
  for(const [id,value] of [['bassMeter',bass],['midMeter',mids],['highMeter',highs]])$(id).value=value;
  $('motionMeter').value=motionLevel;$('soundMeter').value=soundLevel;
}
function stopMicrophone(){
  micRequest++;musicSource?.disconnect();musicSource=null;musicDestination=null;$('musicPlayer').pause();$('musicPlayer').removeAttribute('src');$('musicPlayer').hidden=true;if(musicURL)URL.revokeObjectURL(musicURL);musicURL=null;$('musicName').textContent='Use a music file for the closest synchronization, or enable the microphone.';previousBassEnergy=0;beat=0;micStream?.getTracks().forEach(track=>track.stop());micStream=null;
  micSource?.disconnect();micSource=null;audioContext?.close().catch(()=>{});audioContext=null;analyser=null;audioSamples=null;frequencyData=null;frequencyBands.fill(0);previousBandEnergy.fill(0);bandHits.fill(0);bandPeaks.fill(.2);bass=mids=highs=beat=0;soundLevel=0;for(const id of ['bassMeter','midMeter','highMeter'])$(id).value=0;
  $('microphone').textContent='Enable microphone';$('soundMeter').value=0;
}
function stopLive(){
  cameraRequest++;window.pixelTracking.reset();stopMicrophone();cameraStream?.getTracks().forEach(track=>track.stop());cameraStream=null;
  if(live){media?.pause();if(media)media.srcObject=null;isVideo=false}
  live=false;previousPixels=null;motionLevel=0;bodyMotion={x:.5,y:.5,energy:0};$('motionMeter').value=0;
  $('camera').textContent='Start webcam';$('microphone').disabled=true;
  $('liveStatus').textContent='Camera and microphone are off.';
}
$('camera').onclick=async()=>{
  if(recording){notify('Stop the recording before changing sources.');return}
  if(live){render(false);stopLive();$('play').disabled=$('seek').disabled=$('record').disabled=true;$('time').textContent='STILL IMAGE';$('filename').textContent='CAMERA / FROZEN FRAME';render();return}
  if(!navigator.mediaDevices?.getUserMedia){notify('Camera access requires localhost or HTTPS and a browser with webcam support.');return}
  const request=++cameraRequest;$('camera').disabled=true;$('liveStatus').textContent='Waiting for camera permission…';
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:'user'},audio:false});
    if(request!==cameraRequest){stream.getTracks().forEach(t=>t.stop());return}
    const video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;await video.play();
    if(request!==cameraRequest){stream.getTracks().forEach(t=>t.stop());return}
    media?.pause?.();if(url){URL.revokeObjectURL(url);url=null}
    media=video;cameraStream=stream;isVideo=true;live=true;previousPixels=null;motionLevel=soundLevel=0;
    resize(video.videoWidth,video.videoHeight);if(!regions.length)scatter();
    $('filename').textContent='WEBCAM / LIVE';$('camera').textContent='Stop webcam';$('microphone').disabled=false;
    $('play').disabled=$('seek').disabled=true;$('record').disabled=typeof MediaRecorder==='undefined'||!canvas.captureStream;
    $('record').textContent='Record live (WebM)';$('guides').checked=false;
    $('liveStatus').textContent='Camera live. Enable the microphone to visualize music, or move to drive the stretches.';
    stream.getVideoTracks()[0].onended=()=>{if(live){if(recording&&recorder?.state==='recording')recorder.stop();stopLive();$('record').disabled=true;$('time').textContent='STILL IMAGE';notify('Camera disconnected.')}};
    render();
  }catch(error){stream?.getTracks().forEach(t=>t.stop());$('liveStatus').textContent=error.name==='NotAllowedError'?'Camera permission denied. Allow access in your browser and try again.':'Camera unavailable. Check that it is connected and not in use.'}
  finally{$('camera').disabled=false}
};
$('microphone').onclick=async()=>{
  if(micStream){stopMicrophone();$('liveStatus').textContent='Microphone off. Camera remains live.';return}
  if(!live)return;if(musicSource)stopMicrophone();const request=++micRequest;$('microphone').disabled=true;
  let stream,context;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
    if(request!==micRequest||!live){stream.getTracks().forEach(t=>t.stop());return}
    const Audio=window.AudioContext||window.webkitAudioContext;context=new Audio();await context.resume();
    if(request!==micRequest||!live){stream.getTracks().forEach(t=>t.stop());await context.close();return}
    audioContext=context;micStream=stream;analyser=context.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.08;frequencyData=new Uint8Array(analyser.frequencyBinCount);lastAudioTime=0;
    audioSamples=new Uint8Array(analyser.fftSize);micSource=context.createMediaStreamSource(stream);micSource.connect(analyser);
    $('microphone').textContent='Disable microphone';$('liveStatus').textContent='Visualizer live. Bass pulses, mids move the bands, and highs flicker the slices.';
    stream.getAudioTracks()[0].onended=()=>{stopMicrophone();$('liveStatus').textContent='Microphone disconnected. Motion reactions remain active.'};
  }catch(error){stream?.getTracks().forEach(t=>t.stop());context?.close().catch(()=>{});$('liveStatus').textContent=error.name==='NotAllowedError'?'Microphone permission denied. Motion reactions still work.':'Microphone unavailable. Motion reactions still work.'}
  finally{$('microphone').disabled=!live}
};
window.addEventListener('pagehide',()=>{if(recorder?.state==='recording')recorder.stop();stopLive()});

function colorStyle(r){
  const palette=$('palette').value,amount=Number($('colorAmount').value)/100;
  if(palette==='original'||!amount)return null;
  const animated=$('colorCycle').checked&&$('soundReact').checked&&!!analyser;
  const phase=animated?(isMusicMode()?scene*47+bass*90+mids*60+frequencyBands[(r.id-1)%12]*100+bandHits[(r.id-1)%12]*75:visualPhase*32+frequencyBands[(r.id-1)%12]*65):0;
  const hues={neon:[320,185,78],heat:[18,335,275],ice:[220,180,270]};
  const colors=hues[palette]||[r.id*47,r.id*47+75,r.id*47+150];
  return {amount,hues:colors.map(hue=>((hue+phase+r.id*13+(live?window.pixelTracking.hue():0))%360+360)%360),pulse:animated?Math.min(1,bass*.5+highs*.5+beat*.4):0};
}
function paintColor(r,x,y,w,h,color){
  if(!color)return;
  ctx.save();
  const gradient=ctx.createLinearGradient(x,y,r.axis==='x'?x+w:x,r.axis==='y'?y+h:y);
  color.hues.forEach((hue,i)=>gradient.addColorStop(i/2,`hsl(${hue} 100% ${55+color.pulse*10}%)`));
  ctx.fillStyle=gradient;
  // Color replaces part of the band so even a dark camera frame gains color.
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=color.amount*(.25+color.pulse*.15)*r.blend/100;ctx.fillRect(x,y,w,h);
  ctx.globalCompositeOperation='screen';ctx.globalAlpha=color.amount*(.65+color.pulse*.2)*r.blend/100;ctx.fillRect(x,y,w,h);
  ctx.restore();
}
for(const id of ['palette','colorAmount','colorCycle'])$(id).oninput=()=>{$('colorAmountValue').value=$('colorAmount').value+'%';render()};

function isMusicMode(){return $('visualStyle').value==='music'&&$('soundReact').checked&&!!analyser}
function musicRegion(r,index,count){
  const strength=Number($('reactionStrength').value)/100;
  const band=frequencyBands[index%12];
  const hit=bandHits[index%12]*Number($('musicSensitivity').value)/100;
  const drive=Math.min(1,(band*.65+bass*.15+beat*.35+hit*.65)*strength);
  const columns=scene%3===0?3:scene%3===1?4:2,rows=Math.ceil(count/columns);
  const col=index%columns,row=Math.floor(index/columns);
  const horizontal=(index+scene)%2===0;
  const w=Math.min(.98,(1/columns)*(.4+drive*1.15));
  const h=Math.min(.98,(1/rows)*(.25+(band*.6+highs*.2+beat*.25+hit*.6)*strength*1.2));
  const cx=(col+.5)/columns,cy=(row+.5)/rows;
  return {...r,axis:horizontal?'x':'y',w,h,x:Math.max(0,Math.min(1-w,cx-w/2+(index%2?1:-1)*hit*strength*.08)),y:Math.max(0,Math.min(1-h,cy-h/2+(index%3-1)*bandHits[(index+5)%12]*strength*.06)),
    sample:Math.max(0,Math.min(100,((index*23+scene*31)%70)+band*20+highs*15+(index%2?1:-1)*hit*55)),
    blend:r.blend*Math.min(1,(band*.95+bass*.2+beat*.3+hit*.6)*strength)};
}
$('visualStyle').onchange=()=>render();
$('musicFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;if(recording){notify('Stop recording before changing the track.');e.target.value='';return}
  stopMicrophone();const request=micRequest;const player=document.createElement('audio');player.id='musicPlayer';player.controls=true;player.hidden=true;$('musicPlayer').replaceWith(player);player.addEventListener('play',()=>audioContext?.resume().catch(()=>{}));
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;const context=new Audio();audioContext=context;await context.resume();
    if(request!==micRequest){context.close().catch(()=>{});return}
    musicURL=URL.createObjectURL(file);player.src=musicURL;player.hidden=false;
    analyser=context.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.08;
    frequencyData=new Uint8Array(analyser.frequencyBinCount);audioSamples=new Uint8Array(analyser.fftSize);
    musicSource=context.createMediaElementSource(player);musicSource.connect(analyser);analyser.connect(context.destination);
    musicDestination=context.createMediaStreamDestination();analyser.connect(musicDestination);
    lastAudioTime=0;scene=0;lastCutTime=-1000;previousBassEnergy=0;
    $('musicName').textContent=file.name;$('visualStyle').value='music';$('soundReact').checked=true;$('guides').checked=false;
    if(!regions.length)scatter();$('record').disabled=typeof MediaRecorder==='undefined'||!canvas.captureStream;
    $('record').textContent='Record music video (WebM)';
    player.onerror=()=>notify('This audio format could not be played. Try MP3 or WAV.');
    await player.play();$('liveStatus').textContent='Direct track input. Frequency panels, bass zoom, and drum-hit cuts follow the song.';
  }catch{if(request===micRequest)stopMicrophone();notify('Music could not start. Try MP3 or WAV and allow audio playback.')}
  e.target.value='';
};
$('musicPlayer').addEventListener('play',()=>audioContext?.resume().catch(()=>{}));

$('sourceVisibility').oninput=()=>{$('sourceVisibilityValue').value=$('sourceVisibility').value+'%';render()};

$('musicSensitivity').oninput=()=>{$('musicSensitivityValue').value=$('musicSensitivity').value+'%';render()};

function drawVisualMode(mode,W,H){
  const audio=$('soundReact').checked&&!!analyser;
  const zero=new Float32Array(12);
  const anchor=live?window.pixelTracking.apply({x:.4,y:.4,w:.2,h:.2,sample:50,blend:100},0):{x:.4,y:.4,w:.2,h:.2};
  window.liveVisuals.draw(mode,ctx,W,H,{
    source:base,bands:audio?frequencyBands:zero,hits:audio?bandHits:zero,wave:audio?audioSamples:null,
    bass:audio?bass:0,mids:audio?mids:0,highs:audio?highs:0,beat:audio?beat:0,level:audio?soundLevel:0,
    phase:audio?visualPhase:0,motion:live&&$('motionReact').checked?motionLevel:0,
    strength:Number($('reactionStrength').value)/100,color:Number($('colorAmount').value)/100,
    palette:$('palette').value,cycle:$('colorCycle').checked,scene:audio?scene:0,
    hue:live?window.pixelTracking.hue():0,gestures:live?window.pixelTracking.gestures():{x:.5,y:.5,pinch:0,spread:0,twist:0,tilt:0,strength:0},
    body:live&&$('motionReact').checked?{...bodyMotion,x:$('mirror').checked?1-bodyMotion.x:bodyMotion.x}:{x:.5,y:.5,energy:0},
    prismAudio:Number($('prismAudio').value)/100,prismMotion:Number($('prismMotion').value)/100,prismFacets:Number($('prismFacets').value),focus:{x:Math.max(.2,Math.min(.8,anchor.x+anchor.w/2)),y:Math.max(.2,Math.min(.8,anchor.y+anchor.h/2))}
  });
}
function selectEffect(mode){
  $('effectMode').value=mode;const pixel=mode==='pixel';
  for(const id of ['pixelControls','pixelComposition','pixelStyle'])$(id).hidden=!pixel;$('prismControls').hidden=mode!=='prism';
  $('modeDescription').textContent=window.liveVisuals.descriptions[mode];
  $('modeHint').textContent=pixel?'Drag to draw a stretch region. Select a region to move it.':'Load a track or enable the microphone. Switch visual modes while the music plays.';
  for(const button of document.querySelectorAll('[data-mode]')){const active=button.dataset.mode===mode;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))}
  canvas.style.cursor=pixel?'crosshair':'default';drag=null;render();
}
$('effectMode').onchange=()=>selectEffect($('effectMode').value);
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>selectEffect(button.dataset.mode);

for(const id of ['prismAudio','prismMotion','prismFacets'])$(id).oninput=()=>{ $(id+'Value').value=$(id).value+(id==='prismFacets'?'':'%');render()};

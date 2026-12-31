'use strict';
(()=>{
  const TAU=Math.PI*2,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  // Fixed seeds keep the particle composition stable across renders and exports.
  const particles=Array.from({length:160},(_,i)=>({angle:i*2.39996323,radius:.08+((i*73)%151)/200,band:i%12}));
  const descriptions={
    pixel:'Draw regions to stretch the source. Music reshapes the panels; hand gestures steer them.',
    ribbons:'Layered waveform ribbons bend with the sound. Bass lifts them; treble adds fine detail.',
    orbit:'A circular frequency spectrum. Each spoke follows its own band; drum hits push the ring outward.',
    particles:'A field of colored particles. Frequency bands push them outward and drum hits create bursts.',
    prism:'Play the prism with your body. Hands steer and twist the reflections; music drives the pulses, refraction, and illuminated edges.'
  };
  function color(s,index,alpha=1){
    if(s.palette==='original'||s.color===0)return `rgba(245,248,255,${alpha})`;
    const palettes={neon:[320,185,78],heat:[18,335,275],ice:[220,180,270]};
    const hues=palettes[s.palette];
    const hue=(hues?hues[index%3]+Math.floor(index/3)*7:index*29)+(s.cycle?s.scene*17+s.bass*50+s.hue:0);
    return `hsla(${hue%360},${40+s.color*60}%,${65+s.highs*10}%,${alpha})`;
  }
  function wave(s,t){if(!s.wave?.length)return 0;return (s.wave[Math.min(s.wave.length-1,Math.floor(t*(s.wave.length-1)))]-128)/128}
  function band(s,t){const p=clamp(t)*11,i=Math.floor(p),f=p-i;return s.bands[i]*(1-f)+s.bands[Math.min(11,i+1)]*f}
  function ribbons(ctx,W,H,s){
    const size=Math.min(W,H),energy=s.level+s.motion*.25;
    ctx.lineJoin='round';ctx.lineCap='round';
    for(let layer=0;layer<7;layer++){
      const level=s.bands[(layer*2)%12],baseline=H*(.2+layer*.1)+(s.focus.y-.5)*H*.15;
      const points=[];
      for(let i=0;i<=160;i++){
        const t=i/160,raw=wave(s,(t+layer/12)%1);
        const bend=Math.sin(t*TAU*(1+layer*.2)+layer)*(level+s.bass*.6+s.motion*.2);
        points.push([t*W,baseline+(raw*1.5+bend*.35)*size*s.strength*.22]);
      }
      ctx.beginPath();points.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));
      for(let i=points.length-1;i>=0;i--){const [x,y]=points[i];ctx.lineTo(x,y+(3+level*18+s.beat*5)*s.strength)}
      ctx.closePath();ctx.fillStyle=color(s,layer,.25+clamp(level+energy)*.45);ctx.fill();
      ctx.beginPath();points.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));
      ctx.strokeStyle=color(s,layer,.55+level*.4);ctx.lineWidth=Math.max(1,size/450)*(1+level*3*s.strength);ctx.stroke();
    }
  }
  function orbit(ctx,W,H,s){
    const size=Math.min(W,H),cx=W*s.focus.x,cy=H*s.focus.y;
    const radius=size*(.19+(s.bass*.045+s.beat*.025)*s.strength);
    ctx.lineCap='round';
    for(let i=0;i<120;i++){
      const t=i/120,a=t*TAU-Math.PI/2,energy=band(s,Math.abs(t*2-1));
      const length=size*(.006+energy*s.strength*.19+s.hits[i%12]*s.strength*.035);
      ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*radius,cy+Math.sin(a)*radius);
      ctx.lineTo(cx+Math.cos(a)*(radius+length),cy+Math.sin(a)*(radius+length));
      ctx.strokeStyle=color(s,i,.35+energy*.65);ctx.lineWidth=Math.max(1.5,size/250);ctx.stroke();
    }
    ctx.beginPath();
    for(let i=0;i<=256;i++){
      const a=i/256*TAU,offset=wave(s,i/256)*size*.075*s.strength,r=radius*.9+offset;
      ctx[i?'lineTo':'moveTo'](cx+Math.cos(a)*r,cy+Math.sin(a)*r);
    }
    ctx.closePath();ctx.strokeStyle=color(s,1,.85);ctx.lineWidth=Math.max(1.5,size/350);ctx.stroke();
  }
  function particleField(ctx,W,H,s){
    const size=Math.min(W,H),cx=W*s.focus.x,cy=H*s.focus.y;
    ctx.globalCompositeOperation='screen';
    const positions=[];
    for(let i=0;i<particles.length;i++){
      const p=particles[i],energy=s.bands[p.band],hit=s.hits[p.band];
      const angle=p.angle+(s.phase*.12+s.motion*.3)*s.strength;
      const radius=p.radius*size*(.65+energy*s.strength*.7+s.beat*s.strength*.2);
      const x=cx+Math.cos(angle)*radius,y=cy+Math.sin(angle)*radius;
      const r=Math.max(.8,size/400)*(1+energy*2.5*s.strength+hit*s.strength);
      ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color(s,i,.22+energy*.7);ctx.fill();
      if(i%4===0){const previous=positions.at(-1);if(previous&&Math.hypot(x-previous.x,y-previous.y)<size*.18){ctx.beginPath();ctx.moveTo(previous.x,previous.y);ctx.lineTo(x,y);ctx.strokeStyle=color(s,i,.1+energy*.25);ctx.lineWidth=1;ctx.stroke()}}
      positions.push({x,y});
    }
  }
  let facetCount=8,lastFacetBase=8;
  function prism(ctx,W,H,s){
    const size=Math.hypot(W,H),short=Math.min(W,H);
    const g=s.gestures||{x:.5,y:.5,pinch:0,spread:0,twist:0,tilt:0,strength:0};
    const body=s.body||{x:.5,y:.5,energy:0};
    const movement=s.prismMotion??.45,audio=(s.prismAudio??.85)*s.strength;
    const hand=movement*g.strength;
    const cx=W*clamp(.5+(g.x-.5)*hand*.65+(body.x-.5)*movement*.35,.22,.78);
    const cy=H*clamp(.5+(g.y-.5)*hand*.65+(body.y-.5)*movement*.25,.22,.78);
    const baseFacets=clamp(Math.round((s.prismFacets||8)/2)*2,4,12);
    if(baseFacets!==lastFacetBase){facetCount=baseFacets;lastFacetBase=baseFacets}
    const targetFacets=clamp(baseFacets+(g.proximity||0)*20*Math.sqrt(hand),4,24);
    // Hysteresis keeps facets from flickering at a distance threshold.
    if(Math.abs(targetFacets-facetCount)>1.3)facetCount=clamp(Math.round(targetFacets/2)*2,4,24);
    const sectors=facetCount;
    const twist=g.twist*hand*1.8+g.tilt*hand*.25;
    const bodyBend=body.energy*movement;
    const globalPulse=(s.bass*.22+s.beat*.16)*audio;
    for(let i=0;i<sectors;i++){
      const a=i/sectors*TAU,energy=s.bands[Math.floor(i/sectors*12)],hit=s.hits[Math.floor(i/sectors*12)];
      ctx.save();ctx.translate(cx,cy);ctx.rotate(a+twist);
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,size,0,TAU/sectors);ctx.closePath();ctx.clip();
      // Gestures set the geometry; the track adds immediate, separate refraction.
      ctx.rotate((s.mids*.2+(i%2?1:-1)*hit*.14)*audio+Math.sin(a)*bodyBend*.2);
      if(i%2)ctx.scale(-1,1);
      const zoom=1+globalPulse+energy*audio*.14+g.pinch*hand*.22+g.spread*hand*.16;
      ctx.scale(zoom,zoom);
      const offsetX=((g.x-.5)*hand*.16+(i%2?1:-1)*hit*audio*.035)*W;
      const offsetY=(Math.sin(a)*bodyBend*.08+(g.y-.5)*hand*.1)*H;
      ctx.globalAlpha=.8;ctx.drawImage(s.source,-W/2+offsetX,-H/2+offsetY,W,H);
      ctx.globalCompositeOperation='screen';ctx.globalAlpha=(.04+energy*.2+hit*.18)*s.color*audio;
      ctx.fillStyle=color(s,i);ctx.fillRect(-size,-size,size*2,size*2);ctx.restore();
      // Frequency-driven seams show the rhythm even when the camera is still.
      const light=clamp((energy*.5+hit*.8+s.highs*.4)*audio);
      if(light>.008){
        ctx.save();ctx.translate(cx,cy);ctx.rotate(a+twist);
        const inner=short*(.08+s.bass*audio*.025),outer=short*(.24+energy*audio*.19+hit*audio*.06);
        ctx.beginPath();ctx.moveTo(inner,0);ctx.lineTo(outer,0);
        ctx.strokeStyle=color(s,i,light);ctx.lineWidth=Math.max(1,short/450)*(1+hit*audio*3);ctx.stroke();ctx.restore();
      }
    }
  }

  window.liveVisuals={descriptions,draw(mode,ctx,W,H,state){
    if(!['ribbons','orbit','particles','prism'].includes(mode))return;
    ctx.save();ctx.imageSmoothingEnabled=true;
    try{({ribbons,orbit,particles:particleField,prism}[mode])(ctx,W,H,state)}finally{ctx.restore()}
  }};
})();

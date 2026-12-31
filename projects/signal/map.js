const circle = Math.PI * 2
const amber = '#ffaf65', mint = '#74ffe2'

export function fit(canvas, max=2200){
  const {clientWidth:w,clientHeight:h}=canvas
  const density=Math.min(window.devicePixelRatio||1,2,max/Math.max(w,h))
  canvas.width=Math.round(w*density)
  canvas.height=Math.round(h*density)
}

function dot(c,x,y,r,color){
  c.fillStyle=color
  c.beginPath()
  c.arc(x,y,r,0,circle)
  c.fill()
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(.23,color+'65')
  g.addColorStop(1,color+'00')
  dot(c,x,y,r,g)
}

function sphere(c,r,color,tilt,opacity){
  if(r<1)return
  c.save()
  c.globalAlpha=opacity
  const g=c.createRadialGradient(0,0,0,0,0,r)
  for(const [stop,a] of [[0,'21'],[.55,'0c'],[.87,'16'],[.98,'36'],[1,'85']])g.addColorStop(stop,color+a)
  dot(c,0,0,r,g)
  c.strokeStyle=color
  c.lineWidth=1.25
  c.stroke()
  c.lineWidth=1
  c.strokeStyle=color+'65'
  c.setLineDash([2,5])
  for(const angle of [-.75,0,.75]){
    const radius=r*Math.cos(angle)
    c.beginPath()
    c.ellipse(0,r*Math.sin(angle)*Math.cos(tilt),radius,radius*Math.abs(Math.sin(tilt)),0,0,circle)
    c.stroke()
  }
  c.restore()
}

export function starMap(canvas,stars,choose){
  const screen=canvas.getContext('2d')
  let yaw=.48, pitch=.39, turn=0, drag, hovered
  let visible=[]
  const project=(star,scale)=>{
    const {x,y,z}=star
    const front=x*Math.sin(yaw)+y*Math.cos(yaw)
    star.u=(x*Math.cos(yaw)-y*Math.sin(yaw))*scale
    star.v=(front*Math.sin(pitch)-z*Math.cos(pitch))*scale
    star.depth=(front*Math.cos(pitch)+z*Math.sin(pitch))*scale
  }
  function focus(star){
    // Shortest turn toward a side view of the selected ray.
    const angle=-Math.atan2(star.y,star.x)-yaw
    turn=Math.atan2(Math.sin(angle),Math.cos(angle))
    pitch=.38
    hovered=null
  }
  function draw(state,dt){
    const {motion}=state
    if(!canvas.width || !canvas.height)return
    const w=canvas.clientWidth,h=canvas.clientHeight-32
    if(!drag && !hovered){
      if(Math.abs(turn)>.001){
        const step=motion?turn*(1-Math.exp(-dt/235)):turn
        yaw+=step;turn-=step
      }else if(motion)yaw+=dt*.000043
    }
    screen.setTransform(canvas.width/w,0,0,canvas.height/(h+32),0,0)
    screen.clearRect(0,0,w,h+32)
    visible=paint(screen,w,h,state,stars,hovered)
  }

  function print(c,state){
    c.save()
    c.translate(75,164)
    c.scale(2,2)
    // A fresh, square projection keeps mobile exports sharp without touching hit targets.
    const points=stars.map(s=>({...s}))
    paint(c,525,525,{...state,target:points[state.target.index],mix:Number(state.reply)},points,null)
    c.restore()
  }

  function paint(c,w,h,{age,reply,mix,target},points,hover){
    const radius=Math.min(w*.38,h*.425)
    const scale=radius/Math.max(5.3,age,target.d*.97)
    const r=age*scale
    c.save()
    c.beginPath();c.rect(0,0,w,h);c.clip()
    c.translate(w/2,h/2)
    // Fixed point field behind the measured stars.
    for(let i=1;i<=650;i++){
      const x=(i*.61803399%1-.5)*w, y=(i*i*.372812%1-.5)*h
      c.fillStyle=i%3?'#bad7ff58':'#dadfff80'
      c.fillRect(x,y,i%4?1:1.4,1)
    }
    sphere(c,r,amber,pitch,1-mix*.6)
    sphere(c,r*(1-mix*.5),mint,pitch,mix)
    const projected=[]
    for(const s of points){
      if(s.d*scale>radius*2.8)break
      project(s,scale)
      if(Math.abs(s.u)>w/2+1 || Math.abs(s.v)>h/2+1)continue
      projected.push(s)
      const inside=s.d<=age, canReply=s.d<=age*.5 && reply
      const color=canReply?mint:inside?amber:'#a3caff'
      const size=Math.max(.66,2.3-s.mag*.14)*(inside?1.25:.88)
      const distanceFromWave=(reply?age/2:age)-s.d
      const flash=Math.max(0,1-Math.abs(distanceFromWave)/Math.max(.3,age*.028))
      c.globalAlpha=inside?(reply&&!canReply?.46:1):.44
      if(inside && (flash>0 || s.mag<3))glow(c,s.u,s.v,6+flash*10,color)
      dot(c,s.u,s.v,size+flash*1.3,color)
      if(inside&&size>1.4)dot(c,s.u,s.v,size*.52,'#fffef1')
    }
    c.globalAlpha=1
    const {u,v,d}=target
    c.lineWidth=1
    c.setLineDash([3,4])
    c.strokeStyle='#ffefc9a0'
    c.beginPath();c.moveTo(0,0);c.lineTo(u,v);c.stroke()
    c.setLineDash([])
    // Follow the outbound photon and the hypothetical instant return along one ray.
    const fraction=age/d
    if(fraction<=1 || (reply&&fraction<=2)){
      const progress=fraction<=1?fraction:2-fraction
      const color=fraction<=1?amber:mint
      const x=u*progress,y=v*progress
      glow(c,x,y,16,color)
      dot(c,x,y,3,'white')
    }
    glow(c,0,0,32,amber)
    dot(c,0,0,5,'#fff9e6')
    const ring=d>age?'#dbebff':reply&&2*d<=age?mint:amber
    c.strokeStyle=ring
    c.beginPath();c.arc(u,v,8,0,circle);c.stroke()
    const boxes=[]
    function label(name,x,y,color,forced=false){
      c.font=(w<470?'11':'13')+'px Arial'
      const length=c.measureText(name).width
      const a=Math.min(w/2-length-7,Math.max(-w/2+5,x+(x>0?-length-13:13)))
      const b=y-13
      for(const offset of [0,33,-19,53]){
        const baseline=b+offset
        if(baseline<12-h/2||baseline>h/2-5)continue
        if(boxes.some(([left,top,right])=>a<right+6 && a+length>left-6 && Math.abs(baseline-top)<18))continue
        if(!forced && offset)continue
        boxes.push([a,baseline,a+length])
        c.lineWidth=4;c.strokeStyle='#060e20e0'
        c.strokeText(name,a,baseline)
        c.fillStyle=color;c.fillText(name,a,baseline)
        break
      }
    }
    if(hover && hover!==target)label(hover.name,hover.u,hover.v,'white',true)
    label(target.name,u,v,ring,true)
    label('Earth',0,0,'#fff7dc',true)
    for(const s of projected){
      if(boxes.length>=(w<480?5:9))break
      if(s!==target && s!==hover && (s.mag<2 || s.name==='Proxima Centauri') && Math.hypot(s.u,s.v)>48)
        label(s.name,s.u,s.v,'#c7d3e5')
    }
    c.restore()
    return projected
  }

  function nearest(e){
    const rect=canvas.getBoundingClientRect()
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2+16
    let best=e.pointerType==='touch'?20:10,result
    for(const s of visible){
      const d=Math.hypot(x-s.u,y-s.v)
      if(d<best){best=d;result=s}
    }
    return result
  }
  function rotate(dx,dy){
    yaw+=dx*.008
    pitch=Math.max(-1.5,Math.min(1.5,pitch+dy*.008))
    turn=0
    hovered=null
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,moved:0}
  }
  canvas.onpointermove=e=>{
    if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      drag={x:e.clientX,y:e.clientY,moved:drag.moved+Math.hypot(dx,dy)}
      rotate(dx,dy)
    }else{
      hovered=nearest(e)
      canvas.style.cursor=hovered?'pointer':'grab'
    }
  }
  canvas.onpointerup=e=>{
    if(drag && drag.moved<6){
      const star=nearest(e)
      if(star) choose(star)
    }
    drag=null
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onpointerleave=()=>{hovered=null}
  canvas.onkeydown=e=>{
    const step={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key]
    if(step){e.preventDefault();rotate(...step)}
  }
  return {draw,focus,print}
}

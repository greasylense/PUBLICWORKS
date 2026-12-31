// The observatory is a print made at viewport resolution, also used for the cover.
const tau = Math.PI * 2
function seed(){
  let n=71
  return ()=> (n=n*16807%2147483647)/2147483647
}

function path(c,points,ink,width){
  c.beginPath()
  points.forEach(([x,y])=>c.lineTo(x,y))
  if(width){
    c.lineWidth=width
    c.strokeStyle=ink
    c.stroke()
  }else{
    c.fillStyle=ink
    c.fill()
  }
}

function dish(c,x,y,size,transmit){
  const dark='#080e1a'
  c.save()
  c.translate(x,y)
  c.scale(size/400,size/400)
  const line=(points,width=2,color=dark)=>path(c,points,color,width)
  const box=(x,y,w,h,color=dark)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  // Antenna pedestal, service stairs, gantry and azimuth bearing
  path(c,[[-56,5],[-34,-157],[30,-157],[54,5]],dark)
  path(c,[[12,-143],[28,-143],[46,0],[25,0]],'#182134')
  for(let i=0;i<4;i++){
    const y=-16-i*28
    line([[-43,y],[-78,y],[-78,y-7],[-43,y-28]],4)
    line([[-78,y-7],[-78,y-17],[-38,y-44]],1.1)
    box(-54,y-30,5,4,'#ff9c53')
  }
  box(-48,-165,98,38)
  box(-65,-143,126,6)
  line([[-66,-140],[-66,-157],[61,-157],[61,-140]],1.5)
  for(let x=-60;x<60;x+=10)box(x,-157,1,17)
  line([[-27,-150],[6,-211],[32,-144]],22)
  c.translate(0,-193)
  c.rotate(.53)
  // Front and rear lips of a shallow reflector, tied to the support truss.
  const surface=x=>-30-x*x*.0022
  for(let i=-200;i<200;i+=20){
    const a=surface(i), b=surface(i+20)
    const depth=30*(1-Math.abs(i+10)/216)+5
    line([[i,a-1],[i+10,surface(i+10)+depth],[i+20,b-1]])
    line([[i+10,surface(i+10)+depth],[0,3]],2)
  }
  for(const side of [-1,1]){
    line([[side*87,-49],[side*38,4],[0,4]],9)
    line([[side*164,-89],[0,-226],[side*65,-26]],3)
    line([[side*172,-93],[side*3,-221]],1.5)
    for(let j=1;j<11;j++)line([[side*164*j/11,-226+137*j/11],[side*172*(j+.4)/11,-221+128*(j+.4)/11]],1)
  }
  c.beginPath()
  c.moveTo(-200,-118)
  c.quadraticCurveTo(0,58,200,-118)
  c.quadraticCurveTo(0,-42,-200,-118)
  c.fillStyle=dark;c.fill()
  c.beginPath();c.ellipse(0,-118,200,39,0,0,tau)
  c.fillStyle='#162237';c.fill()
  c.strokeStyle=dark;c.lineWidth=4;c.stroke()
  c.save()
  c.clip()
  for(let i=-200;i<=200;i+=16)line([[i,-160],[i*.35,-74]],1.3,dark)
  for(let i=0;i<=48;i+=8){
    c.beginPath();c.ellipse(0,-155+i,205,37,0,0,tau);c.lineWidth=1;c.stroke()
  }
  c.restore()
  for(const side of [-1,1])line([[side*111,-85],[0,-222]],4)
  box(-13,-229,26,20)
  box(-7,-237,14,10)
  box(-2,-252,4,21)
  if(transmit){
    for(let i=0;i<6;i++){
      c.beginPath()
      c.arc(0,-248,34+i*28+i*i*6,-2.18,-.96)
      c.strokeStyle='rgba(255,203,129,'+(1-i*.16)+')'
      c.lineWidth=2.1;c.stroke()
    }
  }
  const lamp=c.createRadialGradient(0,-252,0,0,-252,19)
  lamp.addColorStop(0,'#fff9cd');lamp.addColorStop(.18,'#ff642d');lamp.addColorStop(1,'#ff4e1800')
  box(-20,-272,40,40,lamp)
  c.restore()
}

export function landscape(canvas,cover=false){
  const c=canvas.getContext('2d')
  const {width:w,height:h}=canvas, rand=seed()
  const tall=!cover && w/h<.98
  const sky=c.createLinearGradient(0,0,0,h)
  const colors=[[0,'#060c20'],[.34,'#11294a'],[.55,'#225075'],[.69,'#92708a'],[.77,'#fe8760'],[.86,'#ffca80'],[1,'#ee4930']]
  for(const [t,color] of colors)sky.addColorStop(tall?t**.51:t,color)
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  for(let i=0;i<20000;i++){
    const x=rand()*w,y=rand()*h*.77
    const k=1-Math.abs(y/h+x/w*.86-1.035)*5
    if(k>0){
      c.fillStyle='rgba(175,202,244,'+k*rand()*.38+')'
      c.fillRect(x,y,1.4,1.4)
    }
    if(i%8===0){
      const r=(.35+rand()**8*2)*w/1550
      c.fillStyle='rgba(255,249,231,'+(.15+rand()*.85)+')'
      c.beginPath();c.arc(x,y,Math.max(.55,r),0,tau);c.fill()
      if(i%232===0){
        const s=rand()*h*.009
        path(c,[[x-s,y],[x+s,y]],'#fff6db',1)
        path(c,[[x,y-s],[x,y+s]],'#fff6db',1)
      }
    }
  }
  for(const [x,y,len] of [[.61,.18,.13],[.45,.34,.042],[.91,.38,.07]]){
    const trail=c.createLinearGradient(w*x,h*y,w*(x+len),h*y-w*len*.44)
    trail.addColorStop(0,'#fffcd9');trail.addColorStop(1,'#fff0')
    path(c,[[w*x,h*y],[w*(x+len),h*y-w*len*.44]],trail,w/1100)
  }
  const base=tall?.95:.894
  function ridge(y,amp,color){
    const points=[[0,h]]
    function edge(x,a,u,b){
      if(u-x<=2){points.push([x,a]);return}
      const m=(x+u)/2,n=(a+b)/2+amp*(rand()-.5)*h*((u-x)/w)**.76
      edge(x,a,m,n);edge(m,n,u,b)
    }
    edge(0,y*h,w,(y-.023)*h)
    path(c,[...points,[w,h]],color)
  }
  ridge(base-.066,.178,'#ae5359')
  ridge(base-.036,.14,'#773950')
  ridge(base-.003,.12,'#402842')
  ridge(base+.026,.08,'#1f1c33')
  const size=Math.min(w*(cover?.44:tall?.51:.35),h*(tall?.315:.54))
  const x=w*(cover?.6:tall?.64:.734)
  dish(c,x-size*.69,h*(base+.046),size*.37,false)
  dish(c,x-size*1.06,h*(base+.051),size*.22,false)
  dish(c,x+size*.71,h*(base+.034),size*.35,false)
  dish(c,x,h*base,size,true)
  path(c,[[0,h],[0,h*(base+.028)],[x-.15*size,h*(base-.014)],[x+.15*size,h*(base-.014)],[w,h*(base+.02)],[w,h]],'#080e1a')
  if(!cover){
    const shade=tall?c.createLinearGradient(0,0,0,h*.73):c.createLinearGradient(0,0,w*.62,0)
    shade.addColorStop(0,'#030918b8')
    shade.addColorStop(.57,'#050d22a6')
    shade.addColorStop(1,'#050d2200')
    c.fillStyle=shade;c.fillRect(0,0,w,h)
  }
  const pixels=c.getImageData(0,0,w,h)
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(rand()-.5)*26
    for(let j=i;j<i+3;j++)pixels.data[j]+=n
  }
  c.putImageData(pixels,0,0)
}

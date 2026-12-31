import { lakeside } from '../projects/draw-a-lake/print.js'
import { landscape } from '../projects/signal/sky.js'

const tau = Math.PI * 2
function randomSource() {
  let seed = 391
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}
function grain(c, random) {
  const {width,height} = c.canvas
  const pixels = c.getImageData(0,0,width,height)
  for(let i=0;i<pixels.data.length;i+=4){
    const noise = (random()-.5)*38
    for(let j=i;j<i+3;j++) pixels.data[j]+=noise
  }
  c.putImageData(pixels,0,0)
}
function disc(c,x,y,r,color){
  c.fillStyle=color
  c.beginPath()
  c.arc(x,y,r,0,tau)
  c.fill()
}

// Reuse the same landscape at different resolutions.
export function mountain(canvas, orbit=true) {
  const c=canvas.getContext('2d'), rand=randomSource()
  c.save()
  c.scale(canvas.width/1400,canvas.height/920)
  const sky=c.createLinearGradient(0,0,0,680)
  sky.addColorStop(0,'#9cbdee')
  sky.addColorStop(.47,'#fff3ca')
  sky.addColorStop(1,'#ff9366')
  c.fillStyle=sky
  c.fillRect(0,0,1400,920)
  if(orbit){
    c.strokeStyle='#132c69'
    c.lineWidth=1.6
    for(let i=0;i<5;i++){
      c.setLineDash(i===1?[]:[5,9])
      c.beginPath()
      c.ellipse(700,735,805-i*72,676-i*102,0,Math.PI,tau)
      c.stroke()
    }
    for(let i=-6;i<=6;i++){
      const a=i*.209
      disc(c,700+733*Math.sin(a),735-574*Math.cos(a),i===1?105:8,i===1?'#ff521c':'#1b3796')
    }
  }
  // Midpoint displacement gives each ridge fine detail at multiple scales.
  function edge(x,y,u,v){
    if(u-x<2){c.lineTo(u,v);return}
    const m=(x+u)/2,n=(y+v)/2+(rand()-.5)*Math.pow(u-x,.8)*1.45
    edge(x,y,m,n)
    edge(m,n,u,v)
  }
  const ridges=[
    ['#a49ac2',385,456,405,515,382,462,390,310],
    ['#797fc8',360,400,490,535,460,390,470,399],
    ['#536ad1',330,445,510,580,530,503,440,367],
    ['#304fba',415,495,563,635,594,570,495,467],
    ['#183ea3',475,532,649,710,660,620,575,482],
    ['#102b81',538,619,740,775,738,665,640,580],
    ['#091f5b',608,725,796,860,810,735,680,647],
    ['#06133d',702,784,880,973,887,844,759,701]
  ]
  ridges.forEach(([color,...ys],k)=>{
    c.fillStyle=color
    c.beginPath()
    c.moveTo(0,ys[0])
    for(let i=1;i<ys.length;i++) edge((i-1)*200,ys[i-1],i*200,ys[i])
    c.lineTo(1400,930);c.lineTo(0,930);c.fill()
    if(k<5)return
    for(let j=0;j<850;j++){
      const x=rand()*1400,i=Math.floor(x/200)
      const y=ys[i]+(ys[i+1]-ys[i])*(x/200-i)+rand()*75+18
      const h=(k-4)**3*(1+rand()*4)*(1.6-Math.sin(x/1400*Math.PI))
      c.beginPath()
      for(let b=1;b<9;b++){
        c.moveTo(x,y-h+b*h/11)
        c.lineTo(x-h*b*.017,y-h+b*h/9+h*.2)
        c.lineTo(x+h*b*.017,y-h+b*h/9+h*.2)
      }
      c.fill()
    }
  })
  grain(c,rand)
  c.restore()
}

export function car(c,x,y,a,color,scale=1){
  c.save()
  c.translate(x,y)
  c.rotate(a)
  c.scale(scale,scale)
  c.fillStyle=color
  c.beginPath();c.roundRect(-24,-12,48,24,5);c.fill()
  c.fillStyle='#17202e'
  c.fillRect(-15,-10,25,20)
  c.fillStyle=color
  c.fillRect(-11,-8,14,16)
  c.fillStyle='#fff6b0'
  for(const y of [-9,5])c.fillRect(20,y,4,4)
  c.restore()
}

export function artwork(canvas,id){
  if(id==='draw-a-lake')return lakeside(canvas)
  if(id==='signal')return landscape(canvas,true)
  if(id==='sunlight')return mountain(canvas)
  const c=canvas.getContext('2d'),rand=randomSource()
  c.save()
  c.scale(canvas.width/800,canvas.height/500)
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const colors=['#ff572b','#f7d959','#2453ff','#fff4d6','#131529','#aa99ef']
  if(id==='traffic'){
    rect(0,0,800,500,'#ff6844')
    c.translate(405,343);c.rotate(-.45)
    for(const [width,color] of [[151,'#151525'],[144,'#fff4d6'],[138,'#242531'],[3,'#fff4d6']]){
      c.strokeStyle=color;c.lineWidth=width
      if(width===3)c.setLineDash([21,23])
      c.beginPath();c.arc(0,0,262,0,tau);c.stroke()
    }
    for(let lane of [-1,1]){
      let a=2.1
      while(a<8.07){
        const r=262+lane*34
        car(c,r*Math.cos(a),r*Math.sin(a),a+Math.PI/2,colors[[0,1,2,3,3,5][Math.floor(rand()*6)]])
        a+=(a>3.4&&a<5.35?53:85+rand()*65)/r
      }
    }
  }else if(id==='pixel-studio'){
    for(let x=0;x<800;x+=8){
      const y=240+95*Math.sin(x*.009)+36*Math.cos(x*.017)
      for(let j=0;j<6;j++)rect(x,y+[ -400,-100,-45,0,40,90 ][j]+rand()*37,9,500,colors[[4,2,5,3,0,1][j]])
    }
  }else if(id==='guess-the-rent'||id==='cost-of-denver'){
    rect(0,0,800,500,id==='guess-the-rent'?'#ffd162':'#b4ddca')
    for(let i=0;i<9;i++){
      const x=i*100-55,y=90+Math.floor(rand()*4)*60
      const paint=colors[(i+2)%6]
      rect(x,y,154,450,paint)
      c.fillStyle=paint;c.beginPath();c.moveTo(x,y);c.lineTo(x+77,y-80);c.lineTo(x+154,y);c.fill()
      for(let row=0;row<6;row++)for(let col=0;col<2;col++)
        rect(x+19+col*43,y+row*66+19,25,40,paint===colors[4]?colors[3]:colors[4])
    }
  }else if(['average-american','one-in-eight-billion','public-archive'].includes(id)){
    const n=['average-american','one-in-eight-billion','public-archive'].indexOf(id)
    rect(0,0,800,500,colors[n+2])
    for(let y=0;y<560;y+=88)for(let x=0;x<870;x+=80){
      const fill=x===400&&y===264?colors[0]:colors[n===0?3:2]
      disc(c,x,y-30,19,fill)
      disc(c,x,y+23,33,fill)
      rect(x-35,y+23,70,34,colors[n+2])
    }
  }else{
    const n=['snow-day','bend-oregon','pulse-of-denver','ascii-effect','grid-disruption','landscape'].indexOf(id)
    rect(0,0,800,500,colors[n])
    c.fillStyle=c.strokeStyle=colors[(n+3)%6]
    c.lineWidth=3
    for(let i=0;i<55;i++){
      c.beginPath()
      for(let x=0;x<=800;x+=10){
        const y=i*13-68+Math.sin(x*.012+i*.11)*54-110*Math.cos(i*.08+n)*Math.cos(x*.007+n)
        if(n===3)c.fillText('/*#0+'[Math.floor(rand()*5)],x,y)
        else if(n===4)disc(c,x,y,3,c.fillStyle)
        else c.lineTo(x,y)
      }
      c.stroke()
    }
  }
  grain(c,rand)
  c.restore()
}

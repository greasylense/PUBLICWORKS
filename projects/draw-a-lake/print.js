// A screen-printed lakeshore. The landscape adjusts to both the wide horizon
// under the sketchbook and the taller homepage cover.
const ink='#103c39', blue='#1671bb', cream='#fff7dc', coral='#eb4927'
export function lakeside(canvas,wide=false){
  const c=canvas.getContext('2d')
  const w=canvas.width,h=canvas.height
  let seed=4102
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const H=h/w*1400
  const water=H*(wide?.5:.52)
  c.save()
  c.scale(w/1400,w/1400)
  const line=(points,color,width)=>{
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const disc=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
  function pine(x,y,size,color){
    box(x-size*.016,y-size,size*.032,size,color)
    for(let i=1;i<26;i++){
      const a=y-size+i*size/30
      for(const sign of [-1,1]){
        const t=(rand()*.38+.62)*i*size*.0079*sign
        line([[x,a-size*.08],[x+t,a+size*.085],[x+t*.46,a+size*.056],[x+t*.7,a+size*.094],[x,a+size*.065]],color)
      }
    }
  }

  const sky=c.createLinearGradient(0,0,0,water)
  sky.addColorStop(0,wide?cream:'#71cbd3')
  sky.addColorStop(.98,wide?'#ffedc6':'#ffebb4')
  box(0,0,1400,H,sky)
  const sun=wide?342:527
  disc(sun,water*.62,water*.336,'#ffad27')
  for(let i=0;i<36;i++){
    let x=rand()*1560-140,y=water*(.12+rand()*.58)
    for(let j=0;j<6;j++)box(x+rand()*95,y+rand()*water*.035,rand()*210,1+rand()*water*.014,cream)
  }
  for(let i=0;i<6;i++){
    const x=630+i*46,y=water*(.36-Math.sin(i*.6)*.148)
    const s=(wide?.5:1)*(rand()*.45+.55)
    line([[x-22*s,y-9*s],[x-6*s,y-6*s],[x,y],[x+8*s,y-9*s],[x+23*s,y-16*s],[x+9*s,y-5*s],[x,y+6*s]],ink)
  }
  ;['#66a8a5','#428683','#1e6256'].forEach((color,k)=>{
    const ridge=[[0,water+4]]
    for(let x=0;x<=1400;x+=4){
      const y=water-water*(.19-k*.056+.064*Math.sin(x/120+k*3.8)+.03*Math.cos(x/44+k))
      ridge.push([x,y-rand()*6])
      if(k)pine(x,y+8,(11+rand()*water*.057),color)
    }
    line([...ridge,[1400,water+4]],color)
  })
  box(0,water,1400,H-water,blue)
  for(let i=0;i<900;i++){
    const y=rand()
    const x=rand()*1550-150
    const color=Math.abs(x-sun)<(rand()*85+12)?'#ffd980':y<.26?'#8cd7c8':rand()>.42?'#42afc9':'#0056a0'
    box(x,water+y*(H-water),rand()*(40+140*y),1+rand()*y*8,color)
  }
  // A small cabin, tree line and landing on the far shore.
  c.save()
  c.translate(wide?1200:1060,water+6)
  const k=Math.min(1,water/320)
  c.scale(k,k)
  for(let i=0;i<58;i++)pine(rand()*620-200,0,60+rand()*137,ink)
  line([[-93,-51],[-27,-100],[95,-100],[146,-45],[146,0],[-93,0]],coral)
  box(24,-54,120,54,'#b6301c')
  box(77,-114,14,44,ink)
  line([[-110,-44],[-28,-108],[113,-108],[170,-43],[20,-43],[-28,-88],[-85,-44]],ink)
  for(const x of [-78,-13,46,100])box(x,-35,21,22,cream)
  box(-46,-38,23,38,ink)
  line([[-475,0],[255,-8],[680,-15],[690,46],[114,22]],ink)
  box(-223,17,244,7,ink)
  for(let i=0;i<7;i++)box(-217+i*33,20,5,19,ink)
  c.restore()
  // A canoe and its reflection.
  c.save()
  c.translate(wide?515:602,water+(H-water)*.54)
  c.scale(k,k)
  for(let i=0;i<13;i++)box(-106+rand()*184,rand()*33,rand()*97,3,rand()>.5?coral:ink)
  line([[-162,-49],[-112,-35],[80,-35],[167,-53],[117,-10],[66,0],[-93,-2],[-132,-15]],coral)
  line([[-162,-49],[-102,-33],[86,-33],[167,-53]],ink,5)
  line([[-55,-33],[-47,-86],[-33,-94],[-7,-80],[6,-33]],ink)
  line([[-51,-86],[-30,-90],[-22,-38],[-53,-38]],'#ffab29')
  disc(-36,-106,15,ink)
  box(-56,-116,45,5,ink)
  line([[-29,-80],[15,-62],[38,-91]],ink,11)
  line([[45,-109],[0,7]],ink,5)
  line([[8,-23],[18,-18],[4,15],[-11,11]],ink)
  c.restore()

  for(const side of [-1,1]){
    c.save()
    if(side>0){c.translate(1400,0);c.scale(-1,1)}
    line([[0,H*.61],[134,H*.84],[330,H*.95],[600,H],[0,H]],ink)
    for(let i=0;i<24;i++){
      const x=rand()*332
      pine(x,H+35,(H+72)*(1-x/389)*(.4+rand()*.64),ink)
    }
    pine(43,H+20,H*1.09,ink)
    c.restore()
  }
  c.restore()
  const pixels=c.getImageData(0,0,w,h)
  for(let i=0;i<pixels.data.length;i+=4){
    const n=(rand()-.5)*30
    for(let j=i;j<i+3;j++)pixels.data[j]+=n
  }
  c.putImageData(pixels,0,0)
}

import {lakeside} from './print.js'
import {decode,describe} from './match.js'
import {bounds,icon,penLine,prepare,draw,compare} from './atlas.js'

const $=id=>document.getElementById(id)
const pad=$('pad'),ctx=pad.getContext('2d')
const views=[...$('views').children]
const quiet=matchMedia('(prefers-reduced-motion: reduce)')
let data,worker,loading,points=[],matches=[],lake,active,view=0,animation,busy=false,zoom=1
const message=value=>$('message').textContent=value
const percent=item=>Math.round(item.overlap*100)+'%'
const acres=()=>lake.acres.toLocaleString('en-US')+' acres'
const width=()=>pad.clientWidth,height=()=>pad.clientHeight
const ease=t=>t*t*(3-2*t)

function setup(canvas){
  const d=Math.min(devicePixelRatio||1,2,2300/canvas.clientWidth)
  canvas.width=canvas.clientWidth*d
  canvas.height=canvas.clientHeight*d
  if(canvas===pad)ctx.scale(d,d)
}
new ResizeObserver(()=>{
  setup($('scene'))
  lakeside($('scene'),true)
}).observe($('scene'))
new ResizeObserver(()=>{
  setup(pad)
  if(lake)draw(ctx,width(),height(),lake,data,view,view===2?zoom:1)
  else if(points.length)penLine(ctx,points)
}).observe(pad)

function load(){
  if(!loading){
    loading=fetch('lakes.json').then(r=>{
      if(!r.ok)throw Error('Missing atlas')
      return r.json()
    }).then(atlas=>{
      data=atlas
      worker=new Worker(new URL('worker.js',import.meta.url),{type:'module'})
      worker.onerror=fail
      worker.onmessage=({data:result})=>{
        if(!result.length)return retry('Try a wider loop')
        matches=result
        const choices=document.querySelector('.choices')
        choices.replaceChildren()
        matches.forEach((match,i)=>{
          const row=data.lakes[match.id]
          const button=document.createElement('button')
          button.innerHTML=icon(decode(row[6]))+percent(match)
          button.setAttribute('aria-label',row[0]+', '+percent(match)+' overlap')
          button.onclick=()=>choose(i)
          choices.append(button)
        })
        busy=false
        $('intro').hidden=true
        $('result').hidden=$('views').hidden=false
        pad.style.touchAction='auto'
        pad.style.cursor='default'
        choose(0)
        $('name').focus({preventScroll:true})
      }
      worker.postMessage({lakes:data.lakes})
    }).catch(fail)
  }
  return loading
}

function fail(){
  worker?.terminate()
  worker=null
  loading=null
  retry('Map unavailable. Draw again to retry.')
}
function retry(label){
  busy=false
  active=null
  points=[]
  $('hint').hidden=false
  ctx.clearRect(0,0,width(),height())
  message(label)
}

async function find(){
  const box=bounds(points)
  if(points.length<5 || !describe(points)||Math.min(box.w,box.h)<12)return retry('Draw a bigger loop')
  busy=true
  message('Searching 7,914 shorelines…')
  await load()
  worker?.postMessage({points})
}

function add(e){
  const rect=pad.getBoundingClientRect()
  const x=Math.min(width(),Math.max(0,e.clientX-rect.left))
  const y=Math.min(height(),Math.max(0,e.clientY-rect.top))
  const last=points.at(-1)
  if(last && Math.hypot(x-last[0],y-last[1])<1.5)return
  points.push([x,y])
  if(last)penLine(ctx,[last,[x,y]])
}

pad.onpointerdown=e=>{
  if(lake||busy||active!=null||e.button!==0)return
  active=e.pointerId
  pad.setPointerCapture(active)
  $('hint').hidden=true
  points=[]
  add(e)
  message('Lift your pen to match')
  load()
}
pad.onpointermove=e=>{if(e.pointerId===active)add(e)}
pad.onpointerup=e=>{
  if(e.pointerId!==active)return
  add(e)
  active=null
  penLine(ctx,[points.at(-1),points[0]])
  find()
}
pad.onpointercancel=e=>{if(e.pointerId===active)retry('Try another stroke')}

function example(index){
  const loop=(steps,fn)=>Array.from({length:steps},(_,i)=>fn(i/steps))
  const {cos,sin,PI}=Math
  if(index===1){
    const arc=(offset,r,angle)=>loop(80,i=>{
      const t=angle+i*(2*PI-2*angle)
      return [offset+r*cos(t),r*sin(t)]
    })
    return arc(0,100,PI/3).concat(arc(90,Math.hypot(40,50*Math.sqrt(3)),Math.atan2(50*Math.sqrt(3),-40)).reverse())
  }
  return loop(160,i=>{
    const t=i*2*PI
    if(!index)return [96*sin(t)**3,6*(-13*cos(t)+5*cos(2*t)+2*cos(3*t)+cos(4*t))]
    const r=73+24*cos(3*t)
    return [r*sin(t),-r*cos(t)]
  })
}
for(const [i,button] of [...document.querySelectorAll('.examples button')].entries()){
  const shape=example(i)
  button.innerHTML=icon(shape,'#de3d1c')
  button.onclick=()=>{
    if(busy||active!=null)return
    $('hint').hidden=true
    const b=bounds(shape),s=Math.min(width()*.72/b.w,height()*.74/b.h)
    points=shape.map(([x,y])=>[width()/2+s*(x-b.x-b.w/2),height()/2+s*(y-b.y-b.h/2)])
    penLine(ctx,points)
    find()
  }
}

function choose(index){
  lake=prepare(matches[index],points,data)
  $('rank').textContent=['Closest match','Second match','Third match'][index]
  $('name').textContent=lake.name
  $('where').textContent=lake.county+' County, MN · '+acres()
  for(const [i,b] of [...document.querySelector('.choices').children].entries())b.setAttribute('aria-pressed',i===index)
  const latitude=46.5-lake.center[1]/111195
  const adjust=Math.cos(latitude*Math.PI/180)*111195/76543
  const miles=lake.north.reduce((sum,[x,y],i)=>{
    const [u,v]=lake.north[(i+1)%lake.north.length]
    return sum+Math.hypot((x-u)*adjust,y-v)
  },0)*lake.unit/1609.344
  $('fact').textContent=`You traced about ${miles.toFixed(1)} ${miles.toFixed(1)==='1.0'?'mile':'miles'} of shoreline. At 3 mph, that distance would take about ${Math.round(miles*20)} minutes on foot.`
  const lat=(46.5-lake.center[1]/111195).toFixed(5),lon=(-94+lake.center[0]/76543).toFixed(5)
  $('external').href='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=14/'+lat+'/'+lon
  show(0)
}

function show(index){
  cancelAnimationFrame(animation)
  view=index
  $('external').hidden=index===0
  $('zoom').hidden=index!==2
  $('sheet').textContent=['Overlay','North up','Minnesota'][index]
  views.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
  message([`Your sketch in red · ${percent(lake)} overlap`,acres(),lake.county+' County'][index])
  const start=performance.now()
  function render(now){
    const t=quiet.matches?1:Math.min(1,(now-start)/[620,620,1750][index])
    if(index===2){
      zoom=ease(t)
      $('zoom').value=zoom*1000
    }
    draw(ctx,width(),height(),lake,data,index,ease(t))
    if(t<1)animation=requestAnimationFrame(render)
  }
  render(start)
}
$('zoom').oninput=()=>{
  cancelAnimationFrame(animation)
  zoom=Number($('zoom').value)/1000
  draw(ctx,width(),height(),lake,data,2,zoom)
}
views.forEach((b,i)=>b.onclick=()=>show(i))
$('reset').onclick=()=>{
  cancelAnimationFrame(animation)
  lake=null
  pad.style.touchAction='none'
  pad.style.cursor='crosshair'
  $('intro').hidden=false
  $('result').hidden=$('views').hidden=$('external').hidden=$('zoom').hidden=true
  $('sheet').textContent='Field sketch'
  retry('Lift your pen to match')
}
$('how').onclick=()=>document.querySelector('dialog').showModal()
$('close').onclick=()=>document.querySelector('dialog').close()

$('save').onclick=()=>{
  const print=document.createElement('canvas')
  print.width=1200;print.height=1500
  const c=print.getContext('2d')
  c.fillStyle='#fff7dc';c.fillRect(0,0,1200,1500)
  c.fillStyle='#103c39'
  c.textAlign='center'
  c.font='bold 28px monospace'
  c.fillText('PUBLICWORKS    /    MINNESOTA FIELD GUIDE',600,102)
  c.font='bold 106px Georgia'
  c.fillText(lake.name,600,239,1090)
  c.font='32px Arial'
  c.fillText(lake.county+' County    ·    '+acres()+'    ·    '+percent(lake)+' overlap',600,315)
  c.save();c.translate(0,346)
  compare(c,1200,790,lake)
  c.restore()
  c.font='22px monospace'
  c.fillText('SKETCH IN RED    /    SHORELINE IN BLUE    /    U.S. CENSUS 2024',600,1160)
  c.drawImage($('scene'),0,1200,1200,300)
  const a=document.createElement('a')
  a.href=print.toDataURL('image/png')
  a.download=lake.name+'.png'
  a.click()
}

import {landscape} from './sky.js'
import {fit,starMap} from './map.js'
import {elapsedYears,dateAt,countWithin} from './time.js'

const $=id=>document.getElementById(id)
const now=new Date()
const year=now.getUTCFullYear()
const shortDate=new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'UTC'})
const state={motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,reply:false,mix:0}
let stars, atlas, birth, today, tripEnd, speed, last, frame, tour
const yearAt=t=>dateAt(birth,t).getUTCFullYear()
const text=(id,value)=>{
  if($(id).textContent!==value)$(id).textContent=value
}

function resize(){
  if($('intro').hidden)fit($('map'))
  else{
    fit($('sky'))
    landscape($('sky'))
  }
}
const observer=new ResizeObserver(resize)
observer.observe($('intro'))
observer.observe($('stage'))

$('how').onclick=()=>$('details').showModal()
$('close').onclick=()=>$('details').close()
$('birth').oninput=()=>$('birth').setCustomValidity('')
$('demo').onclick=()=>{
  $('birth').value=2000
  $('birth').setCustomValidity('')
  document.querySelector('form').requestSubmit()
}

async function catalog(){
  const response=await fetch('stars.json')
  if(!response.ok)throw Error('catalog unavailable')
  return (await response.json()).map(([m,name,x,y,z,mag],index)=>{
    const d=m/1000, unit=d/Math.hypot(x,y,z)
    return {d,name,x:x*unit,y:y*unit,z:z*unit,mag,index}
  })
}

document.querySelector('form').onsubmit=async event=>{
  event.preventDefault()
  if($('intro').hidden)return
  const input=$('birth')
  const value=Number(input.value)
  if(value<year-120 || value>year){
    input.setCustomValidity('Choose a year from '+(year-120)+' to '+year+'.')
    input.reportValidity()
    return
  }
  text('error','')
  if(!stars){
    text('error','Tuning in…')
    document.querySelector('form button').disabled=$('demo').disabled=true
    try{
      stars=await catalog()
    }catch{
      text('error','The star catalog didn’t load. Check your connection and try again.')
      return
    }finally{
      document.querySelector('form button').disabled=$('demo').disabled=false
    }
    text('error','')
    tour=stars.filter(s=>['Proxima Centauri',"Barnard's Star",'Sirius','Procyon','Altair','Vega','Pollux','Arcturus','Capella','Castor'].includes(s.name))
    atlas=starMap($('map'),stars,choose)
  }
  birth=value
  today=elapsedYears(birth,now.getTime())
  $('intro').hidden=true
  $('universe').hidden=$('restart').hidden=false
  window.scrollTo(0,0)
  $('twin').hidden=today<stars[0].d
  text('start',String(birth))
  text('end',String(yearAt(125)))
  state.age=state.motion?0:today
  state.reply=false
  state.mix=0
  select(tour.reduce((a,b)=>Math.abs(a.d-today)<Math.abs(b.d-today)?a:b))
  resize()
  playTo(today)
  $('universe').querySelector('h2').focus({preventScroll:true})
  last=performance.now()
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(loop)
}

$('restart').onclick=()=>{
  cancelAnimationFrame(frame)
  $('universe').hidden=$('restart').hidden=true
  $('intro').hidden=false
  resize()
  $('birth').select()
}

function select(star){
  state.target=star
  atlas.focus(star)
  text('name',star.name)
  text('distance',star.d.toFixed(2)+' light-years away')
  const back=star.d*2
  text('journey',`Sent in ${birth}, your signal would arrive around ${yearAt(star.d)}. An instant reply would reach Earth around ${yearAt(back)}, roughly ${Math.round(back)} years after launch.`)
  $('trip').hidden=back>125
}

function choose(star){
  select(star)
  update()
}
$('prev').onclick=()=>choose(tour.findLast(s=>s.index<state.target.index)||tour.at(-1))
$('next').onclick=()=>choose(tour.find(s=>s.index>state.target.index)||tour[0])
function stop(){
  speed=0
  text('run',state.age>=125?'Replay':'Play')
}
function playTo(end){
  tripEnd=end
  speed=(end-state.age)/Math.min(9500,4000+end*85)
  if(speed>0)text('run','Pause')
  else stop()
  update()
}
$('twin').onclick=()=>{
  // A reciprocal journey: light leaving the star as the signal left Earth.
  const twin=stars.reduce((a,b)=>Math.abs(a.d-today)<=Math.abs(b.d-today)?a:b)
  state.age=today
  state.reply=false
  stop()
  choose(twin)
  text('journey',`This star’s distance in light-years is the closest match to your age in our catalog. The light reaching Earth from ${twin.name} today left around ${yearAt(today-twin.d)}, close to the year you were born.`)
}
$('trip').onclick=()=>{
  select(state.target)
  state.age=0
  state.reply=true
  atlas.focus(state.target)
  playTo(2*state.target.d)
  window.scrollTo(0,0)
}
$('switch').onclick=()=>{
  state.reply=!state.reply
  update()
}
$('today').onclick=()=>{
  state.age=today
  stop()
  update()
}
$('time').oninput=()=>{
  state.age=Number($('time').value)
  stop()
  update()
}
$('run').onclick=()=>{
  if(speed)return stop()
  if(state.age>=125)state.age=0
  playTo(state.age<tripEnd?tripEnd:state.age<today?today:125)
}

function update(){
  const {age,reply}=state
  const reached=countWithin(stars,age)
  const answered=countWithin(stars,age/2)
  const count=reply?answered:reached
  const nouns=count===1?'star':'stars'
  $('universe').classList.toggle('reply',reply)
  text('mode',(age===today?'Today':'Year '+yearAt(age))+' / '+(reply?'Round trip':'Outgoing'))
  text('total',count.toLocaleString('en-US'))
  text('unit',' '+nouns+(reply?' could have replied':' reached'))
  text('switch',reply?'← Show outgoing signal':'Who could reply? →')
  let caption
  if(reply){
    caption=`Of the ${reached.toLocaleString('en-US')} ${reached===1?'star':'stars'} in range, only those within ${(age/2).toFixed(1)} light-years have had time to answer.`
    if(!answered)caption=`Even a reply from our closest neighbor, Proxima Centauri, would take until ${yearAt(stars[0].d*2)} to get here.`
  }else{
    caption=age<stars[0].d
      ?`Your first stop is Proxima Centauri. The signal will reach it around ${yearAt(stars[0].d)}.`
      :`In ${age.toFixed(1)} years, your signal has crossed ${age.toFixed(1)} light-years. Every amber star is inside that sphere.`
  }
  text('caption',caption)
  $('time').value=age
  const date=shortDate.format(dateAt(birth,age))
  const timeline=date+' · '+age.toFixed(1)+' years since launch'
  $('time').setAttribute('aria-valuetext',timeline)
  text('readout',timeline)
}

function loop(now){
  const dt=Math.min(80,now-last)
  if(dt>=32){
    last=now
    if(!$('details').open){
      if(speed){
        state.age=Math.min(tripEnd,state.age+dt*speed)
        if(state.age>=tripEnd)stop()
        update()
      }
      const mix=Number(state.reply)
      state.mix=state.motion?state.mix+(mix-state.mix)*Math.min(1,dt/200):mix
      atlas.draw(state,dt)
    }
  }
  frame=requestAnimationFrame(loop)
}

$('save').onclick=()=>{
  const canvas=document.createElement('canvas')
  canvas.width=1200;canvas.height=1500
  const c=canvas.getContext('2d')
  c.fillStyle='#060e20';c.fillRect(0,0,1200,1500)
  atlas.print(c,state)
  c.textAlign='center'
  function line(label,y,font,color='#fff7e7'){
    c.fillStyle=color;c.font=font;c.fillText(label,600,y,1110)
  }
  line('PUBLICWORKS     /     INTERSTELLAR POSTCARD',68,'24px monospace')
  line('A signal from '+birth,155,'italic 78px Georgia','#ffbd7f')
  line($('total').textContent+$('unit').textContent,1260,'58px Georgia',state.reply?'#79f1de':'#ffb16c')
  line($('readout').textContent,1318,'32px monospace')
  line(state.target.name+'   /   '+$('distance').textContent+'   /   Earliest reply ~'+yearAt(2*state.target.d),1385,'28px Arial')
  line('Stars adapted from HYG v4.1 · David Nash / Astronexus · CC BY-SA 4.0',1454,'22px Arial','#adbed2')
  const a=document.createElement('a')
  a.href=canvas.toDataURL('image/png')
  a.download='signal-from-'+birth+'.png'
  a.click()
}

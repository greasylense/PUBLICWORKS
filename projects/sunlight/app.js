import {altitude,daylight} from './solar.js'

const cities = {'Tromsø':69.65,'Reykjavík':64.15,'London':51.51,'New York':40.71,'Denver':39.74,'Tokyo':35.68,'Singapore':1.29,'Equator':0,'Nairobi':-1.29,'Sydney':-33.87,'Ushuaia':-54.8}
const options = Object.entries(cities).map(([name,lat])=>`<option value="${lat}">${name}</option>`).join('')
const query = new URLSearchParams(location.search)
function read(key, fallback, min, max){
  const value = Number(query.get(key))
  return query.has(key) && Number.isFinite(value) && value>=min && value<=max ? value : fallback
}
const dates = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const date = day=>dates.format(new Date(Date.UTC(2026,0,1+day)))
function duration(hours){
  const m=Math.round(hours*60)
  return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m'
}
const $ = selector=>document.querySelector(selector)
$('#lab').innerHTML = `
  <div class="controls calendar">
    <label class="grow"><output id="date"></output><input id="day" aria-label="Day of year" type="range" min="0" max="364"></label>
    <button data-day="171">Jun 21</button><button data-day="354">Dec 21</button>
    <button id="play" class="primary">Play year</button>
  </div>
  <div class="pair">${['A','B'].map(letter=>`
    <section>
      <div class="controls">
        <select aria-label="Location ${letter}">${options}<option value="custom">Custom</option></select>
        <label class="grow"><input type="range" min="-90" max="90" step=".01" aria-label="Latitude ${letter}"><output></output></label>
      </div>
      <div class="stats"><div><small>Daylight</small><strong></strong></div><div><small>Noon sun</small><strong></strong></div></div>
      <canvas width="1095" height="600" role="img" aria-label="Year of daylight at location ${letter}"></canvas>
      <div class="extremes"></div>
    </section>`).join('')}
  </div>
  <div class="key">Solar time <span>Night</span><span>Twilight</span><span>Low sun</span><span>High sun</span></div>
  <div class="note">
    <h2 id="difference"></h2><p id="reading"></p>
    <button id="share">Copy comparison link</button>
    <h2>What happens above the Arctic Circle?</h2>
    <p>Each vertical slice is a day, with midnight at the bottom and noon in the middle. Follow the bright band from January to June. In Tromsø it grows until the two edges touch midnight. The sun stays up through the night.</p>
    <button id="polar">Compare Tromsø and Sydney in June</button>
    <p>Now switch to December. Earth’s tilt puts the Southern Hemisphere in its long days. Look closely at Tromsø. Even when the sun never rises, a stripe of twilight survives around noon.</p>
    <button id="winter">See the December reversal</button>
  </div>
  <details><summary>How the calendar works</summary>
    <p>I used <a href="https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF">NOAA’s solar equations</a> to estimate the sun’s angle for each latitude and date in a 365-day year. Each chart samples every six minutes. Yellow through orange shows increasing height above the horizon. Lavender covers twilight down to −18°. The white line marks the selected day.</p>
    <p>Day length uses a sunrise threshold of −0.833° to approximate refraction and the size of the sun. Noon angles refer to the center of the sun. Times are local solar time, so noon always falls at 12. Terrain, weather and clock changes are excluded. Treat polar transitions as approximate.</p>
  </details>
  <a class="label" href="../traffic/">Next · The Phantom Traffic Jam →</a>`
const day = $('#day')
day.value = Math.round(read('day',171,0,364))
const palette = ['#101c4c','#6964ae','#aba7dc','#fff2b0','#ffd060','#ff983e','#ff582a']
function shade(angle){
  return angle < -18?0:angle < -6?1:angle < -.833?2:angle<10?3:angle<25?4:angle<45?5:6
}

function panel(section, initial){
  const select=section.querySelector('select'), input=section.querySelector('input')
  const canvas=section.querySelector('canvas'), c=canvas.getContext('2d')
  const year=document.createElement('canvas')
  year.width=365; year.height=240
  const ctx=year.getContext('2d')
  let lat, name, lengths
  function set(value){
    input.value=value
    lat=Number(input.value)
    // Options store numeric latitude, including zero.
    select.value=Object.values(cities).includes(lat)?String(lat):'custom'
    const coordinate=Math.abs(lat).toFixed(2)+'°'+(lat<0?'S':'N')
    name=select.value==='custom'?coordinate:select.selectedOptions[0].text
    section.querySelector('output').textContent=coordinate
    input.setAttribute('aria-valuetext', coordinate)
    lengths=Array.from({length:365},(_,d)=>daylight(lat,d))
    section.querySelector('.extremes').textContent='Shortest '+duration(Math.min(...lengths))+'  ·  Longest '+duration(Math.max(...lengths))
    for(let x=0;x<365;x++){
      let start=0, last=-1
      for(let y=0;y<=240;y++){
        const color=y===240?-1:shade(altitude(lat,x,(y+.5)/10))
        if(color!==last){
          if(y){ctx.fillStyle=palette[last];ctx.fillRect(x,start,1,y-start)}
          start=y; last=color
        }
      }
    }
  }
  function draw(d){
    const [hours,noon]=section.querySelectorAll('strong')
    hours.textContent=duration(lengths[d])
    noon.textContent=altitude(lat,d,12).toFixed(1)+'°'
    c.clearRect(0,0,1095,600)
    c.imageSmoothingEnabled=false
    c.drawImage(year,67,20,1000,510)
    c.font='26px Arial'
    c.fillStyle='#363735'
    for(let i=0;i<5;i++)c.fillText(String(24-6*i).padStart(2,'0'),6,30+127*i)
    for(const [i,m] of ['Jan','Mar','May','Jul','Sep','Nov'].entries())c.fillText(m,67+i*166,575)
    c.fillStyle='#ffffff40'
    for(let i=1;i<4;i++)c.fillRect(67,20+i*127.5,1000,2)
    const x=67+1000*(d+.5)/365
    c.fillStyle='#1116'; c.fillRect(x-5,20,10,510)
    c.fillStyle='white'; c.fillRect(x-2,20,4,510)
    canvas.setAttribute('aria-label',name+' on '+date(d)+', '+hours.textContent+' daylight. '+section.querySelector('.extremes').textContent)
    return {lat,name,hours:lengths[d]}
  }
  select.onchange=()=>{
    if(select.value==='custom'){input.focus();return}
    set(select.value); update()
  }
  input.oninput=()=>{set(input.value);update()}
  function scrub(event){
    const rect=canvas.getBoundingClientRect()
    const x=((event.clientX-rect.left)/rect.width*1095-67)/1000
    jump(Math.floor(x*365))
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);scrub(e)}
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)) scrub(e)}
  set(initial)
  return {set,draw}
}

const [a,b]=[...document.querySelectorAll('.pair section')].map((s,i)=>panel(s,i?read('b',69.65,-90,90):read('a',39.74,-90,90)))
let timer
function update(){
  const d=Number(day.value)
  $('#date').textContent=date(d)
  day.setAttribute('aria-valuetext',date(d))
  const [first,second]=[a.draw(d),b.draw(d)].sort((x,y)=>y.hours-x.hours)
  const delta=Math.round(first.hours*60)-Math.round(second.hours*60)
  $('#difference').textContent=delta?first.name+' gets '+duration(delta/60)+' more light.':'The days are equally long.'
  $('#reading').textContent='On '+date(d)+', '+first.name+' gets '+duration(first.hours)+' of daylight and '+second.name+' gets '+duration(second.hours)+'.'
  $('#share').textContent='Copy comparison link'
}
function stop(){
  clearInterval(timer);timer=null
  $('#play').textContent='Play year'
}
function jump(d){stop();day.value=d;update()}
day.oninput=()=>jump(day.value)
for(const button of document.querySelectorAll('[data-day]'))button.onclick=()=>jump(button.dataset.day)
$('#play').onclick=()=>{
  if(timer)return stop()
  $('#play').textContent='Pause'
  timer=setInterval(()=>{day.value=(Number(day.value)+1)%365;update()},50)
}
$('#polar').onclick=$('#winter').onclick=e=>{
  a.set(cities['Tromsø']);b.set(cities.Sydney)
  jump(e.target.id==='polar'?171:354)
  $('.calendar').scrollIntoView()
}
$('#share').onclick=async()=>{
  stop()
  const [a,b]=[...document.querySelectorAll('.pair input')].map(input=>input.value)
  const link=new URL('?'+new URLSearchParams({a,b,day:day.value}),location.href)
  try{await navigator.clipboard.writeText(link.href);$('#share').textContent='Link copied'}
  catch{prompt('Copy this comparison',link.href)}
}
update()

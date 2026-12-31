import {car} from '../../js/art.js'
import {start,step,cells,limit} from './model.js'

const $=selector=>document.querySelector(selector)
$('#lab').innerHTML=`
  <div class="controls">
    <button class="primary" id="brake">Brake one car</button>
    <button id="pause">Pause</button><button id="reset">Reset</button>
    <label class="grow">Cars <input id="count" type="range" min="10" max="40" value="25"><output>25</output></label>
    <label><input id="delay" type="checkbox" checked> Slow starts</label>
  </div>
  <div class="road">
    <canvas width="1000" height="1000" aria-label="Cars moving clockwise around a circular road" role="img"></canvas>
    <div>
      <div class="stats">
        <div><small>Mean speed</small><strong id="speed"></strong></div>
        <div><small>Stopped</small><strong id="stopped"></strong></div>
        <div><small>Step</small><strong id="step"></strong></div>
      </div>
      <h2>Traffic history</h2>
      <p>The road unwinds from left to right. The chart starts with steady traffic. New rows appear at the bottom.</p>
      <canvas width="960" height="500" aria-label="Position history of all cars over the last 100 steps" role="img"></canvas>
      <div class="legend"><span>Moving</span><span>Stopped</span><span>Your car</span></div>
    </div>
  </div>
  <div class="note">
    <h2>One driver taps the brakes.</h2>
    <p id="result" aria-live="polite"></p>
    <p>Follow the yellow car. A tap holds it still for six steps. The next driver runs out of space, then the driver behind them. By the time the last person in line stops, the first can be halfway around the loop.</p>
    <h2>Read the slant.</h2>
    <p>In the chart, a moving car draws a line down and to the right. Look for a red band leaning left. That’s the back of the queue moving against traffic. When a line reaches the right edge, it returns on the left.</p>
    <h2>Can you make the jam disappear?</h2>
    <p>Run the same brake test with fewer cars, then switch off slow starts. Compare the peak number stopped. Both controls restart the road with evenly spaced drivers.</p>
    <button data-test="15">Test 15 cars</button> <button data-test="36">Test 36 cars</button>
  </div>
  <details><summary>How the simulation works</summary>
    <p>I divided a one-lane loop into 120 spaces, with each car taking up two. Every step, each driver tries to speed up by one space per step, up to two. They can move only as far as the empty gap in front of them. Everyone moves simultaneously.</p>
    <p>With slow starts enabled, stopped drivers wait one extra step after a gap opens. The speed gauge shows the fleet average as a percentage of maximum speed. The model illustrates a mechanism for congestion. It uses no measured traffic data and makes no travel-time predictions.</p>
  </details>
  <a class="label" href="../sunlight/">Read next · A Year of Sunlight →</a>`
const [road,historyChart]=document.querySelectorAll('.road canvas')
const c=road.getContext('2d'), chart=historyChart.getContext('2d')
const count=$('#count'), delay=$('#delay'), pause=$('#pause')
const tick=260, tau=Math.PI*2
let cars, previous, steps, brake, peak, tested, elapsed, last
let running=!matchMedia('(prefers-reduced-motion: reduce)').matches
const color=(driver,i)=>i===0?'#ffda50':driver.speed?'#faf9ee':'#ff563a'
function draw(t){
  c.fillStyle='#ff704c'; c.fillRect(0,0,1000,1000)
  for(const [radius,width,stroke] of [[391,123,'#141931'],[391,111,'#ffedd4'],[391,104,'#22263c'],[352,4,'#fff8']]){
    c.beginPath(); c.arc(500,500,radius,0,tau)
    c.setLineDash(width===4?[22,18]:[])
    c.lineWidth=width;c.strokeStyle=stroke;c.stroke()
  }
  cars.forEach((driver,i)=>{
    const pos=previous[i].position+t*driver.speed
    const a=pos*tau/cells-Math.PI/2
    car(c,500+391*Math.cos(a),500+391*Math.sin(a),a+Math.PI/2,color(driver,i),.77)
  })
  c.textAlign='center'; c.fillStyle='#17192b'
  c.font='bold 34px monospace'
  c.fillText(!running?'PAUSED':brake?'BRAKING':'CLOCKWISE ↻',500,407)
  c.font='bold 164px Georgia'
  c.fillText(peak,500,575)
  c.font='bold 32px monospace'
  c.fillText('PEAK STOPPED',500,647)
}
function record(){
  const stopped=cars.filter(d=>!d.speed).length
  peak=Math.max(peak,stopped)
  $('#speed').textContent=Math.round(cars.reduce((v,d)=>v+d.speed,0)*100/(cars.length*limit))+'%'
  $('#stopped').textContent=stopped
  $('#step').textContent=steps
  chart.drawImage(historyChart,0,-5)
  chart.fillStyle='#17192b';chart.fillRect(0,495,960,5)
  cars.forEach((driver,i)=>{
    chart.fillStyle=color(driver,i)
    chart.fillRect(driver.position*8,495,8,5)
  })
  const result=tested?`Peak queue so far: ${peak} of ${cars.length} cars stopped at once.`:'Press “Brake one car” to measure how many drivers stop at once.'
  if($('#result').textContent!==result)$('#result').textContent=result
}
function advance(){
  previous=cars
  cars=step(cars,brake>0,delay.checked)
  steps++
  if(brake)brake--
  record()
}
function reset(){
  cars=start(+count.value)
  previous=cars
  peak=steps=elapsed=brake=0
  tested=false
  $('output').textContent=count.value
  chart.fillStyle='#17192b';chart.fillRect(0,0,960,500)
  // Seed the history with steady motion leading up to step zero.
  for(let row=0;row<100;row++){
    cars.forEach((driver,i)=>{
      const pos=(driver.position-(100-row)*driver.speed+2*cells)%cells
      chart.fillStyle=color(driver,i)
      chart.fillRect(pos*8,row*5,8,5)
    })
  }
  record()
  draw(1)
}
function setRunning(value){
  running=value
  pause.textContent=running?'Pause':'Play'
  draw(elapsed/tick)
}
function brakeCar(){
  brake=6;tested=true
  setRunning(true)
}
function frame(now){
  if(running){
    elapsed+=Math.min(now-last,500)
    while(elapsed>=tick){elapsed-=tick;advance()}
    draw(elapsed/tick)
  }
  last=now
  requestAnimationFrame(frame)
}
$('#brake').onclick=brakeCar
$('#reset').onclick=reset
count.oninput=delay.onchange=reset
pause.onclick=()=>setRunning(!running)
for(const button of document.querySelectorAll('[data-test]'))button.onclick=()=>{
  count.value=button.dataset.test
  reset();brakeCar()
  $('.controls').scrollIntoView()
}
last=performance.now()
reset()
setRunning(running)
requestAnimationFrame(frame)

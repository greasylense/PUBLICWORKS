import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {altitude,daylight} from '../projects/sunlight/solar.js'
import {start,step,cells,length,limit} from '../projects/traffic/model.js'

test('every archive entry has a local page and a unique ID',()=>{
  const projects=JSON.parse(readFileSync(new URL('../data/projects.json',import.meta.url)))
  assert.equal(new Set(projects.map(p=>p.id)).size, projects.length)
  for(const p of projects) assert.ok(existsSync(new URL('../'+p.url+'index.html',import.meta.url)),p.id)
})

test('solar seasons reverse between hemispheres and polar days reach 24 hours',()=>{
  assert.equal(daylight(69.65,171),24)
  assert.equal(daylight(69.65,354),0)
  assert.ok(daylight(-33.87,171)<daylight(-33.87,354))
  assert.ok(Math.abs(daylight(39.74,171)-15)<.05)
  for(const lat of [-90,-70,0,70,90]) for(let d=0;d<365;d++){
    const hours=daylight(lat,d)
    assert.ok(hours>=0 && hours<=24)
    if(hours>0 && hours<24)assert.ok(Math.abs(altitude(lat,d,12-hours/2)+.833)<1e-6)
  }
})

test('traffic stays collision-free across all densities and both restart rules',()=>{
  for(const slow of [true,false]) for(let count=10;count<=40;count++){
    let drivers=start(count)
    for(let t=0;t<500;t++){
      drivers=step(drivers,t%61<6,slow)
      drivers.forEach(({speed,position},i)=>{
        const gap=(drivers[(i+1)%count].position-position+cells)%cells
        assert.ok(gap>=length)
        assert.ok(speed>=0 && speed<=limit)
      })
    }
  }
})

test('one brake pulse clears in light traffic and propagates in dense traffic',()=>{
  function stopped(n){
    let drivers=start(n)
    for(let t=0;t<40;t++)drivers=step(drivers,t<6,true)
    return drivers.filter(d=>!d.speed).length
  }
  assert.equal(stopped(15),0)
  assert.ok(stopped(36)>10)
})

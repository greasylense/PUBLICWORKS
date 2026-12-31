import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {countWithin,elapsedYears,dateAt} from '../projects/signal/time.js'
const data=JSON.parse(readFileSync(new URL('../projects/signal/stars.json',import.meta.url)))
const stars=data.map(([m,name])=>({d:m/1000,name}))

test('catalog coordinates are usable and sorted by increasing distance',()=>{
  assert.equal(stars.length,5574)
  assert.equal(stars[0].name,'Proxima Centauri')
  data.forEach(([m,name,x,y,z],i)=>{
    assert.ok(name && Math.hypot(x,y,z)>0)
    assert.ok(m>0 && m<=125000)
    if(i)assert.ok(m>=data[i-1][0])
  })
})
test('signal and immediate reply cutoffs include tied stellar distances',()=>{
  assert.equal(countWithin(stars,4),0)
  assert.equal(countWithin(stars,stars[0].d),1)
  assert.equal(countWithin(stars,stars[1].d),3)
  for(let years=0;years<=125;years++){
    const recipients=stars.filter(s=>s.d<=years)
    assert.equal(countWithin(stars,years),recipients.length)
    assert.equal(countWithin(stars,years/2),recipients.filter(s=>2*s.d<=years).length)
  }
})
test('the timeline round-trips across leap years',()=>{
  const now=Date.UTC(2024,1,29)
  assert.equal(dateAt(2000,elapsedYears(2000,now)).getTime(),now)
  const vega=stars.find(s=>s.name==='Vega')
  assert.equal(dateAt(2000,vega.d*2).getUTCFullYear(),2050)
})

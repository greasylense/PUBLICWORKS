import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decode,describe,buildIndex} from '../projects/draw-a-lake/match.js'
const {lakes,counties}=JSON.parse(readFileSync(new URL('../projects/draw-a-lake/lakes.json',import.meta.url)))
const match=buildIndex(lakes)

test('each Minnesota shoreline has a usable outline and county',()=>{
  assert.equal(lakes.length,7914)
  assert.equal(Object.keys(counties).length,87)
  for(const [name,county,acres,x,y,size,packed] of lakes){
    assert.ok(name && counties[county] && acres>=10 && size>0)
    assert.ok(Number.isFinite(x+y))
    assert.ok(describe(decode(packed)).radius>0)
  }
})

test('tracing a lake from a different start, backwards and at a new scale and angle finds it again',()=>{
  for(const id of [55,188,3467]){
    const shape=decode(lakes[id][6])
    const points=shape.slice(5).concat(shape.slice(0,5)).reverse()
      .map(([x,y])=>[3*x+4*y-300,3*y-4*x+37])
    const matches=match(points)
    assert.equal(matches.length,3)
    assert.equal(matches[0].id,id)
    assert.ok(matches[0].overlap>.99999)
    assert.ok(matches[1].overlap>=matches[2].overlap)
  }
})

test('empty and flat sketches give no false match',()=>{
  assert.deepEqual(match([]),[])
  assert.deepEqual(match([[1,1],[2,2],[3,3]]),[])
})

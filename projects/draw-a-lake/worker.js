import {buildIndex} from './match.js'

let match
self.onmessage=({data})=>{
  if(data.lakes)match=buildIndex(data.lakes)
  else self.postMessage(match(data.points))
}

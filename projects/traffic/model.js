// Each car occupies two cells. Read every gap before advancing any driver.
export const cells = 120
export const length = 2
export const limit = 2
export function start(count){
  return Array.from({length:count},(_,i)=>({
    position:Math.floor(i*cells/count),
    speed:Math.min(limit,Math.floor(cells/count)-length),
    waiting:false
  }))
}
export function step(cars,braking,delay){
  return cars.map(({position,speed,waiting},i)=>{
    const next=cars[(i+1)%cars.length]
    const gap=(next.position-position+cells)%cells-length
    const hesitate=delay && speed===0 && gap>0 && !waiting
    const velocity=(braking && i===0)||hesitate ? 0 : Math.min(speed+1,limit,gap)
    return {position:(position+velocity)%cells,speed:velocity,waiting:hesitate}
  })
}

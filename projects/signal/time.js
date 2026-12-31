const yearMs = 365.25 * 86400000
export const elapsedYears = (birth, now = Date.now()) => (now-Date.UTC(birth,0,1))/yearMs
export const dateAt = (birth, age) => new Date(Date.UTC(birth,0,1)+age*yearMs)
export function countWithin(stars, radius){
  let low=0, high=stars.length
  while(low<high){
    const mid=(low+high)>>1
    if(stars[mid].d<=radius) low=mid+1
    else high=mid
  }
  return low
}

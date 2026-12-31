// NOAA fractional-year approximation, evaluated at noon in a 365-day year.
const rad = Math.PI / 180
const declinations = Array.from({length:365}, (_,i)=>{
  const g = 2*Math.PI*i/365
  return .006918 - .399912*Math.cos(g) + .070257*Math.sin(g)
    - .006758*Math.cos(2*g) + .000907*Math.sin(2*g)
    - .002697*Math.cos(3*g) + .00148*Math.sin(3*g)
})

export function altitude(latitude, day, hour){
  const lat = latitude*rad, dec = declinations[day]
  const sine = Math.sin(lat)*Math.sin(dec) + Math.cos(lat)*Math.cos(dec)*Math.cos((hour-12)*15*rad)
  return Math.asin(Math.min(1,Math.max(-1,sine)))/rad
}

export function daylight(latitude, day){
  const lat = latitude*rad, dec = declinations[day]
  const cosine = (Math.cos(90.833*rad)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec))
  return Math.acos(Math.max(-1,Math.min(1,cosine)))*24/Math.PI
}

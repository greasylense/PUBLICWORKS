import {decode,describe,transform} from './match.js'

const blue='#1468bb',red='#eb482c',ink='#103c39'
const frame={x:0,y:0,radius:1}

export function bounds(points){
  let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity
  for(const [u,v] of points){
    x=Math.min(x,u);y=Math.min(y,v)
    r=Math.max(r,u);b=Math.max(b,v)
  }
  return {x,y,w:r-x,h:b-y}
}

export function icon(points,color=blue){
  const {x,y,w,h}=bounds(points)
  return `<svg viewBox="${x-2} ${y-2} ${w+4} ${h+4}" aria-hidden="true"><polygon fill="${color}" points="${points.join(' ')}"/></svg>`
}

function polygon(c,points,fill,stroke,width=1){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  if(fill){
    c.fillStyle=fill
    c.fill('evenodd')
  }
  if(stroke){
    c.strokeStyle=stroke
    c.lineWidth=width
    c.lineJoin='round'
    c.stroke()
  }
}

export function penLine(c,points){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.lineWidth=3.5
  c.lineCap=c.lineJoin='round'
  c.strokeStyle=red
  c.stroke()
}

export function prepare(item,points,data){
  const [name,county,acres,x,y,size,encoded]=data.lakes[item.id]
  const shore=decode(encoded)
  const shape=describe(shore)
  const north=transform(shore,shape,frame,0)
  const pen=transform(points,describe(points),frame,0)
  const fit=transform(shore,shape,frame,item.angle)
  const unit=size*shape.radius/255
  const center=[x+shape.x*size/255,y+shape.y*size/255]
  return {...item,name,county,acres,pen,fit,north,unit,center}
}

function viewport(c,w,h,points){
  const b=bounds(points)
  const scale=Math.min(w*.84/b.w,h*.81/b.h)
  c.translate(w/2-scale*(b.x+b.w/2),h/2-scale*(b.y+b.h/2))
  c.scale(scale,scale)
  return scale
}

export function compare(c,w,h,lake,t=1){
  c.save()
  const s=viewport(c,w,h,lake.fit.concat(lake.pen))
  c.globalAlpha=t
  polygon(c,lake.fit,blue,ink,1.4/s)
  c.globalAlpha=1
  polygon(c,lake.pen,null,'#fffdf1',5.5/s)
  polygon(c,lake.pen,null,red,3/s)
  c.restore()
}

function zoom(c,w,h,lake,data,t){
  const {center,unit,north}=lake
  const b=bounds(north)
  const close=Math.min(w*.83/b.w,h*.8/b.h)/unit
  const far=Math.min(w/680000,h/742000)
  const s=close*(far/close)**t
  const k=Math.max(0,(t-.78)/.22)
  const x=(center[0]+(b.x+b.w/2)*unit)*(1-k)+48000*k
  const y=(center[1]+(b.y+b.h/2)*unit)*(1-k)+6000*k
  const px=w/2+(center[0]-x)*s, py=h/2+(center[1]-y)*s
  c.save()
  c.translate(w/2-x*s,h/2-y*s)
  c.scale(s,s)
  polygon(c,data.border,'#edf0ce',ink,1.4/s)
  for(const region of Object.values(data.counties))polygon(c,region,null,'#103c3933',.75/s)
  c.fillStyle=blue
  for(let i=0;i<data.lakes.length;i++){
    if(i===lake.id)continue
    const row=data.lakes[i],u=row[3],v=row[4],size=row[5]
    if(u>x+w/(2*s)||u+size<x-w/(2*s)||v>y+h/(2*s)||v+size<y-h/(2*s))continue
    if(size*s<2)c.fillRect(u,v,1.4/s,1.4/s)
    else{
      const coords=row.coords??=decode(row[6]).map(([a,b])=>[u+a*size/255,v+b*size/255])
      polygon(c,coords,blue)
    }
  }
  c.translate(...center)
  c.scale(unit,unit)
  polygon(c,north,t>.35?red:blue,ink,1.25/(s*unit))
  c.restore()
  if(t>.35){
    c.globalAlpha=Math.min(1,(t-.35)*4)
    c.beginPath();c.arc(px,py,8,0,Math.PI*2)
    c.fillStyle=red;c.fill();c.lineWidth=2;c.strokeStyle='white';c.stroke()
    c.globalAlpha=1
  }
}

export function draw(c,w,h,lake,data,view,t=1){
  c.clearRect(0,0,w,h)
  if(view===0)return compare(c,w,h,lake,t)
  if(view===2)zoom(c,w,h,lake,data,t)
  else {
    const pts=transform(lake.north,frame,frame,lake.angle*(1-t))
    c.save()
    const s=viewport(c,w,h,pts)
    polygon(c,pts,blue,ink,1.4/s)
    c.restore()
  }
  c.fillStyle=ink
  c.font='bold 13px monospace'
  c.fillText('N',15,23)
  polygon(c,[[19,29],[13,48],[19,42],[25,48]],ink)
}

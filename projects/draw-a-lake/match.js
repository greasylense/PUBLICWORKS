// Arc-length sampling gives every stretch of shoreline the same weight, even
// when the pen pauses or the source map puts extra vertices around a bend.
const samples = 48

export function decode(encoded){
  const bytes=atob(encoded)
  const points=[]
  for(let i=0;i<bytes.length;i+=2) points.push([bytes.charCodeAt(i),bytes.charCodeAt(i+1)])
  return points
}

export function describe(points){
  let area=0,perimeter=0,cx=0,cy=0
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i], [u,v]=points[(i+1)%points.length]
    const edge=Math.hypot(x-u,y-v)
    perimeter+=edge
    cx+=edge*(x+u)/2
    cy+=edge*(y+v)/2
    area+=x*v-y*u
  }
  if(!perimeter || Math.abs(area)<perimeter*perimeter*.003)return null

  // Anchor the sampling grid at the point farthest from the perimeter
  // centroid so moving the pen's start along the same loop has no effect.
  cx/=perimeter
  cy/=perimeter
  let start=0,max=-1
  points.forEach(([x,y],i)=>{
    const d=(x-cx)**2+(y-cy)**2
    const [u,v]=points[start]
    const tie=Math.abs(d-max)<=perimeter**2*1e-10
    if(tie ? x<u || (x===u && y<v) : d>max){start=i;max=d}
  })
  const loop=Array.from({length:points.length+1},(_,i)=>
    points[(start+(area>0?i:-i)+points.length)%points.length])
  const length=[0]
  for(let i=1;i<loop.length;i++){
    length.push(length[i-1]+Math.hypot(loop[i][0]-loop[i-1][0],loop[i][1]-loop[i-1][1]))
  }
  const xy=new Float32Array(samples*2)
  let x=0,y=0,j=0
  for(let i=0;i<samples;i++){
    const d=perimeter*i/samples
    while(length[j+1]<=d)j++
    const f=(d-length[j])/(length[j+1]-length[j])
    const [u,v]=loop[j],[a,b]=loop[j+1]
    const k=2*i
    x+=xy[k]=u+(a-u)*f
    y+=xy[k+1]=v+(b-v)*f
  }
  x/=samples
  y/=samples
  let sum=0
  for(let i=0;i<xy.length;i+=2){
    xy[i]-=x
    xy[i+1]-=y
    sum+=xy[i]**2+xy[i+1]**2
  }
  const radius=Math.sqrt(sum/samples)
  for(let i=0;i<xy.length;i++)xy[i]/=radius
  return {xy,x,y,radius}
}

// Closed-curve Procrustes alignment. Test every starting point, with the
// optimal rigid rotation for that correspondence given by atan2(cross,dot).
function align(pen,shore){
  let score=-1, a=0,b=0
  for(let start=0;start<shore.length;start+=2){
    let dot=0,cross=0,j=start
    for(let i=0;i<pen.length;i+=2){
      dot+=pen[i]*shore[j]+pen[i+1]*shore[j+1]
      cross+=pen[i+1]*shore[j]-pen[i]*shore[j+1]
      j+=2
      if(j===shore.length)j=0
    }
    const value=dot*dot+cross*cross
    if(value>score){score=value;a=dot;b=cross}
  }
  return {score,angle:Math.atan2(b,a)}
}

export function transform(points,from,to,angle){
  const scale=to.radius/from.radius
  const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale
  return points.map(([x,y])=>[
    to.x+(x-from.x)*c-(y-from.y)*s,
    to.y+(x-from.x)*s+(y-from.y)*c
  ])
}

// Scan horizontal slices to approximate the area of intersection / union.
// The even-odd fill rule matches the drawing board, including crossed lines.
function overlap(left,right){
  const events=[]
  for(const [shape,bit] of [[left,1],[right,2]]){
    for(let i=0;i<shape.length;i++){
      const [x,y]=shape[i], [u,v]=shape[(i+1)%shape.length]
      if(y!==v)events.push({x,y,lo:Math.min(y,v),hi:Math.max(y,v),slope:(u-x)/(v-y),bit})
    }
  }
  const min=Math.min(...events.map(e=>e.lo)),max=Math.max(...events.map(e=>e.hi))
  let intersection=0,union=0
  for(let i=0;i<180;i++){
    const y=min+(max-min)*(i+.5)/180
    const row=[]
    for(const edge of events){
      if(y>=edge.lo && y<edge.hi)row.push([edge.x+(y-edge.y)*edge.slope,edge.bit])
    }
    row.sort((a,b)=>a[0]-b[0])
    let fill=0,last=0
    for(const [x,bit] of row){
      if(fill===3)intersection+=x-last
      if(fill)union+=x-last
      last=x
      fill^=bit
    }
  }
  return union ? intersection/union : 0
}

export function buildIndex(lakes){
  const descriptors=lakes.map(lake=>describe(decode(lake[6])))
  return points=>{
    const pen=describe(points)
    if(!pen)return []
    const candidates=[]
    descriptors.forEach((shape,id)=>{
      if(shape)candidates.push({id,...align(pen.xy,shape.xy)})
    })
    candidates.sort((a,b)=>b.score-a.score)
    const shortlist=candidates.slice(0,40)
    for(const item of shortlist){
      const shore=decode(lakes[item.id][6])
      const fitted=transform(shore,descriptors[item.id],pen,item.angle)
      item.overlap=overlap(points,fitted)
    }
    return shortlist.sort((a,b)=>b.overlap-a.overlap).slice(0,3)
  }
}

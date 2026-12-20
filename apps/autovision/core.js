// All boxes use source canvas pixels.
export function iou(a,b) {
  const w=Math.max(0, Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))
  const h=Math.max(0, Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))
  return w*h/(a.w*a.h+b.w*b.h-w*h || 1)
}

// Highest overlap first, each index used once.
function pair(left,right,min,compatible=()=>true) {
  const edges=[], used=new Set(), matches=new Map()
  left.forEach((a,i)=>right.forEach((b,j)=>{
    const overlap=iou(a,b)
    if (compatible(a,b) && overlap>=min) edges.push({i,j,overlap})
  }))
  for (const {i,j} of edges.sort((a,b)=>b.overlap-a.overlap)) {
    if (!matches.has(i) && !used.has(j)) {
      matches.set(i,j)
      used.add(j)
    }
  }
  return matches
}

export class Tracker {
  next=1
  active=[]
  update(boxes) {
    const predicted=this.active.map(t=>({...t,x:t.x+t.dx,y:t.y+t.dy}))
    const pairs=pair(boxes,predicted,.18,(a,b)=>a.label===b.label)
    const matched=new Set(pairs.values())
    const current=boxes.map((b,i)=>{
      const t=this.active[pairs.get(i)]
      const point=[b.x+b.w/2,b.y+b.h/2]
      return {...b,id:t?.id??this.next++,missed:0,
        dx:t ? .7*(b.x-t.x)+.3*t.dx : 0, dy:t ? .7*(b.y-t.y)+.3*t.dy : 0,
        trail:[...(t?.trail??[]).slice(-14),point]}
    })
    this.active=current.concat(predicted.filter((t,i)=>!matched.has(i)&&t.missed++<2))
    return current
  }
}

export function evaluate(boxes,truth) {
  const tp=pair(boxes,truth,.5).size
  return {tp,fp:boxes.length-tp,fn:truth.length-tp}
}

export function detections(result,threshold) {
  return result.detections.flatMap(({boundingBox:b,categories:[c]})=>
    b && c && c.score>=threshold ? [{x:b.originX,y:b.originY,w:b.width,h:b.height,
      label:c.categoryName,score:c.score}] : [])
}

// Online per-pixel background distribution. Learn foreground slowly.
export class Background {
  detect(rgba,w,h,scale,sensitivity) {
    const n=w*h, mask=new Uint8Array(n)
    const initial=!this.mean
    if(initial) {
      this.mean=new Float32Array(n)
      this.variance=new Float32Array(n).fill(36)
    }
    for(let i=0;i<n;i++) {
      const k=i*4, value=.3*rgba[k]+.59*rgba[k+1]+.11*rgba[k+2]
      if(initial) this.mean[i]=value
      const delta=value-this.mean[i]
      const fg=Math.abs(delta)>(50-38*sensitivity)+1.6*Math.sqrt(this.variance[i])
      mask[i]=Number(fg)
      const rate=fg?.003:.08
      this.mean[i]+=rate*delta
      this.variance[i]+=rate*(Math.min(delta*delta,625)-this.variance[i])
    }
    const boxes=[]
    for(let i=0;i<n;i++) {
      if(!mask[i]) continue
      let l=w,r=0,t=h,b=0,count=0
      const stack=[i]
      mask[i]=0
      while(stack.length) {
        const j=stack.pop(),x=j%w,y=Math.floor(j/w)
        l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y)
        count++
        for(const k of [j-w,j+w,x>0?j-1:-1,x<w-1?j+1:-1]) {
          if(mask[k]) {mask[k]=0;stack.push(k)}
        }
      }
      if(count>=12 && count<n*.65)
        boxes.push({x:l*scale,y:t*scale,w:(r-l+1)*scale,h:(b-t+1)*scale,label:'Motion'})
    }
    return boxes.sort((a,b)=>b.w*b.h-a.w*a.h).slice(0,40)
  }
}

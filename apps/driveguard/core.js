export const eyes=[[33,160,158,133,153,144],[362,385,387,263,373,380]]
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function aperture([a,b,c,d,e,f]) {
  return (dist(b,f)+dist(c,e))/(2*dist(a,d))
}

// Pixel distances avoid distortion from normalized video aspect ratios.
export function features(points) {
  if(!points) return null
  const [l,r,n]=[points[33],points[263],points[1]]
  if(!l||!r||!n||dist(l,r)<24 || eyes.some(ids=>dist(points[ids[0]],points[ids[3]])<6)) return null
  const [left,right]=eyes.map(ids=>aperture(ids.map(i=>points[i])))
  const dx=r.x-l.x,dy=r.y-l.y, size=dx*dx+dy*dy
  // Nose displacement parallel and perpendicular to the outer eye line.
  const turn=((n.x-l.x)*dx+(n.y-l.y)*dy)/size-.5
  const nod=((n.y-l.y)*dx-(n.x-l.x)*dy)/size
  const roll=Math.atan2(dy,dx)*180/Math.PI
  return {left,right,ear:(left+right)/2,turn,nod,roll}
}

export function classify(f,base,cutoff,turnLimit) {
  if(!f) return null
  return {closed:f.ear<cutoff,turned:Math.abs(f.turn-base.turn)>turnLimit,
    turn:f.turn-base.turn,nod:f.nod-base.nod,roll:f.roll-base.roll}
}

export class WindowStats {
  history=[]
  blinks=0
  run=0
  armed=false
  update(state) {
    this.history.push(state?.closed??null)
    if(this.history.length>300) this.history.shift()
    if(!state) {
      this.run=0
      this.armed=false
    } else if(state.closed) this.run++
    else {
      if(this.armed && this.run>=1 && this.run<=5) this.blinks++
      this.armed=true
      this.run=0
    }
    const valid=this.history.filter(v=>v!==null)
    return {blinks:this.blinks,seconds:this.run/10,
      fraction:valid.length?valid.filter(Boolean).length/valid.length:null,
      coverage:valid.length/this.history.length}
  }
}

export function evaluate(prediction,truth) {
  if(!prediction) return {missing:1}
  const out={missing:0}
  for(const key of ['closed','turned']) {
    const p=prediction[key], t=truth[key]
    out[key]=p===t?(p?'tp':'tn'):(p?'fp':'fn')
  }
  return out
}

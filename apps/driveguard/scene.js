import {eyes,features,classify,WindowStats,evaluate} from './core.js'

function portrait(c,t) {
  const points=[],x=480,y=235,turn=.23*Math.sin(t*1.5)
  const gap=(t%2.5>2.2||t>7&&t<8.5)?4:24
  const oval=(x,y,w,h,color)=>{
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fillStyle=color;c.fill()
  }
  c.fillStyle='#0a1829';c.fillRect(0,0,960,540)
  c.strokeStyle='#173045'; c.lineWidth=1
  for(let i=0;i<960;i+=40){
    c.beginPath();c.moveTo(i,0);c.lineTo(i,540);c.moveTo(0,i);c.lineTo(960,i);c.stroke()
  }
  for(let i=1;i<4;i++){
    c.beginPath();c.arc(x,270,170+i*50,0,Math.PI*2);c.stroke()
  }
  oval(x,555,247,122,'#22516a')
  oval(x,410,74,85,'#387289')
  oval(x,230,163,202,'#24475d')
  oval(x,255,152,190,'#4c8997')
  oval(x,164,147,70,'#4c8997')
  oval(x-30,94,121,35,'#203d54')
  for(let j=0;j<2;j++) {
    const cx=x+(j?70:-70)+turn*85
    oval(cx,y-36,42,6,'#224359')
    oval(cx,y,40,gap*.65,'#d1f6f1')
    oval(cx,y,11,Math.min(12,gap*.63),'#112d40')
    const coords=[[-40,0],[-16,-gap/2],[16,-gap/2],[40,0],[16,gap/2],[-16,gap/2]]
    eyes[j].forEach((index,i)=>points[index]={x:cx+coords[i][0],y:y+coords[i][1]})
  }
  points[1]={x:x+turn*305,y:y+75+16*Math.sin(t*2)}
  oval(points[1].x,points[1].y,16,7,'#2d6275')
  oval(x+turn*150,367,42,5,'#214657')
  return points
}

let stats
export function restart(){stats=new WindowStats()}
export function analyze(c,file,model,t,s) {
  const points=file?model.detect(c.canvas).faceLandmarks[0]?.map(p=>({x:p.x*960,y:p.y*540})):portrait(c,t)
  const f=features(points),state=classify(f,s.base,s.threshold,s.limit)
  return {points,f,state,...stats.update(state),signal:f?.ear??null}
}
export function paint(c,r) {
  if(!r.f)return
  c.strokeStyle='#5affe1';c.fillStyle='#5affe1';c.lineWidth=2
  const line=ids=>{
    c.beginPath()
    for(const i of ids){
      const p=r.points[i]
      c.lineTo(p.x,p.y)
      c.fillRect(p.x-3,p.y-3,6,6)
    }
    c.closePath();c.stroke()
  }
  eyes.forEach(line)
  c.setLineDash([6,6]);line([33,263,1]);c.setLineDash([])
}
const pct=n=>n===null?'—':Math.round(n*100)+'%'
export function describe(r){
  const f=r.f,s=r.state
  return [s?(s.closed?'CLOSED':'OPEN'):'NO FACE',
    {'Mean EAR':f?f.ear.toFixed(3):'—','Turn offset':s?s.turn.toFixed(2):'—',
      'Closed share¹':pct(r.fraction),'Blink candidates':r.blinks},
    (s?[(s.turned?'Turned':'Centered'),'nod '+s.nod.toFixed(2),'roll '+s.roll.toFixed(1)+'°',r.seconds.toFixed(1)+' s closed'].join(' · '):'No reliable measurement.')+
    ' ¹ Last ≤30 s, '+pct(r.coverage)+' valid.']
}
export function totals(rows,ratio) {
  const scores=rows.map(r=>evaluate(r.result.state,r.truth))
  const valid=scores.filter(s=>!s.missing)
  return 'Coverage '+ratio(valid.length,rows.length)+'\n'+['closed','turned'].map(k=>{
    const [tp,fp,fn,tn]=['tp','fp','fn','tn'].map(code=>valid.filter(s=>s[k]===code).length)
    return k+'   TP '+tp+'   FP '+fp+'   FN '+fn+'   TN '+tn+'   Precision '+ratio(tp,tp+fp)+'   Recall '+ratio(tp,tp+fn)
  }).join('\n')
}

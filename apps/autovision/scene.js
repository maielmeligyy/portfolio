import {Background,Tracker,detections,evaluate} from './core.js'

function road(c,t) {
  const rect=(x,y,w,h,color,r=0)=>{
    c.fillStyle=color
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fill()
  }
  rect(0,0,960,540,'#183c41')
  for(let i=0;i<24;i++){
    const x=i*48-30,y=i%2?510:25
    for(const [r,color] of [[39,'#0f3037'],[32,'#205050'],[22,'#286358']])
      rect(x-r,y-r,r*2,r*2,color,r)
  }
  rect(0,64,960,406,'#617788')
  rect(0,78,960,378,'#263646')
  for(let y of [94,438]) rect(0,y,960,3,'#d3b978')
  for(let y of [207,327]) for(let i=0;i<960;i+=85) rect(i,y,44,4,'#718696')
  c.font='bold 23px monospace'; c.fillStyle='#546578'
  c.fillText('EAST   →',60,160);c.fillText('←   WEST',740,395)
  for(const [x,y,color] of [[70+t*66,153,'#49dfc8'],[450+t*35,269,'#f7b860'],[780-t*58,387,'#b2caff']]) {
    c.save(); c.translate(x,y)
    if(y>300)c.rotate(Math.PI)
    rect(-65,-27,136,65,'#101d2a',19)
    rect(-69,-31,138,62,color,17)
    rect(-49,-28,86,56,'#122033',10)
    rect(-31,-25,46,50,color,7)
    rect(17,-39,7,10,color,3);rect(17,29,7,10,color,3)
    for(const k of [-22,13]){
      rect(60,k,8,10,'#fcffda',4)
      rect(-69,k,7,10,'#ff6255',3)
    }
    c.restore()
  }
}

const small=document.createElement('canvas')
small.width=160; small.height=90
const ctx=small.getContext('2d',{willReadFrequently:true})
let tracker,bg
export function restart(){tracker=new Tracker();bg=new Background()}
export function analyze(c,file,model,t,settings) {
  let boxes
  if(!file) road(c,t)
  if(file&&model) boxes=detections(model.detect(c.canvas),settings.threshold)
  else {
    if(!file&&!bg.mean) {
      // An unobstructed road seeds the synthetic background.
      road(ctxScaled(),-100)
      bg.detect(ctx.getImageData(0,0,160,90).data,160,90,6,settings.threshold)
      ctx.restore()
    }
    ctx.drawImage(c.canvas,0,0,160,90)
    boxes=bg.detect(ctx.getImageData(0,0,160,90).data,160,90,6,settings.threshold)
  }
  const tracks=tracker.update(boxes)
  return {tracks,created:tracker.next-1,signal:tracks.length}
}
function ctxScaled(){
  ctx.save();ctx.scale(1/6,1/6);return ctx
}
export function paint(c,result,truth) {
  for(const b of [...result.tracks,...truth]){
    const color=b.id?'#53ffe0':'#ffbd56'
    c.strokeStyle=color;c.lineWidth=3
    c.strokeRect(b.x,b.y,b.w,b.h)
    if(!b.id)continue
    if(document.getElementById('trails').checked){
      c.beginPath()
      for(const p of b.trail)c.lineTo(...p)
      c.stroke()
    }
    const label='#'+b.id+'  '+b.label+(b.score?' '+Math.round(b.score*100)+'%':'')
    c.font='bold 18px monospace'
    const w=c.measureText(label).width+15,x=Math.max(0,Math.min(b.x,960-w)),y=Math.max(0,b.y-28)
    c.fillStyle=color;c.fillRect(x,y,w,28)
    c.fillStyle='#061626';c.fillText(label,x+6,y+20)
  }
}
export function describe(r){
  return [r.tracks.length?'TRACKING':'SCANNING',
    {'In frame':r.signal,'IDs created':r.created},
    r.tracks.map(b=>'#'+b.id+' '+b.label).join('  ·  ')||'No detections on this sample.']
}
export function totals(rows,ratio) {
  const sums={tp:0,fp:0,fn:0}
  for(const row of rows){
    const s=evaluate(row.result.tracks,row.truth)
    for(const key in sums)sums[key]+=s[key]
  }
  const {tp,fp,fn}=sums
  return 'TP '+tp+'   FP '+fp+'   FN '+fn+'   Precision '+ratio(tp,tp+fp)+'   Recall '+ratio(tp,tp+fn)
}

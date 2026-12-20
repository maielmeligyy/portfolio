// A 160 x 120 center crop. All coordinates below match the visible SVG guide.
export const regions = [[46,40,29,14],[85,40,29,14],[61,72,38,19],[69,54,22,15]]
export function luminance(rgba) {
  const gray = new Float32Array(rgba.length / 4)
  for(let i=0;i<gray.length;i++) gray[i]=(rgba[i*4]+2*rgba[i*4+1]+rgba[i*4+2])/4
  return gray
}
function patch(frame, previous, [x,y,w,h]){
  let total=0, delta=0, texture=0, residual=0
  for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++){
    const k=j*160+i
    total+=frame[k]
    delta+=frame[k]-previous[k]
  }
  const n=w*h
  for(let j=y;j<y+h;j++) for(let i=x;i<x+w;i++){
    const k=j*160+i
    texture+=Math.abs(frame[k]-total/n)
    residual+=Math.abs(frame[k]-previous[k]-delta/n)
  }
  return {texture:texture/n, change:residual/n,light:total/n}
}
export function movement(frame,previous){
  const [left,right,mouth,nose]=regions.map(r=>patch(frame,previous,r))
  const eyes=(left.change+right.change)/2
  const valid=[left,right,mouth,nose].every(p=>p.light>17&&p.light<242) &&
    mouth.texture>3 && (left.texture+right.texture)>6
  return {valid,eyes,mouth:mouth.change,motion:Math.max(0,(eyes+mouth.change)/2-nose.change*0.5)}
}
export function acoustic(samples){
  let squares=0,crossings=0
  for(let i=0;i<samples.length;i++){
    squares+=samples[i]**2
    if(i && (samples[i]>=0)!==(samples[i-1]>=0)) crossings++
  }
  return {rms:Math.sqrt(squares/samples.length),zcr:crossings/Math.max(1,samples.length-1)}
}
const clamp=x=>Math.min(100,Math.max(0,Math.round(x)))
export const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
export function trial(frames,report){
  const good=frames.filter(f=>f.valid)
  if(good.length<30 || good.length<frames.length*0.7) throw Error('Too few usable frames. Check lighting and align your eyes and mouth.')
  const avg=key=>mean(good.map(f=>f[key]))
  const motion=avg('motion'), rms=avg('rms')
  if(rms<0.00001) throw Error('No microphone signal. Check your input and try again.')
  const visual=clamp(10*motion), audio=clamp((20*Math.log10(rms)+60)*2)
  return {report,visual,audio,both:clamp((visual+audio)/2),baseline:50,eyes:avg('eyes'),mouth:avg('mouth'),rms,zcr:avg('zcr'),n:good.length}
}
export function evaluation(rows){
  if(!rows.length) return null
  const errors=key=>rows.map(r=>Math.abs(r[key]-r.report))
  const mae=key=>mean(errors(key))
  return {visual:mae('visual'),audio:mae('audio'),both:mae('both'),baseline:mae('baseline'),
    difference:mean(errors('both').map((v,i)=>v-Math.abs(rows[i].baseline-rows[i].report)))}
}
export const catalogue={
  Calm:[['An Ending (Ascent)','Brian Eno',8],['Avril 14th','Aphex Twin',21],['Sunset Lover','Petit Biscuit',49],['A Walk','Tycho',65],['Kerala','Bonobo',79]],
  Bright:[['Here Comes The Sun','The Beatles',32],['Put Your Records On','Corinne Bailey Rae',48],['Sunday Best','Surfaces',59],['Lovely Day','Bill Withers',71],['Walking On Sunshine','Katrina & The Waves',96]],
  Reflective:[['re: Stacks','Bon Iver',12],['River','Joni Mitchell',25],['Holocene','Bon Iver',41],['Space Song','Beach House',54],['Midnight City','M83',82]],
  Electric:[['Intro','The xx',37],['Instant Crush','Daft Punk',55],['Tondo','Disclosure',76],['One More Time','Daft Punk',88],['Titanium','David Guetta feat. Sia',98]]
}
export function mix(mood,energy){
  return [...catalogue[mood]].sort((a,b)=>Math.abs(a[2]-energy)-Math.abs(b[2]-energy))
}
export function link([title,artist],service){
  const q=encodeURIComponent(artist+' '+title)
  return service==='Apple Music'?'https://music.apple.com/us/search?term='+q:'https://open.spotify.com/search/'+q
}

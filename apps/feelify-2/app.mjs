import {regions,luminance,movement,acoustic,trial,evaluation,mix,link,catalogue} from './features.mjs'
const $=id=>document.getElementById(id)
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const paths=['M2 10q5 -5 10 0t10 0M2 16q5 -5 10 0t10 0','M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0','M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12Z','M14 2 4 14h7l-1 8 10-12h-7Z']
const colors=['#56ead2','#ffc379','#bda2ff','#ff849c']
let mood='Calm', rows=[]
$('wave').innerHTML=series(43,i=>'<path stroke="hsl('+(165+i*2)+' 85% 68%)" d="M0 100 C170 '+(80+i)+' 195 '+(230-i*6)+' 325 95 S480 '+(-80+9*i)+' 650 90"/>')
$('art').innerHTML=series(58,i=>'<ellipse cx="325" cy="96" rx="'+(130-i)+'" ry="'+(23+i*0.86)+'" transform="rotate('+(i*3.6)+' 325 96)"/>')
Object.keys(catalogue).forEach((name,i)=>{
  const b=document.createElement('button')
  b.innerHTML='<svg viewBox="0 0 24 24" style="color:'+colors[i]+'"><path d="'+paths[i]+'"/></svg>'+name
  b.onclick=()=>{mood=name;render()}
  $('moods').append(b)
})
function render(){
  const energy=+$('energy').value
  $('level').textContent=energy
  $('title').textContent=mood
  for(const [i,b] of [...$('moods').children].entries()){
    b.setAttribute('aria-pressed',b.textContent===mood)
    if(b.textContent===mood) $('art').parentNode.style.setProperty('--tone',colors[i])
  }
  $('tracks').replaceChildren(...mix(mood,energy).map((song,i)=>{
    const a=document.createElement('a')
    a.target='_blank';a.rel='noopener noreferrer';a.href=link(song,$('service').value)
    a.innerHTML='<span>0'+(i+1)+'</span><b style="--h:'+(song[2]*4)+'"></b><div>'+song[0]+'<span>'+song[1]+'</span></div><strong>↗</strong>'
    return a
  }))
}
$('energy').oninput=$('service').onchange=render
render()
function results(){
  const stats=evaluation(rows)
  $('data').hidden=$('clear').disabled=!stats
  $('summary').textContent=stats?rows.length+' paired · Combined MAE minus baseline MAE = '+stats.difference.toFixed(1)+' points. Negative means closer to your rating.':'No trials yet. Set your energy, then run a signal check to compare estimates.'
  const cells=r=>['visual','audio','both','baseline'].map(k=>'<td>'+r[k].toFixed(1)+'</td>').join('')
  document.querySelector('tbody').innerHTML=rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+r.report+'</td>'+cells(r)+'</tr>').join('')
  document.querySelector('tfoot').innerHTML=stats?'<tr><th colspan="2">Mean absolute error</th>'+cells(stats)+'</tr>':''
}
$('clear').onclick=()=>{rows=[];results();$('use').hidden=true;$('status').textContent='Session cleared.'}
$('use').onclick=()=>{$('energy').value=rows.at(-1).both;render();$('listen').scrollIntoView()}
results()
const video=document.querySelector('video'),canvas=document.createElement('canvas')
canvas.width=160;canvas.height=120
const ctx=canvas.getContext('2d',{willReadFrequently:true})
$('guide').innerHTML+=regions.slice(0,3).map(([x,y,w,h])=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="4"/>').join('')
let stream,audio,analyser,interval,timeout,generation=0
function finish(message){
  generation++
  clearInterval(interval);clearTimeout(timeout)
  stream?.getTracks().forEach(t=>t.stop())
  audio?.close().catch(()=>{})
  stream=audio=analyser=video.srcObject=null
  ctx.clearRect(0,0,160,120)
  $('setup').hidden=true;$('prepare').hidden=false
  $('energy').disabled=false;$('sample').disabled=true
  $('status').textContent=message
}
$('stop').onclick=()=>finish('Stopped. No sample added.')
window.addEventListener('pagehide',()=>$('stop').click())
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('setup').hidden) $('stop').click()})
$('prepare').onclick=async()=>{
  const token=++generation
  $('prepare').hidden=$('use').hidden=true;$('setup').hidden=false
  $('status').textContent='Waiting for access…'
  timeout=setTimeout(()=>finish('Setup timed out.'),60000)
  try{
    audio=new AudioContext()
    await audio.resume()
    if(token!==generation)return
    const s=await navigator.mediaDevices.getUserMedia({audio:true,video:{facingMode:'user',width:640,height:480}})
    if(token!==generation){s.getTracks().forEach(t=>t.stop());return}
    stream=s
    s.getTracks().forEach(t=>t.onended=()=>{if(token===generation)finish('Input disconnected.')})
    analyser=audio.createAnalyser()
    audio.createMediaStreamSource(s).connect(analyser)
    video.srcObject=s
    await video.play()
    if(token!==generation)return
    $('sample').disabled=false;$('status').textContent='Preview active. Setup closes after one minute.'
  }catch{if(token===generation)finish('Camera or mic unavailable. Use HTTPS or localhost and check device access. Manual mode still works.')}
}
$('sample').onclick=()=>{
  clearTimeout(timeout)
  $('sample').disabled=$('energy').disabled=true
  const frames=[],start=performance.now(),report=+$('energy').value
  const samples=new Float32Array(analyser.fftSize)
  let last
  interval=setInterval(()=>{
    try{
      const w=video.videoWidth,h=video.videoHeight,s=Math.min(w/160,h/120)
      ctx.drawImage(video,(w-s*160)/2,(h-s*120)/2,s*160,s*120,0,0,160,120)
      const frame=luminance(ctx.getImageData(0,0,160,120).data)
      analyser.getFloatTimeDomainData(samples)
      if(last)frames.push({...movement(frame,last),...acoustic(samples)})
      last=frame
      const left=6000-performance.now()+start
      $('status').textContent='Sampling · '+Math.max(0,Math.ceil(left/1000))+'s left'
      if(left>0)return
      const r=trial(frames,report)
      rows.push(r)
      finish('Activity '+r.both+'/100 · Eyes '+r.eyes.toFixed(1)+' · Mouth '+r.mouth.toFixed(1)+' · RMS '+r.rms.toFixed(4)+' · Zero crossings '+(100*r.zcr).toFixed(1)+'%')
      $('use').hidden=false;results()
    }catch(e){finish(e.message)}
  },100)
}

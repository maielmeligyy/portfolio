import {loadModel,clearModel} from './model.js'
import {analyze,describe,paint,restart,totals} from './scene.js'
const $=id=>document.getElementById(id)
const frame=document.createElement('canvas')
frame.width=960;frame.height=540
const c=frame.getContext('2d'),view=$('view'),screen=view.getContext('2d')
const plot=$('plot').getContext('2d')
let video=null,model=null,index=0,end=119,playing=false,timer,result,busy=false
let truth=[],rows=[],history=[],samples=[],base={turn:0,nod:.34,roll:0}
const settings=()=>({threshold:+$('threshold').value/100})
const say=text=>$('notice').textContent=text
const mode=()=>!video?'Synthetic demo':model?'EfficientDet':'Motion model'
function controls(){
  for(const id of ['step','play','reset','seek','threshold','mark','demo','open','load','clear','remove']) $(id).disabled=busy
  $('play').textContent=playing?'Ⅱ Pause':index===end?'Replay':'▶ Run'
  $('step').disabled=busy||index>=end
  $('mark').disabled=busy||playing||!result
  $('load').disabled=busy||!!model
  $('load').textContent=model?'ML loaded ✓':'Load local ML ↓'
  $('undo').disabled=!rows.length
  $('save').disabled=!samples.length
  view.style.cursor=playing?'default':'crosshair'
  $('remove').disabled=busy||playing||!truth.length
}
function pause(){
  playing=false
  clearTimeout(timer)
  controls()
}
function overlay(){
  screen.drawImage(frame,0,0)
  if(result)paint(screen,result,truth)
}
function chart(){
  plot.clearRect(0,0,900,78)
  plot.fillStyle='#1a3146'
  for(let i=0;i<120;i++)plot.fillRect(i*7.5,72,5,3)
  plot.fillStyle='#50d9c2'
  const max=Math.max(5,...history)
  history.forEach((v,i)=>{
    if(v!==null)plot.fillRect(i*7.5,72,5,-Math.max(3,v*68/max))
  })
}
function report(){
  const ratio=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
  $('report').textContent=rows.length+' labeled frames   ·   '+totals(rows,ratio)
  controls()
}
function resetRun(clear=false){
  restart()
  history=[]
  samples=[]
  if(clear)rows=[]
  report()
}
function draw(){
  if(video){
    const w=video.videoWidth,h=video.videoHeight,k=Math.min(960/w,540/h)
    c.fillStyle='black';c.fillRect(0,0,960,540)
    c.drawImage(video,(960-w*k)/2,(540-h*k)/2,w*k,h*k)
  }
  result=analyze(c,video,model,index/10,settings())
  const {tracks,...data}=result
  samples.push({index,...data,tracks:tracks.map(({id,label,x,y,w,h,score})=>({id,label,x,y,w,h,score}))})
  history.push(result.signal)
  if(history.length>120)history.shift()
  truth=[]
  overlay();chart()
  const [state,stats,detail]=describe(result)
  $('state').textContent=state
  $('detail').textContent=detail
  $('stats').replaceChildren(...Object.entries(stats).map(([key,value])=>{
    const box=document.createElement('div'),b=document.createElement('b')
    b.textContent=value;box.append(key,b)
    return box
  }))
  $('time').textContent=(index/10).toFixed(1)+' / '+(end/10).toFixed(1)+' s'
  $('seek').value=index
  $('source').textContent=mode()+(video?' · Local video':' · Generated traffic')
  $('value').textContent=settings().threshold.toFixed(2)
  $('label').textContent=video&&model?'Minimum confidence':'Motion sensitivity'
  controls()
}
function waitFor(v,event){
  return new Promise((resolve,reject)=>{
    const finish=e=>{
      clearTimeout(timeout)
      v.removeEventListener(event,finish)
      v.removeEventListener('error',finish)
      if(e?.type===event)resolve()
      else reject(Error('Could not decode video. Try a browser-supported MP4 or WebM.'))
    }
    const timeout=setTimeout(finish,12000)
    v.addEventListener(event,finish)
    v.addEventListener('error',finish)
  })
}
async function move(to,reset=false,clear=false){
  if(busy)return
  if(reset)pause()
  const start=performance.now()
  busy=true
  try{
    if(video&&video.currentTime!==to/10){
      const ready=waitFor(video,'seeked')
      video.currentTime=to/10
      await ready
    }
    if(reset)resetRun(clear)
    index=to
    draw()
    if(index>=end)pause()
  }catch(error){
    pause();result=null;say(error.message)
  }finally{
    busy=false;controls()
  }
  if(playing)timer=setTimeout(()=>move(index+1),Math.max(0,100-performance.now()+start))
}
function release(){
  if(video){
    URL.revokeObjectURL(video.src)
    video.removeAttribute('src');video.load();video=null
  }
}
function source(v=null){
  pause();release()
  video=v
  base={turn:0,nod:.34,roll:0}
  end=v?Math.max(0,Math.ceil(v.duration*10)-1):119
  $('seek').max=end
  busy=false
  move(0,true,true)
}
$('demo').onclick=()=>{say('');source()}
$('open').onclick=()=>{
  pause()
  
  $('file').click()
}
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  busy=true;controls()
  const v=document.createElement('video')
  v.muted=true;v.playsInline=true;v.preload='auto'
  try{
    const ready=waitFor(v,'loadeddata')
    v.src=URL.createObjectURL(file)
    await ready
    if(!Number.isFinite(v.duration)||!v.videoWidth)throw Error('A seekable video is required.')
    say('');source(v)
  }catch(error){
    URL.revokeObjectURL(v.src);say(error.message)
    busy=false;controls()
  }
}
$('play').onclick=()=>{
  if(playing)return pause()
  playing=true
  if(index===end)resetRun()
  controls()
  move(index===end?0:index+1)
}
$('step').onclick=()=>{pause();move(index+1)}
$('reset').onclick=()=>move(0,true)
$('seek').onchange=e=>move(+e.target.value,true)
$('seek').onpointerdown=pause
$('threshold').onchange=()=>move(index,true,true)
$('trails').onchange=overlay
view.style.touchAction='none'
let start
function point(e){
  const r=view.getBoundingClientRect()
  return [Math.max(0,Math.min(960,(e.clientX-r.left)*960/r.width)),
          Math.max(0,Math.min(540,(e.clientY-r.top)*540/r.height))]
}
view.onpointerdown=e=>{
  if(playing||busy||!result)return
  view.setPointerCapture(e.pointerId)
  start=point(e)
}
function box(e){
  const [x,y]=point(e),[u,v]=start
  return {x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(x-u),h:Math.abs(y-v)}
}
view.onpointermove=e=>{
  if(!start)return
  truth.push(box(e));overlay();truth.pop()
}
view.onpointercancel=()=>{start=null;overlay()}
view.onpointerup=e=>{
  if(!start)return
  const b=box(e)
  if(b.w>=5&&b.h>=5)truth.push(b)
  start=null;overlay();controls()
}
$('remove').onclick=()=>{truth.pop();overlay();controls()}
$('mark').onclick=()=>{
  rows=rows.filter(r=>r.index!==index)
  rows.push({index,result:samples.at(-1),truth:truth.slice()})
  truth=[];overlay();report()
}
$('undo').onclick=()=>{rows.pop();report()}
$('save').onclick=()=>{
  const out={mode:mode(),hz:10,width:960,height:540,settings:settings(),samples,labels:rows,metrics:$('report').textContent}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}))
  a.download='autovision-analysis.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('load').onclick=async()=>{
  pause();busy=true;controls()
  try{
    const loaded=await loadModel(say)
    model=loaded.task
    say((loaded.saved?'Model cached. ':'Session only. ')+(video?'Analysis restarted.':'Open a video to use ML.'))
  }catch(error){say('ML unavailable. Check connectivity, browser support and storage. '+error.message)}
  busy=false;controls()
  if(video&&model)move(0,true,true)
}
$('clear').onclick=async()=>{
  pause();busy=true;controls()
  try{
    await clearModel()
    model?.close();model=null
    say('Model cache cleared.')
    if(video)source()
  }catch(error){say(error.message)}
  busy=false;controls()
}
source()
navigator.serviceWorker?.register('./sw.js').catch(()=>say('Offline page cache unavailable.'))

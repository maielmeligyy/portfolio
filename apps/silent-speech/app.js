'use strict';
const el=id=>document.getElementById(id);
const pretty=name=>name.charAt(0).toUpperCase()+name.slice(1).replaceAll('_',' ');
const key='silent-speech.features.v1';
let bank=[], personal=false, active=null, download=null, attempts=[], version=0;
try {
  const data=localStorage.getItem(key);
  if(data){
    const saved=JSON.parse(data);
    if(!Array.isArray(saved)||!saved.every(valid)) throw Error();
    bank=saved;
    el('persist').checked=true;
  }
}catch{el('storage').textContent='Could not load storage. Using memory only.';}
function save(){
  try{
    if(el('persist').checked) localStorage.setItem(key,JSON.stringify(bank));
    else localStorage.removeItem(key);
    el('storage').textContent=el('persist').checked?'Features saved locally.':'Memory only.';
  }catch{el('storage').textContent='Storage unavailable. Saved data may be out of date.';}
}
function controls(){
  const busy=!!active?.take, ready=active?.ready && !busy;
  const classes=new Set(bank.map(r=>r.label)).size;
  el('connect').textContent=active&&personal?'Stop camera':'Enable camera';
  el('label').disabled=busy;
  el('record').disabled=!ready;
  el('test').disabled=!ready || classes<2 || !bank.some(r=>r.label===el('label').value);
  el('progress').hidden=!busy;
  el('clear').disabled=el('undo').disabled=busy || !bank.length;
  el('evaluate').disabled=personal && (busy || classes<2 || classes===bank.length);
  
}
function refresh(){
  version++;
  attempts=[];
  el('report').replaceChildren();
  el('counts').replaceChildren(...labels.map(label=>{
    const item=document.createElement('span');
    item.textContent=pretty(label)+' · '+bank.filter(r=>r.label===label).length;
    return item;
  }));
  controls();
}
function meters(rows){
  el('meters').replaceChildren(...rows.map(([name,f,value])=>{
    const div=document.createElement('div');
    div.innerHTML='<div class="metric"><span></span><span></span></div><div class="track"><i></i></div>';
    div.firstChild.firstChild.textContent=pretty(name);
    div.firstChild.lastChild.textContent=value;
    div.lastChild.firstChild.style.width=Math.min(100,Math.max(0,100*f))+'%';
    return div;
  }));
}
function plot(x){
  const c=el('signal'),g=c.getContext('2d'),w=c.width,h=c.height;
  g.clearRect(0,0,w,h);
  g.lineWidth=1;g.strokeStyle='#193349';
  g.beginPath();
  for(let i=0;i<w;i+=55){g.moveTo(i,0);g.lineTo(i,h);}
  for(let i=0;i<h;i+=40){g.moveTo(0,i);g.lineTo(w,i);}
  g.stroke();
  if(!x.length) return;
  const a=x.flat(),lo=Math.min(0,...a),hi=Math.max(.01,...a);
  ['#61e5cf','#97aaff','#ffbc88'].forEach((color,k)=>{
    g.strokeStyle=color; g.lineWidth=4; g.lineJoin='round';g.beginPath();
    x.forEach((row,i)=>g.lineTo(i*w/(x.length-1),h-22-(h-44)*(row[k]-lo)/(hi-lo)));
    g.stroke();
  });
}
function show(guess,truth){
  const {command,best,runnerUp,margin,ranking}=guess;
  el('method').textContent=personal?'Personal match':'Synthetic match';
  el('result').textContent=command?pretty(command):'Unsure';
  el('detail').textContent=(command?(command===truth?'Correct':'Miss'):'Close call · '+pretty(best)+' or '+pretty(runnerUp))+
    ' · Expected '+pretty(truth)+' · Margin '+Math.round(margin*100)+'% · Lower distance is closer';
  const max=ranking.at(-1)[1]||1;
  meters(ranking.map(([name,d])=>[name,1-d/max,d.toFixed(4)]));
}
function report(rows,title){
  const hits=rows.filter(([a,b])=>a===b).length;
  el('report').innerHTML='<strong></strong><div class="score"></div>';
  el('report').firstChild.textContent=title+' · '+hits+'/'+rows.length+' correct · '+rows.filter(r=>!r[1]).length+' unsure';
  for(const name of labels){
    const group=rows.filter(r=>r[0]===name);
    if(!group.length) continue;
    const line=document.createElement('span');
    line.textContent=pretty(name)+' '+group.filter(r=>r[1]===name).length+'/'+group.length;
    el('report').lastChild.append(line);
  }
}
function removeDownload(){
  if(download) URL.revokeObjectURL(download);
  download=null;
  el('download').hidden=true;
  el('download').removeAttribute('href');
}
function finish(session,make){
  if(session.closed) return;
  const take=session.take;
  session.take=null;
  try {
    const {x,blob,ext}=make();
    const row={label:take.label,x};
    if(!valid(row)) throw Error('Invalid capture. Please retry.');
    if(take.test){
      const guess=predict(bank,x);
      show(guess,row.label);
      attempts.push([row.label,guess.command]);
      report(attempts,'New tests');
    }else{
      bank.push(row);
      if(el('persist').checked) save();
      refresh();
    }
    el('status').textContent=take.test?'Test complete. See match above.':pretty(row.label)+' enrolled.';
    const link=el('download');
    link.href=download=URL.createObjectURL(blob);
    link.download=row.label.replaceAll(' ','-')+'-'+Date.now()+'.'+ext;
    link.hidden=false;
  }catch(e){el('status').textContent=e.message;}
  controls();
}
function reset(){
  el('result').textContent='Ready';
  el('detail').textContent='';
  el('method').textContent='Closest command';
  el('meters').replaceChildren();
  plot([]);
}
function stop(){
  if(active){
    active.closed=true;
    clearInterval(active.timer);
    active.stream?.getTracks().forEach(t=>t.stop());
    release(active);
    active=null;
  }
  el('source').textContent=personal?'Off':'Synthetic';
  el('status').textContent='';
  reset();
  controls();
}
function fail(session,error){
  if(session.closed) return;
  stop();
  el(personal?'status':'detail').textContent=error.name==='NotAllowedError'?
    'Access denied. Check browser permissions or try the demo.':error.message;
}
el('connect').onclick=()=>{
  if(active) return stop();
  if(!navigator.mediaDevices?.getUserMedia){
    el('status').textContent='Use HTTPS or localhost in a browser with media support.';
    return;
  }
  active={};
  el('status').textContent='Connecting…';
  controls();
  const session=active;
  openDevice(session).catch(e=>fail(session,e));
};
for(const id of ['record','test']) el(id).onclick=()=>{
  if(!active?.ready||active.take) return;
  removeDownload();
  reset();
  el('progress').value=0;
  el('status').textContent='Recording '+pretty(el('label').value)+'…';
  active.take={label:el('label').value,test:id==='test'};
  controls();
  capture(active,active.take);
};
el('label').onchange=controls;
el('persist').onchange=save;
function edit(clear){
  if(clear && !confirm('Remove all personal takes from memory and browser storage?')) return;
  if(clear) bank=[]; else bank.pop();
  removeDownload();save();refresh();reset();
  if(active) active.frozen=false;
  el('status').textContent=clear?'Library cleared.':'Last take removed.';
}
el('clear').onclick=()=>edit(true);
el('undo').onclick=()=>edit(false);
el('evaluate').onclick=async()=>{
  const current=version;
  try{
    if(personal) return report(evaluate(bank),'Leave-one-out');
    report(evaluate(synthetic('enrol'),synthetic('test')),'Synthetic tests');
  }catch(e){if(version===current) el('report').textContent=e.message;}
};
const training=synthetic('enrol'), trials=synthetic('test');
const indices=new Map();
function example(label){
  for(const b of el('choices').children) b.setAttribute('aria-pressed',b.value===label);
  const group=trials.filter(r=>r.label===label);
  const index=indices.get(label) || 0;
  const row=group[index%group.length];
  indices.set(label,index+1);
  plot(row.x);
  show(predict(training,row.x),label);
}
for(const name of labels){
  el('label').add(new Option(pretty(name),name));
  const btn=document.createElement('button');
  btn.textContent=pretty(name);
  btn.value=name;
  btn.onclick=()=>example(name);
  el('choices').append(btn);
}
el('action').onclick=()=>example(labels[Math.floor(Math.random()*labels.length)]);
function mode(live){
  stop();
  removeDownload();
  personal=live;
  el('examples').hidden=live;
  el('device').hidden=!live;
  el('personal').setAttribute('aria-pressed',live);
  el('demo').setAttribute('aria-pressed',!live);
  el('description').textContent=live?'Leave one take out and predict it from the others. Only repeated labels are scored. Unsure counts as a miss.':
    'Score all 32 held-out synthetic attempts. Margins below 15% count as unsure.';
  refresh();
  if(live) el('source').textContent='Off';
  else {
    example(labels[0]);
  }
}
el('demo').onclick=()=>mode(false);
el('personal').onclick=()=>mode(true);
window.addEventListener('pagehide',()=>{stop();removeDownload();});
mode(false);

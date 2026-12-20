const meshRoot = 'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/';
function loadMesh(){
  if (window.FaceMesh) return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const script = document.createElement('script');
    script.src = meshRoot+'face_mesh.js';
    script.crossOrigin = 'anonymous';
    script.onload = resolve;
    script.onerror = ()=>reject(Error('Cannot load MediaPipe. Check network or use the synthetic demo.'));
    document.head.append(script);
  });
}
function lipFrame(points,w,h,ctx) {
  ctx.clearRect(0,0,w,h);
  if (!points) return null;
  const xy = points.map(p=>[p.x*w,p.y*h]);
  ctx.fillStyle='#61ffcf';
  for(const i of [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146,13,14,78,308]){
    ctx.beginPath();
    ctx.arc(...xy[i], Math.max(2,w/280),0,Math.PI*2);
    ctx.fill();
  }
  return speech.frameFeatures(xy);
}
async function openDevice(session){
  await loadMesh();
  if(session.closed) return;
  const mesh = new FaceMesh({locateFile:file=>meshRoot+file});
  session.mesh=mesh;
  mesh.setOptions({maxNumFaces:1,refineLandmarks:true,minDetectionConfidence:.55,minTrackingConfidence:.55});
  const v = el('video'), canvas = el('mesh');
  mesh.onResults(r=>{
    if(session.closed) return;
    const x=lipFrame(r.multiFaceLandmarks?.[0],canvas.width,canvas.height,canvas.getContext('2d'));
    if(session.take){
      if(x) session.take.frames.push(x);
      else session.take.missed++;
    } else {
      const msg=x?'Face detected. Ready to record.':'Centre your face in the preview.';
      if(el('source').textContent!==(x?'Tracking':'Looking')){
        el('source').textContent=x?'Tracking':'Looking';
        el('status').textContent=msg;
      }
    }
    if(session.ready!==!!x){
      session.ready=!!x;
      controls();
    }
  });
  const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false});
  if(session.closed) return stream.getTracks().forEach(t=>t.stop());
  session.stream=stream;
  stream.getTracks()[0].onended=()=>fail(session,Error('Camera disconnected.'));
  v.srcObject=stream;
  await v.play();
  if(session.closed) return;
  canvas.width=v.videoWidth; canvas.height=v.videoHeight;
  el('preview').hidden=false;
  el('status').textContent='Loading landmark model…';
  let last=-1;
  async function tick(){
    if(session.closed) return;
    try {
      if(v.readyState>=2 && v.currentTime!==last){
        last=v.currentTime;
        await mesh.send({image:v});
      }
      if(!session.closed) session.raf=requestAnimationFrame(tick);
    }catch(e){fail(session,e);}
  }
  tick();
}
function capture(session,take){
  take.frames=[]; take.missed=0;
  const start=performance.now();
  session.timer=setInterval(()=>{
    const elapsed=performance.now()-start;
    el('progress').value=elapsed/2000;
    if(elapsed<2000) return;
    clearInterval(session.timer);
    finish(session,()=>{
      if(take.missed>take.frames.length/4 || elapsed>2400) throw Error('Tracking interrupted. Try again.');
      const x=extract(take.frames);
      plot(x);
      return {x,blob:new Blob([JSON.stringify({label:take.label,frames:take.frames})],{type:'application/json'}),ext:'json'};
    });
  },50);
}
function release(session){
  cancelAnimationFrame(session.raf);
  el('video').srcObject=null;
  el('preview').hidden=true;
  if(session.mesh) Promise.resolve(session.mesh.close()).catch(()=>{});
}

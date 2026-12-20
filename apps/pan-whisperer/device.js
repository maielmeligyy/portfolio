const names = ['Level','Low frequencies','High frequencies'];
function monitor(x, signal, live){
  plot(signal);
  const command=baseline(x);
  el('result').textContent=pretty(command);
  el('detail').textContent= live ? 'Live microphone · original decision tree' : 'Synthetic playback · original decision tree';
  meters(names.map((name,i)=>[name, i?x[i+1]:(x[0]+75)/75, i?Math.round(x[i+1]*100)+'%':x[0].toFixed(1)+' dB']));
}
function consume(session,block){
  if(session.closed) return;
  const rows=session.rows;
  for(let i=0;i<block.length;i+=N) rows.push(frameStats(block.subarray(i,i+N)));
  if(rows.length>94) rows.splice(0,rows.length-94);
  if(!session.frozen && rows.length>=30) monitor(clipFeatures(rows),block,true);
  const take=session.take;
  if(!take) return;
  const part=block.subarray(0,take.buffer.length-take.offset);
  take.buffer.set(part,take.offset);
  take.offset+=part.length;
  el('progress').value=take.offset/take.buffer.length;
  if(take.offset===take.buffer.length){
    clearTimeout(session.timer);
    finish(session,()=>{
      const x=extract(take.buffer);
      session.frozen=take.test;
      return {x,blob:new Blob([encodeWav(take.buffer)],{type:'audio/wav'}),ext:'wav'};
    });
  }
}
async function openDevice(session){
  session.rows=[];
  const ctx=session.ctx=new AudioContext({sampleRate:SR});
  await ctx.resume();
  if(session.closed) return;
  if(!ctx.audioWorklet || ctx.sampleRate!==SR) throw Error('This browser needs 16 kHz Web Audio and AudioWorklet.');
  await ctx.audioWorklet.addModule('./pcm.js');
  if(session.closed) return;
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
  if(session.closed) return stream.getTracks().forEach(t=>t.stop());
  session.stream=stream;
  stream.getTracks()[0].onended=()=>fail(session,Error('Microphone disconnected.'));
  const proc=session.proc=new AudioWorkletNode(ctx,'pcm');
  proc.port.onmessage=e=>consume(session,e.data);
  proc.onprocessorerror=()=>fail(session,Error('Audio processing stopped.'));
  ctx.createMediaStreamSource(stream).connect(proc).connect(ctx.destination);
  session.ready=true;
  el('source').textContent='Listening';
  el('status').textContent='Microphone ready.';
  controls();
}
function capture(session,take){
  session.frozen=false;
  take.offset=0;
  take.buffer=new Float32Array(SR*duration);
  session.timer=setTimeout(()=>fail(session,Error('No microphone signal. Reconnect and retry.')),8500);
}
function release(session){
  session.proc?.disconnect();
  session.ctx?.close().catch(()=>{});
}
async function loadClip(label){
  const response=await fetch('./demo/'+label+'.wav');
  if(!response.ok) throw Error('Cannot load synthetic sound.');
  // The four supplied files are mono PCM16 with a 44-byte header and trailing metadata.
  const bytes=new DataView(await response.arrayBuffer());
  return Float32Array.from({length:bytes.getUint32(40,true)/2},(_,i)=>bytes.getInt16(44+i*2,true)/32768);
}
async function playClip(session,label){
  const ctx=session.ctx=new AudioContext();
  await ctx.resume();
  const data=await loadClip(label);
  if(session.closed) return;
  const src=ctx.createBufferSource(), volume=ctx.createGain();
  src.buffer=ctx.createBuffer(1,data.length,SR);
  src.buffer.copyToChannel(data,0);
  // Make quiet fixtures audible without changing the input to the classifier.
  const peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),.0001);
  volume.gain.value=.22/peak;
  src.loop=true;
  src.connect(volume).connect(ctx.destination);
  const start=ctx.currentTime;
  src.start();
  const x=featuresFromSamples(data);
  function draw(){
    const offset=Math.floor(((ctx.currentTime-start)*SR)%data.length);
    monitor(x,data.subarray(offset,offset+2048),false);
  }
  draw();
  session.timer=setInterval(draw,100);
}

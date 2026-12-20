'use strict';
const audioDSP = typeof module === 'object' ? require('./panwhisperer.js') : {featuresFromSamples, treePredict, SR};
const model = typeof module === 'object' ? require('./tree.js') : TREE;
const labels = ['idle','gentle_sizzle','vigorous_sizzle','boiling'];
const duration = 5;
function extract(signal) {
  if (signal.length !== duration * audioDSP.SR || !signal.some(v => Math.abs(v) > 0.00001))
    throw Error('Missing microphone signal. Check the input and try again.');
  return audioDSP.featuresFromSamples(signal);
}
function baseline(x) { return audioDSP.treePredict(model,x); }
function predict(bank,x) {
  // Fixed per-feature scales keep dB from overwhelming spectral shares.
  const scales = [14,4,.3,.3,3];
  const ranking = labels.flatMap(label => {
    const d = bank.filter(row => row.label === label).map(row =>
      Math.hypot(...x.map((v,i) => (v-row.x[i])/scales[i]))).sort((a,b)=>a-b).slice(0,2);
    return d.length ? [[label,d.reduce((a,b)=>a+b,0)/d.length]] : [];
  }).sort((a,b)=>a[1]-b[1]);
  const margin = (ranking[1][1]-ranking[0][1])/(ranking[1][1]+1e-9);
  const best = ranking[0][0];
  return {best,runnerUp:ranking[1][0],margin,ranking,command:margin < .15 ? null : best};
}
function encodeWav(signal) {
  const view = new DataView(new ArrayBuffer(44+signal.length*2));
  function tag(offset,value) { [...value].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0))); }
  tag(0,'RIFF'); tag(8,'WAVEfmt '); tag(36,'data');
  for (const [i,n] of [[4,view.byteLength-8],[16,16],[24,16000],[28,32000],[40,signal.length*2]])
    view.setUint32(i,n,true);
  for (const [i,n] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(i,n,true);
  signal.forEach((v,i)=>view.setInt16(44+2*i,Math.max(-1,Math.min(1,v))*32767,true));
  return view.buffer;
}
function valid(row) {
  return labels.includes(row?.label) && Array.isArray(row.x) &&
    row.x.length === 5 && row.x.every(Number.isFinite);
}
function evaluate(bank, heldOut) {
  const tests = heldOut ?? bank.filter(a=>bank.some(b=>a!==b && a.label===b.label));
  return tests.map(row => {
    const train = bank.filter(b=>b!==row);
    const guess = predict(train,row.x);
    return [row.label,guess.command];
  });
}
if (typeof module !== 'undefined') module.exports = {labels,valid,extract,predict,evaluate,baseline,encodeWav};

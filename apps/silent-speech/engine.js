'use strict';
const speech = typeof module === 'object' ? require('./silentspeech.js') : { prepare, frameFeatures, Recogniser };
const samples = typeof module === 'object' ? require('./sim_data.js') : SIM;
const labels = samples.commands;
const duration = 2;
function extract(frames) {
  if (frames.length < 15 || frames.some(f => !f || f.length !== 3 || !f.every(Number.isFinite)))
    throw Error('Too few clear frames. Keep your face in view.');
  if (!frames[0].some((_, i) => {
    const values = frames.map(f => f[i]);
    return Math.max(...values) - Math.min(...values) > .012;
  })) throw Error('Little movement detected. Try mouthing the command again.');
  return speech.prepare(frames);
}
function predict(bank, x) {
  const rec = new speech.Recogniser();
  for (const row of bank) rec.enrol(row.label, row.x);
  return rec.classify(x, .15);
}
function synthetic(group) {
  return labels.flatMap(label => samples[group][label].map(seq => ({label,x:speech.prepare(seq)})));
}
function valid(row) {
  return labels.includes(row?.label) && Array.isArray(row.x) &&
    row.x.length >= 15 && row.x.length <= 150 && row.x.every(f =>
      Array.isArray(f) && f.length === 3 && f.every(Number.isFinite));
}
function evaluate(bank, heldOut) {
  const tests = heldOut ?? bank.filter(a=>bank.some(b=>a!==b && a.label===b.label));
  return tests.map(row => {
    const train = bank.filter(b=>b!==row);
    const guess = predict(train,row.x);
    return [row.label,guess.command];
  });
}
if (typeof module !== 'undefined') module.exports = {labels,valid,extract,predict,evaluate,synthetic};

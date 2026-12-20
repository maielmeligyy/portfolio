// Same maths as silentspeech/{features,dtw}.py. A test checks both give identical numbers.
const IN_UP = 13, IN_LOW = 14, IN_L = 78, IN_R = 308, OUT_UP = 0, OUT_LOW = 17, CHEEK_L = 234, CHEEK_R = 454, OUT_L = 61, OUT_R = 291;
const _d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function frameFeatures(lm) {
  const w = _d(lm[CHEEK_L], lm[CHEEK_R]) || 1e-6;
  return [_d(lm[IN_UP], lm[IN_LOW]) / w, _d(lm[IN_L], lm[IN_R]) / w, _d(lm[OUT_UP], lm[OUT_LOW]) / w];
}
function prepare(seq, rest = 3) {
  const m = [0, 0, 0]; for (let i = 0; i < rest; i++) for (let k = 0; k < 3; k++) m[k] += seq[i][k] / rest;
  return seq.map(f => f.map((v, k) => v - m[k]));
}
function dtw(a, b) {
  const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)); D[0][0] = 0;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    let s = 0; for (let k = 0; k < 3; k++) s += (a[i - 1][k] - b[j - 1][k]) ** 2;
    D[i][j] = Math.sqrt(s) + Math.min(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1]);
  }
  return D[n][m] / (n + m);
}
class Recogniser {
  constructor() { this.t = {}; }
  enrol(c, seq) { (this.t[c] = this.t[c] || []).push(seq); }
  scores(seq) {
    const out = {};
    for (const c in this.t) { const ds = this.t[c].map(x => dtw(seq, x)).sort((p, q) => p - q); const top = ds.slice(0, 2); out[c] = top.reduce((p, q) => p + q, 0) / top.length; }
    return out;
  }
  classify(seq, minMargin = 0) {
    const s = Object.entries(this.scores(seq)).sort((p, q) => p[1] - q[1]);
    const margin = s.length > 1 ? (s[1][1] - s[0][1]) / (s[1][1] + 1e-9) : 1;
    return { command: margin >= minMargin ? s[0][0] : null, best: s[0][0], runnerUp: s[1] ? s[1][0] : null, margin, ranking: s };
  }
}
if (typeof module !== 'undefined') module.exports = { frameFeatures, prepare, dtw, Recogniser };

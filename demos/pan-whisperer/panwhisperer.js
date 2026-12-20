// Same maths as panwhisperer/features.py. A test checks both give identical numbers.
const SR = 16000, N = 512;
const HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
function fft(re, im) {                       // in-place radix-2
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
}
function frameStats(f) {
  let ss = 0, peak = 0; for (let i = 0; i < N; i++) { ss += f[i] * f[i]; peak = Math.max(peak, Math.abs(f[i])); }
  const rms = Math.sqrt(ss / N) + 1e-12, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = f[i] * HANN[i]; fft(re, im);
  let tot = 0, lo = 0, hi = 0; for (let k = 0; k <= N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k], fr = k * SR / N; tot += p; if (fr < 500) lo += p; if (fr >= 2000) hi += p; }
  tot += 1e-18; return [20 * Math.log10(rms), lo / tot, hi / tot, peak / rms];
}
function clipFeatures(rows) {                // rows: array of frameStats()
  const k = rows.length, mean = c => rows.reduce((s, r) => s + r[c], 0) / k, m0 = mean(0);
  const sd = Math.sqrt(rows.reduce((s, r) => s + (r[0] - m0) ** 2, 0) / k);
  return [m0, sd, mean(1), mean(2), mean(3)];
}
function treePredict(T, x) {
  let i = 0; while (T.left[i] !== -1) i = x[T.feature[i]] <= T.threshold[i] ? T.left[i] : T.right[i];
  const v = T.value[i]; return T.classes[v.indexOf(Math.max(...v))];
}
function featuresFromSamples(y) { const rows = []; for (let i = 0; i + N <= y.length; i += N) rows.push(frameStats(y.subarray(i, i + N))); return clipFeatures(rows); }
if (typeof module !== 'undefined') module.exports = { frameStats, clipFeatures, featuresFromSamples, treePredict };

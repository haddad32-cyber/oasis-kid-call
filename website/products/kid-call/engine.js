/* Kid Call 1.0. Shared deterministic browser / Node baseline. */
(function (root) {
  'use strict';
  const rate = 8000;
  const N = 256, hop = 80;
  const defaults = Object.freeze({maxDistance: 0.55, minMargin: 0.10, maxAgeDays: 7});
  const median = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  function sample(kind, seed = 1) {
    const voices = {A: [495, 85, .63], B: [544, 50, .68], unknown: [780, -68, .53],
      strangerDev: [680, -25, .81], strangerTest: [706, -50, .76], near: [519, 72, .65],
      adult: [112, 10, .65], machinery: [66, 0, .8]};
    if (!Object.hasOwn(voices, kind) && !['silence','overlap','clipped'].includes(kind))
      throw new Error('Unknown synthetic fixture');
    let state = (seed >>> 0) || 1;
    const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
    const [base, sweep, length] = voices[kind] || voices.A;
    const shift = 1 + .031 * Math.sin(seed * 2.41);
    const duration = length + .015 * Math.cos(seed * 1.71);
    const samples = new Float32Array(Math.round((duration + .12) * rate));
    let phase = 0, other = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate - .06, u = t / duration;
      if (kind === 'silence' || u < 0 || u > 1) continue;
      const f = shift * (base + sweep * Math.sin(u * Math.PI) + 7 * Math.sin(25 * t));
      phase += 2 * Math.PI * f / rate;
      other += 2 * Math.PI * (761 - 90 * u) / rate;
      const env = Math.min(1, u * 10, (1-u) * 9);
      const h2 = kind === 'B' ? .28 : .45;
      let value = env * (.45 * Math.sin(phase) + h2 * .45 * Math.sin(2 * phase) +
        .10 * Math.sin(3 * phase)) + .003 * (2 * random() - 1);
      if (kind === 'overlap') value = value * .65 + env * .35 * Math.sin(other);
      if (kind === 'machinery') value += .26 * (2 * random() - 1);
      if (kind === 'clipped') value = Math.max(-1, Math.min(1, value * 5));
      samples[i] = value;
    }
    return {samples, rate};
  }

  // Area-average downsampling. Restrict the baseline to the common 0–4 kHz band.
  function standardize(source, sr) {
    if (sr === rate) return source;
    const step = sr / rate;
    const out = new Float32Array(Math.floor(source.length / step));
    for (let i = 0; i < out.length; i++) {
      const left = i * step, right = (i + 1) * step;
      for (let j = Math.floor(left); j < Math.ceil(right) && j < source.length; j++)
        out[i] += source[j] * (Math.min(right, j + 1) - Math.max(left, j)) / step;
    }
    return out;
  }
  function spectrum(frame) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0, j = 0; i < N; i++) {
      re[j] = frame[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / (N-1)));
      let bit = N >> 1;
      while (bit && (j & bit)) { j ^= bit; bit >>= 1; }
      j ^= bit;
    }
    for (let size = 2; size <= N; size *= 2) {
      for (let k = 0; k < size/2; k++) {
        const a = -2 * Math.PI * k / size, c = Math.cos(a), s = Math.sin(a);
        for (let i = k; i < N; i += size) {
          const j = i + size/2, x = c * re[j] - s * im[j], y = s * re[j] + c * im[j];
          re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
        }
      }
    }
    return Array.from({length:N/2}, (_,i) => (re[i] ** 2 + im[i] ** 2) / N ** 2);
  }
  function getPitch(frame) {
    const scores = [0];
    for (let lag = 1; lag <= 81; lag++) {
      let dot = 0, e1 = 0, e2 = 0;
      for (let i = lag; i < N; i++) {
        dot += frame[i] * frame[i-lag]; e1 += frame[i] ** 2; e2 += frame[i-lag] ** 2;
      }
      scores.push(dot / (Math.sqrt(e1 * e2) + 1e-12));
    }
    const peaks = [];
    for (let lag = 6; lag <= 80; lag++)
      if (scores[lag] >= scores[lag-1] && scores[lag] > scores[lag+1]) peaks.push(lag);
    const best = Math.max(0,...peaks.map(k => scores[k]));
    const k = peaks.find(i => scores[i] >= Math.max(.78, best-.05));
    if (!k) return null;
    const offset = .5 * (scores[k-1] - scores[k+1]) / (scores[k-1] - 2*scores[k] + scores[k+1]);
    return rate / (k + offset);
  }
  function analyze(source, sr) {
    const result = {usable:false,reason:'',features:null,fingerprint:null,
      spectrum:{frames:[],hzPerBin:rate/128,hopSeconds:hop/rate}};
    const reject = reason => Object.assign(result, {reason});
    if (!source || !Number.isFinite(sr) || sr < rate || source.length/sr > 10)
      return reject('Select at most 10 s of audio sampled at 8 kHz or higher.');
    if (source.length / sr < .12) return reject('Segment is shorter than 0.12 s.');
    let hash = 2166136261, clipped = 0;
    for (const x of source) {
      if (!Number.isFinite(x)) return reject('Invalid audio sample.');
      clipped += Math.abs(x) >= .985;
      hash = Math.imul(hash ^ Math.round(x * 32767), 16777619);
    }
    result.fingerprint = [sr,source.length,(hash>>>0).toString(16)].join('-');
    const data = standardize(source,sr), frames = [];
    for (let start = 0; start + N <= data.length; start += hop) {
      const frame = data.subarray ? data.subarray(start,start+N) : data.slice(start,start+N);
      const rms = Math.sqrt(frame.reduce((acc,x) => acc + x*x,0) / N);
      const bins = spectrum(frame);
      result.spectrum.frames.push(Array.from({length:64},(_,i) =>
        Math.max(-90,Math.round(10 * Math.log10(bins[2*i]+bins[2*i+1]+1e-12)))));
      frames.push({start,frame,rms,bins});
    }
    if (clipped > .005 * source.length) return reject('Clipped samples exceed 0.5%.');
    const peak = Math.max(...frames.map(f => f.rms));
    if (peak < .012) return reject('Silence or level below the bench floor.');
    const active = frames.filter(f => f.rms >= Math.max(.008,peak*.18));
    if (active.length < 8) return reject('Too few active frames.');
    let offHarmonic = 0;
    const pitches = [], energy = [0,0,0,0];
    for (const item of active) {
      const f = getPitch(item.frame);
      let total = 0, outside = 0;
      for (let k=1; k<item.bins.length; k++) {
        const hz = k*rate/N, power = item.bins[k];
        energy[hz < 650 ? 0 : hz < 1200 ? 1 : hz < 2200 ? 2 : 3] += power;
        total += power;
        const harmonic = f ? Math.max(1,Math.round(hz/f)) : 0;
        if (!f || Math.abs(hz-harmonic*f) > Math.max(65, .03*hz)) outside += power;
      }
      if (outside/total > .15) offHarmonic++;
      if (f) pitches.push({start:item.start,f});
    }
    if (pitches.length < active.length*.75 || offHarmonic > .25*active.length)
      return reject('Weak or competing pitch tracks; inspect overlap, speech or machinery.');
    const first = active[0].start, end = active.at(-1).start+N;
    const duration = (end-first)/rate;
    if (duration > 2.5 || active.length*hop/rate < duration*.65)
      return reject('Isolate one continuous call of up to 2.5 s.');
    const thirds = [[],[],[]];
    for (const p of pitches) thirds[Math.min(2,Math.floor((p.start-first)/(end-first)*3))].push(p.f);
    if (thirds.some(x => x.length === 0)) return reject('Pitch contour is incomplete.');
    const pitch = thirds.map(median);
    if (Math.min(...pitch) < 180 || Math.max(...pitch) > 1150)
      return reject('Pitch outside the prototype range (180–1150 Hz).');
    const sum = energy.reduce((a,b) => a+b,0);
    result.features = {duration,pitch,envelope:energy.map(e => e/sum)};
    return Object.assign(result,{usable:true,reason:'One sufficiently strong, periodic segment.'});
  }
  function distance(a,b) {
    const pd = a.pitch.reduce((acc,p,i) => acc + Math.abs(Math.log2(p/b.pitch[i])),0)/3;
    const ed = a.envelope.reduce((acc,v,i) => acc + Math.abs(v-b.envelope[i]),0);
    return 5*pd + 1.2*ed + 1.5*Math.abs(Math.log2(a.duration/b.duration));
  }
  function rank(analysis, templates, query, options={}) {
    const cfg = {...defaults,...options};
    const result = {status:'uncertain',candidate:null,ranking:[],margin:null,reason:''};
    const reject = reason => Object.assign(result,{reason});
    if (!analysis.usable) return reject(analysis.reason);
    if (!templates.length) return reject('Empty enrollment gallery.');
    if (!query?.sessionId || !query.recordingId || !Number.isFinite(Date.parse(query.recordedAt)))
      return reject('Missing query session, recording or timestamp.');
    if (templates.some(t => t.sessionId === query.sessionId || t.recordingId === query.recordingId))
      return reject('Enrollment shares the query session or original recording.');
    if (templates.some(t => t.analysis.fingerprint === analysis.fingerprint))
      return reject('Duplicate of an enrollment segment.');
    const groups = new Map();
    for (const t of templates) {
      const age = (Date.parse(query.recordedAt)-Date.parse(t.recordedAt))/86400000;
      if (!(age >= 0 && age <= cfg.maxAgeDays) || !t.analysis.usable || !t.kidId || !t.sessionId || !t.recordingId) continue;
      if (!groups.has(t.kidId)) groups.set(t.kidId,[]);
      groups.get(t.kidId).push(distance(analysis.features,t.analysis.features));
    }
    result.ranking = [...groups].map(([kidId,scores]) => ({kidId,distance:median(scores)}))
      .sort((a,b) => a.distance-b.distance || a.kidId.localeCompare(b.kidId));
    if (!result.ranking.length) return reject('No eligible enrollment within the age window.');
    if (result.ranking.length < 2) return reject('Need two eligible identities to measure separation.');
    const [one,two] = result.ranking;
    result.margin = two.distance - one.distance;
    if (one.distance > cfg.maxDistance) return reject('Closest template is too distant.');
    if (result.margin < cfg.minMargin) return reject('Top candidates are too close to separate.');
    return Object.assign(result,{status:'candidate',candidate:one.kidId,reason:'Distance and separation passed the bench thresholds.'});
  }
  const api = {version:'1.0.0',sample,analyze,distance,rank,defaults};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KC = api;
})(globalThis);

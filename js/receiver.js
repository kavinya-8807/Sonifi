// Receiver: microphone -> frequency detection -> bits -> text
let analyser, stream, timer, data, tickN = 0;
const hist = [];                                         // rolling frame history (last 2 s)
let st, startAt, lastStart, cap, sawData, lastData, endAt, lastEnd;

const meterEls = {};
for (const name of Object.keys(F)) {
  const l = document.createElement('span'); l.textContent = `${name} ${F[name]} Hz`;
  const tr = document.createElement('div'); tr.className = 'track';
  const f = document.createElement('div'); f.className = 'fill'; tr.appendChild(f);
  $('meters').append(l, tr); meterEls[name] = f;
}

function resetRx() { st = 'idle'; startAt = 0; lastStart = 0; cap = []; sawData = false; lastData = 0; endAt = 0; lastEnd = 0; }

let lastLv = null, lastNoise = -100;
function classify() {
  analyser.getFloatFrequencyData(data);
  const N = data.length, nyq = ctx.sampleRate / 2, lv = {};
  for (const name in F) {
    const i = Math.round(F[name] / nyq * N);
    lv[name] = Math.max(-140, data[i - 2], data[i - 1], data[i], data[i + 1], data[i + 2]);
  }
  // noise floor = median level of the 800-4000 Hz band
  const a = Math.round(800 / nyq * N), b = Math.round(4000 / nyq * N);
  const noise = Math.max(-140, Array.from(data.slice(a, b)).sort((x, y) => x - y)[(b - a) >> 1]);
  lastLv = lv; lastNoise = noise;
  if (++tickN % 3 === 0) for (const name in lv) meterEls[name].style.width = Math.max(0, Math.min(100, (lv[name] - noise) / 40 * 100)) + '%';
  const ks = Object.keys(lv).sort((x, y) => lv[y] - lv[x]);
  const res = (lv[ks[0]] > noise + 10 && lv[ks[0]] - lv[ks[1]] >= 8) ? ks[0] : null;
  if (tickN % 3 === 0) $('diag').textContent = `Hearing: ${res || 'nothing clear'} (strongest ${ks[0]}, +${(lv[ks[0]] - noise).toFixed(0)} dB over noise, margin ${(lv[ks[0]] - lv[ks[1]]).toFixed(0)} dB)`;
  return res;
}

function tick() {
  const now = performance.now(), cls = classify();
  hist.push({ t: now, c: cls || 'none', lv: lastLv });
  while (hist.length && hist[0].t < now - 2000) hist.shift();

  if (st === 'idle') {                                   // wait for a sustained START tone
    if (cls === 'START') {
      if (!startAt) startAt = now;
      lastStart = now;
      if (now - startAt >= 300) { st = 'sync'; $('rstat').textContent = 'Start signal detected…'; }
    } else if (startAt && now - lastStart > 60) startAt = 0;
    return;
  }

  if (st === 'sync') {                                   // wait for START to end, then record
    if (cls === 'START') { lastStart = now; return; }
    if (now - lastStart > 120) {
      cap = hist.filter(f => f.t >= lastStart - 500);
      st = 'rx'; sawData = false; lastData = now; endAt = 0; lastEnd = 0;
      $('rstat').textContent = 'Receiving… (recording, will decode at the end)';
    }
    return;
  }

  // st === 'rx': record frames; decode on END, data stop, or timeout
  cap.push(hist[hist.length - 1]);
  const T = bitSec() * 1000;
  if (cls === 'START' && !sawData) lastStart = now;
  if (cls === 'ZERO' || cls === 'ONE') { sawData = true; lastData = now; }
  if (cls === 'END') { if (!endAt) endAt = now; lastEnd = now; if (sawData && now - endAt >= 250) return decodeCapture(); }
  else if (endAt && now - lastEnd > 60) endAt = 0;
  if (!sawData && now - lastStart > 2500) return fail('Start signal heard, but no data tones followed.');
  if (sawData && now - lastData > 1500) return decodeCapture();
  if (now - lastStart > 600 + 34 * 8 * T + 3000) return decodeCapture();
}

function fail(msg) { $('rstat').innerHTML = `<span class="bad">${msg}</span>`; resetRx(); }

// Try many alignments of the bit grid; keep the one whose checksum passes.
function decodeCapture() {
  const T = bitSec() * 1000, n = cap.length;
  if (n < 10) return fail('Recording too short.');
  const ts = cap.map(f => f.t), last = ts[n - 1];
  const lb = x => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < x) lo = m + 1; else hi = m; } return lo; };
  const margins = (t0, maxBits) => {                    // ONE-minus-ZERO level (dB) per bit slot
    const out = [];
    for (let k = 0; k < maxBits; k++) {
      const a = t0 + k * T + .25 * T, b = t0 + k * T + .75 * T;
      if (b > last) break;
      let i = lb(a), cnt = 0, z = 0, o = 0;
      for (; i < n && ts[i] <= b; i++) { z += cap[i].lv.ZERO; o += cap[i].lv.ONE; cnt++; }
      if (cnt < 2) break;
      out.push((o - z) / cnt);
    }
    return out;
  };
  let best = null;
  for (let d = -150; d <= 450; d += 10) {
    const ms = margins(lastStart + d, 8 * 34);
    if (ms.length < 8) continue;
    const len = parseInt(ms.slice(0, 8).map(m => m > 0 ? '1' : '0').join(''), 2);
    if (len < 1 || len > 32) continue;
    const need = 8 * (len + 2);
    if (ms.length < need) continue;
    const m = ms.slice(0, need);
    const bits = m.map(x => x > 0 ? '1' : '0').join('');
    const bytes = bits.match(/.{8}/g).map(b => parseInt(b, 2));
    const sum = bytes.pop();
    const ok = (bytes.reduce((a, b) => a + b, 0) & 255) === sum;
    const mean = m.reduce((a, x) => a + Math.abs(x), 0) / m.length, min = Math.min(...m.map(Math.abs));
    if (!best || (ok && !best.ok) || (ok === best.ok && mean > best.mean)) best = { bits, bytes, ok, mean, min, d };
  }
  if (!best) {
    const peek = margins(lastStart, 16).map(x => x > 0 ? '1' : '0').join('');
    $('rbin').textContent = peek.replace(/(.{8})/g, '$1 ').trim() || '—';
    return fail(`Could not find a readable length byte at any alignment. Raise the volume or use 250 ms. (${n} frames recorded)`);
  }
  best.bytes.shift();                                    // drop length header
  $('rbin').textContent = best.bits.replace(/(.{8})/g, '$1 ').trim();
  $('rtext').textContent = new TextDecoder().decode(new Uint8Array(best.bytes)) || '—';
  const info = ` Avg bit margin ${best.mean.toFixed(0)} dB, weakest ${best.min.toFixed(0)} dB, alignment ${best.d} ms.`;
  $('rstat').innerHTML = best.ok ? `<span class="ok">Message received. Checksum OK.</span>${info}` : `<span class="bad">Checksum failed. The text may be corrupted.</span>${info}`;
  resetRx();
}

$('listen').onclick = async () => {
  if (stream) {
    clearInterval(timer); stream.getTracks().forEach(t => t.stop()); stream = null;
    $('listen').textContent = 'Start Listening'; $('rstat').textContent = 'Not listening.'; $('diag').textContent = '';
    for (const n in meterEls) meterEls[n].style.width = '0';
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
  } catch (e) {
    $('rstat').innerHTML = '<span class="bad">Microphone blocked. Allow access and open the page via http://localhost or file://.</span>';
    return;
  }
  const c = audio();
  const src = c.createMediaStreamSource(stream);
  analyser = c.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0;
  data = new Float32Array(analyser.frequencyBinCount);
  const mute = c.createGain(); mute.gain.value = 0;      // keeps the graph running without feedback
  src.connect(analyser); analyser.connect(mute); mute.connect(c.destination);
  resetRx(); $('rbin').textContent = '—'; $('rtext').textContent = '—';
  timer = setInterval(tick, 10);
  $('listen').textContent = 'Stop Listening';
  $('rstat').textContent = 'Listening for a start signal…';
};

resetRx();

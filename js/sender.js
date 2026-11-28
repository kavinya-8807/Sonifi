// Sender: text -> bits -> tones
function toBits(text) {
  const bytes = [...new TextEncoder().encode(text)];
  bytes.unshift(bytes.length);                          // length header byte
  bytes.push(bytes.reduce((a, b) => a + b, 0) & 255);   // checksum byte
  return bytes.map(b => b.toString(2).padStart(8, '0')).join('');
}

$('send').onclick = () => {
  const text = $('msg').value;
  if (!text) { $('sstat').textContent = 'Type a message first.'; return; }
  if (new TextEncoder().encode(text).length > 32) { $('sstat').textContent = 'Message too long (max 32 bytes).'; return; }
  const bits = toBits(text), T = bitSec(), VOL = 0.6;
  $('bin').textContent = bits.replace(/(.{8})/g, '$1 ').trim();

  const c = audio();
  const osc = c.createOscillator(), g = c.createGain();
  osc.connect(g); g.connect(c.destination);
  const t0 = c.currentTime + 0.4;
  let t = t0;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(VOL, t + 0.02);
  osc.frequency.setValueAtTime(F.START, t); t += 0.6;
  for (const b of bits) { osc.frequency.setValueAtTime(b === '1' ? F.ONE : F.ZERO, t); t += T; }
  osc.frequency.setValueAtTime(F.END, t); t += 0.4;
  g.gain.setValueAtTime(VOL, t - 0.02);
  g.gain.linearRampToValueAtTime(0, t);
  osc.start(t0); osc.stop(t + 0.05);

  $('send').disabled = true;
  $('sstat').textContent = `Playing… about ${(t - c.currentTime).toFixed(1)} s`;
  setTimeout(() => { $('send').disabled = false; $('sstat').textContent = 'Sent.'; }, (t - c.currentTime + 0.1) * 1000);
};

// Test tones: START, ZERO, ONE, END (3 s each, 0.5 s gap) to check the receiver meters
$('tone').onclick = () => {
  const c = audio(), osc = c.createOscillator(), g = c.createGain();
  osc.connect(g); g.connect(c.destination);
  const seq = ['START', 'ZERO', 'ONE', 'END'], D = 3, GAP = 0.5;
  let t = c.currentTime + 0.2; const t0 = t;
  g.gain.setValueAtTime(0, t);
  for (const n of seq) {
    osc.frequency.setValueAtTime(F[n], t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + 0.05);
    g.gain.setValueAtTime(0.6, t + D - 0.05); g.gain.linearRampToValueAtTime(0, t + D);
    t += D + GAP;
  }
  osc.start(t0); osc.stop(t);
  $('tone').disabled = true;
  seq.forEach((n, i) => setTimeout(() => $('sstat').textContent = `Playing ${n} ${F[n]} Hz…`, (0.2 + i * (D + GAP)) * 1000));
  setTimeout(() => { $('sstat').textContent = 'Test tones finished.'; $('tone').disabled = false; }, (t - c.currentTime + 0.1) * 1000);
};

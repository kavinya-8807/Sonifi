// Shared protocol + audio setup
// START 3200 Hz (600 ms) | bits: 0=1800 Hz, 1=2400 Hz (bit duration each) | END 1200 Hz (400 ms)
const F = { START: 3200, ZERO: 1800, ONE: 2400, END: 1200 };
const $ = id => document.getElementById(id);
const bitSec = () => +$('speed').value / 1000;

let ctx;
function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// What stands on the desktop in Saver: one picture of the room, the time and the battery. No 3D, no animation, one update a minute.
const $ = (s) => document.querySelector(s), B = window.bench, pic = $('#pic'), seen = () => { pic.hidden = !pic.naturalWidth; }; pic.onload = seen; if (pic.complete) seen();
function tick() { $('#t').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); setTimeout(tick, 60000 - (Date.now() % 60000) + 50); }
function say(m) {
  const p = m?.power; if (!p) return; const t = p.left > 0 ? `${Math.floor(p.left / 60)} h ${p.left % 60} min left` : '';
  $('#s').textContent = p.ac ? `Saver is on. Plugged in${p.percent >= 0 ? `, ${p.percent}%` : ''}` : ['Saver is on', p.percent >= 0 && `${p.percent}%`, t, p.w > 1 && `using ${p.w.toFixed(0)} W`].filter(Boolean).join(', ');
}
const go = (b, words, f) => async () => { b.disabled = true; b.textContent = words; try { await f(); } catch (e) { b.disabled = false; } };
$('#wake').onclick = go($('#wake'), 'Waking…', () => B.wakeRoom()); $('#day').onclick = go($('#day'), 'One moment…', () => B.modes('go', 'day')); $('#find').onclick = () => B.quick('find');
tick(); B?.stillUp?.(); B?.onModes?.(say); B?.modes?.('look').then(say).catch(() => {});

// Speaking instead of typing. On claude.ai it's Claude's own dictation, in a browser the browser's, and in the Windows app
// Windows voice typing in the small window. Where none of these is there, the microphone doesn't show and you type.
import { APP } from './data.js';

let claudeD = null, asked = false; const Rec = typeof window !== 'undefined' && !APP && !window.claude ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
const ready = (window.claude?.use && !APP ? window.claude.use('dictation').catch(() => null) : Promise.resolve(null)).then((d) => { claudeD = d; return !!d || !!Rec || !!APP?.dictate; });
export const canSpeak = () => ready;
export const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"></path></svg>';
let live = null; const stop = () => live?.stop();
export function mic(btn, input, { say } = {}) { // the button listens into the field; `say` hears about trouble
  btn.innerHTML = MIC; btn.hidden = true; btn.type = 'button'; if (!btn.getAttribute('aria-label')) btn.setAttribute('aria-label', 'Speak'); ready.then((ok) => { btn.hidden = !ok; });
  const put = (base, t) => { input.value = (base ? base.replace(/\s+$/, '') + ' ' : '') + t; input.dispatchEvent(new Event('input', { bubbles: true })); };
  btn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation(); if (APP?.dictate) { input.focus(); return void APP.dictate(!/quick/.test(location.pathname)); } if (live) { const mine = live.btn === btn; stop(); if (mine) return; } let base = input.value, done = ''; const off = []; const end = () => { if (live?.btn !== btn) return; live = null; off.forEach((f) => { try { f?.(); } catch (x) { /* gone */ } }); btn.classList.remove('on'); input.dispatchEvent(new Event('change', { bubbles: true })); input.focus(); }; btn.classList.add('on');
    if (claudeD) {
      live = { btn, stop: () => claudeD.stop() }; const un = (f) => off.push(typeof f === 'function' ? f : null); un(claudeD.onPartial(({ text }) => live?.btn === btn && put(base, (done + ' ' + text).trim()))); un(claudeD.onFinal(({ text }) => { if (live?.btn !== btn) return; done = (done + ' ' + text).trim(); put(base, done); })); un(claudeD.onState(({ state }) => { if (state === 'idle') end(); }));
      claudeD.start().catch((x) => { end(); if (x?.code === 'not_granted') { btn.hidden = true; say?.('The microphone is off for this page', 'You can type instead.'); } else if (x?.code !== 'dismissed') say?.('Couldn’t listen', 'Try again, or type.'); }); return;
    }
    const r = new Rec(); r.continuous = false; r.interimResults = true; r.lang = navigator.language || 'en-IN'; live = { btn, stop: () => r.stop() }; r.onresult = (q) => put(base, [...q.results].map((x) => x[0].transcript).join(' ').trim()); r.onerror = (q) => { if (q.error === 'not-allowed' && !asked) { asked = true; say?.('The microphone is off for this page', 'You can type instead.'); } }; r.onend = end; r.start();
  });
}

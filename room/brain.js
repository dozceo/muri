// Asking an AI: Claude when the page runs on claude.ai, your own Claude, Gemini or OpenRouter key elsewhere,
// and a ready-written prompt in Claude when neither is there.
import { cfg } from './data.js';

let sampleP = null;
const sample = () => (sampleP = sampleP || (window.claude?.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null)));
export const canAsk = async () => (await kind()) !== 'none';
export async function kind() { if (await sample()) return 'claude'; return cfg().aiKey ? 'key' : 'none'; }
export const claudeUrl = (prompt) => 'https://claude.ai/new?q=' + encodeURIComponent(prompt.slice(0, 6000));

const strip = (t) => t.replace(/^\s*```(?:json|js|javascript)?\s*/i, '').replace(/```\s*$/, '').trim();
const friendly = (e) => new Error({ not_granted: 'Claude isn’t allowed on this page yet. Allow it when asked, then try again.', rate_limited: 'Claude is busy right now. Try again in a minute.' }[e?.code] || e?.message || 'The AI didn’t answer.');

export async function ask(input, { system = '', json = false, onText, tools, tier } = {}) {
  const s = await sample(); const full = system ? system + '\n\n' + input : input;
  if (s) {
    try {
      if (json) return await s.json(full, tier ? { modelTier: tier } : {});
      const r = await s(full, { ...(onText ? { onText: (x) => onText(x.text) } : {}), ...(tools ? { tools } : {}), cache: false }); return r.text;
    } catch (e) { throw friendly(e); }
  }
  const c = cfg(); if (!c.aiKey) throw Object.assign(new Error('Add a Claude, Gemini or OpenRouter key in Settings, or open this in Claude.'), { code: 'no-ai' });
  let text = '';
  if (c.aiProvider === 'claude') {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': c.aiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'Content-Type': 'application/json' }, body: JSON.stringify({ model: c.aiModel || 'claude-sonnet-5-6', max_tokens: 16000, ...(system ? { system } : {}), messages: [{ role: 'user', content: input }] }) }).catch(() => { throw new Error('Claude can’t be reached. Check your internet.'); });
    const j = await r.json(); if (!r.ok) throw new Error(r.status === 401 ? 'Claude says the key is wrong. Check it in Settings.' : j.error?.message || 'Claude didn’t answer.'); text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  } else if (c.aiProvider === 'openrouter') {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + c.aiKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: c.aiModel || (tier === 'complex' ? 'google/gemini-2.5-pro' : 'google/gemini-2.5-flash'), messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: input }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'OpenRouter error'); text = j.choices?.[0]?.message?.content || '';
  } else {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${c.aiModel || (tier === 'complex' ? 'gemini-2.5-pro' : 'gemini-2.5-flash')}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.aiKey }, body: JSON.stringify({ ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents: [{ role: 'user', parts: [{ text: input }] }], ...(json ? { generationConfig: { responseMimeType: 'application/json' } } : {}) }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || 'Gemini error'); text = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  }
  if (onText) onText(text);
  if (!json) return text; const t = strip(text); try { return JSON.parse(t); } catch (e) { const m = t.match(/[{[][\s\S]*[}\]]/); if (m) return JSON.parse(m[0]); throw new Error('The answer came back broken. Try once more.'); }
}

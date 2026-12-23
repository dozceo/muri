// Live inbox feeds that need no server: Gmail through your Claude connector, when the page runs on claude.ai.
import { lsGet, lsSet } from './data.js';

let mcpP = null; const mcp = () => (mcpP = mcpP || (window.claude?.use ? window.claude.use('mcp').catch(() => null) : Promise.resolve(null)));
export async function gmailAvailable() { return !!(await mcp()); }
export const gmailOn = () => lsGet('gmail.on', false);
export const gmail = { items: [], error: '', at: 0 };

const has = (t, ...w) => w.some((x) => t.includes(x));
function sort(subject, snippet, labels) { // same rules as the inbox service
  const t = (subject + ' ' + snippet).toLowerCase(); const bulk = labels.some((l) => /PROMOTIONS|UPDATES|FORUMS|SOCIAL/.test(l));
  let mode = 'ops', kind = bulk ? 'read' : 'reply', priority = bulk ? 0 : 2;
  if (has(t, 'lead', 'quote', 'pricing', 'demo', 'meeting', 'proposal', 'follow up', 'follow-up')) mode = 'sell';
  if (has(t, 'bug', 'deploy', 'build failed', 'pull request', 'merge', 'github')) mode = 'build';
  if (has(t, 'reel', 'video', 'script', 'thumbnail', 'design')) mode = 'create';
  if (has(t, 'build failed', 'invoice due', 'action required', 'verify', 'overdue')) { kind = 'do'; priority = 2; }
  if (!bulk && has(t, 'urgent', 'asap', 'today', 'overdue')) priority = 3;
  return { mode, kind, priority };
}
const tidy = (s) => String(s || '').replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[\u034f\u200b-\u200f\u00ad\ufeff]/g, '').replace(/\s+/g, ' ').trim();
export async function loadGmail() {
  const m = await mcp(); if (!m) return [];
  try {
    const r = await m.callTool('Gmail', 'search_threads', { query: 'in:inbox newer_than:5d -category:promotions -category:social', pageSize: 20, view: 'THREAD_VIEW_SUMMARY' });
    const p = typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload || {};
    gmail.items = (p.threads || []).map((t) => {
      const x = (t.messages || [])[t.messages.length - 1] || {}; const subject = tidy(x.subject) || '(no subject)'; const snippet = tidy(x.snippet); const from = (x.addressDisplayNames || []).find((a) => a.emailAddress === x.sender)?.displayName || x.sender || '';
      const url = t.viewUrl || x.viewUrl || '';
      return { id: 'gm-' + t.id, source: 'gmail', sender: tidy(from), title: subject, body: snippet.slice(0, 180), url: /^https:\/\//.test(url) ? url : '', received_at: x.date || new Date().toISOString(), status: 'new', ...sort(subject, snippet, x.labelIds || []) };
    });
    gmail.error = ''; gmail.at = Date.now(); lsSet('gmail.on', true);
  } catch (e) { gmail.error = { server_not_connected: 'Connect Gmail to Claude first (Settings › Connectors on claude.ai).', not_granted: 'Gmail isn’t allowed on this page yet.' }[e?.code] || e?.message || 'Gmail didn’t answer.'; }
  return gmail.items;
}

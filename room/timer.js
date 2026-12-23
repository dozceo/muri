// "timer 25", "25 min", "focus 50": what the search box understands
export function parseTimer(q) { const m = q.trim().toLowerCase().match(/^(?:(timer|focus|set timer|set a timer)(?: for)?\s+)?(\d{1,2})\s*(m|min|mins|minute|minutes)?$/); if (!m || (!m[1] && !m[3])) return 0; const n = Number(m[2]); return n >= 1 && n <= 60 ? n : 0; }

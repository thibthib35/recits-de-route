// Longues phrases coupées à une virgule : la voix démarre plus vite
export function pieces(s, max = 180) {
  const out = [];
  while (s.length > max) {
    const cut = Math.max(...[', ', ' ; ', ' : ', '; '].map(x => { const i = s.lastIndexOf(x, max); return i < 50 ? -1 : i + x.length; }));
    if (cut < 0) break;
    out.push(s.slice(0, cut).trim()); s = s.slice(cut);
  }
  return [...out, s.trim()].filter(Boolean);
}

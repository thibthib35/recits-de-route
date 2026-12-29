import { sentences } from '../core.js';
// Une phrase entière par morceau : une coupure ailleurs s'entend. Seules les phrases interminables sont
// partagées, à une ponctuation forte si possible.
export function pieces(text, max = 320) {
  return sentences(text).flatMap(s => {
    const out = [];
    while (s.length > max) {
      const find = marks => Math.max(...marks.map(x => { const i = s.lastIndexOf(x, max); return i < 80 ? -1 : i + x.length; }));
      let cut = find([' ; ', '; ', ' : ']); if (cut < 0) cut = find([', ']);
      if (cut < 0) cut = s.lastIndexOf(' ', max) + 1;        // texte dicté sans ponctuation
      if (cut <= 0) break;
      out.push(s.slice(0, cut).trim()); s = s.slice(cut);
    }
    return [...out, s.trim()].filter(Boolean);
  });
}

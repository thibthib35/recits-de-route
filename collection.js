// Collection de tampons : un compteur par thème, quatre niveaux chacun.
export const BADGES = [
  { id: 'castle', icon: 'castle', name: 'Châteaux', steps: [1, 5, 15, 40] },
  { id: 'church', icon: 'church', name: 'Clochers', steps: [1, 5, 15, 40] },
  { id: 'town', icon: 'town', name: 'Villes et villages', steps: [1, 10, 30, 100] },
  { id: 'water', icon: 'water', name: 'Au fil de l’eau', steps: [1, 5, 15, 40] },
  { id: 'tree', icon: 'tree', name: 'Grand air', steps: [1, 5, 15, 40] },
  { id: 'star', icon: 'star', name: 'Curiosités', steps: [1, 10, 30, 100] },
  { id: 'sign', icon: 'sign', name: 'Noms de rues', steps: [1, 20, 60, 150] },
  { id: 'legend', icon: 'wave', name: 'Légendes', steps: [1, 5, 15, 40] },
  { id: 'quiz', icon: 'quiz', name: 'Bonnes réponses', steps: [1, 10, 30, 100] },
];
export const level = (b, n) => b.steps.filter(s => n >= s).length;
export const goal = (b, n) => b.steps.find(s => n < s) ?? null;
// Ajoute un point ; rend le tampon si un niveau vient d'être atteint
export function add(stats, id) {
  const b = BADGES.find(b => b.id === id); if (!b) return null;
  const before = level(b, stats[id] || 0);
  stats[id] = (stats[id] || 0) + 1;
  const now = level(b, stats[id]);
  return now > before ? { ...b, level: now, n: stats[id] } : null;
}
export const announceBadge = b => b.level === 1 ? `Nouveau tampon dans votre carnet : ${b.name}.` : `Tampon ${b.name}, niveau ${b.level} : vous en êtes à ${b.n} !`;

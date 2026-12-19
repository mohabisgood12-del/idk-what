export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function normalizeTurkish(input: string): string {
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost,
      );
    }
  }
  return matrix[a.length][b.length];
}

export function scoreTextMatch(queryRaw: string, candidateRaw: string, weight: number): number {
  const q = normalizeTurkish(queryRaw);
  const c = normalizeTurkish(candidateRaw);
  if (!q || !c) return 0;
  if (c === q) return Math.round(100 * weight);
  if (c.startsWith(q)) return Math.round(88 * weight);
  const words = c.split(/[\s\-/,()']+/).filter(Boolean);
  if (words.some((w) => w === q)) return Math.round(82 * weight);
  if (words.some((w) => w.startsWith(q))) return Math.round(72 * weight);
  if (c.includes(q)) return Math.round(62 * weight);

  // Bounded Levenshtein typo tolerance on words
  if (q.length >= 3) {
    const maxDist = q.length >= 6 ? 2 : 1;
    let best = Infinity;
    for (const w of words) {
      if (Math.abs(w.length - q.length) <= maxDist + 1) {
        const d = levenshtein(q, w);
        if (d < best) best = d;
      }
    }
    if (best <= maxDist) {
      return Math.round((best === 1 ? 58 : 46) * weight);
    }
    // Check full phrase similarity for short names
    if (Math.abs(c.length - q.length) <= 3 && c.length <= 28) {
      const d = levenshtein(q, c);
      if (d <= 2) return Math.round(54 * weight);
    }
  }
  return 0;
}

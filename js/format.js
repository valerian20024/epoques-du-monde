/** Formatting of texts and years. No dependencies. */

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Makes a text harmless before inserting it into HTML. */
export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** -44 → "44 av.", 800 → "800 apr.", 1492 → "1492". */
export function shortYear(year) {
  if (year < 0) return `${-year} av.`;
  return year < 1000 ? `${year || 1} apr.` : String(year);
}

/** -44 → "44 av. J.-C.", 800 → "l'an 800", 1492 → "1492". */
export function longYear(year) {
  if (year < 0) return `${-year} av. J.-C.`;
  return year < 1000 ? `l'an ${year || 1}` : String(year);
}

/** "vers 802 apr. – 1431", "1948 – aujourd'hui"… */
export function formatPeriod(era, minYear) {
  let start;
  if (era.start <= minYear) start = `avant ${-minYear} av.`;
  else {
    const bothBce = era.start < 0 && era.end < 0;
    start = (era.approximate ? "vers " : "") + (bothBce ? -era.start : shortYear(era.start));
  }
  return `${start} – ${era.ongoing ? "aujourd'hui" : shortYear(era.end)}`;
}

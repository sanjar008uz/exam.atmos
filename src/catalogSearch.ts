// Match the original database name and the translated display name. Keep IDs
// and availability untouched; search only ranks the options already offered.
export function normalizeCatalogName(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\p{M}'’‘ʻʼ`´ʹʽ]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Optimal string alignment: insertions, deletions, substitutions, and a
// neighbouring character swap each cost one edit.
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let older = previous;
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        current[j] = Math.min(current[j], older[j - 2] + 1);
    }
    older = previous;
    previous = current;
  }
  return previous[b.length];
}

function tokenScore(query: string, word: string): number {
  if (word === query) return 100;
  if (word.startsWith(query)) return 86;
  if (word.includes(query)) return 72;
  if (query.length < 3) return 0;
  const tolerance = query.length >= 6 ? 2 : 1;
  let best = Infinity;
  // Compare against the whole token and prefixes, so a partially typed name
  // with one typo remains useful without matching every unrelated word.
  for (
    let n = Math.max(3, query.length - tolerance);
    n <= Math.min(word.length, query.length + tolerance);
    n++
  ) {
    best = Math.min(best, distance(query, word.slice(0, n)));
  }
  return best <= tolerance ? 52 - best * 12 : 0;
}

function score(query: string, label: string): number {
  if (!label) return 0;
  if (label === query) return 1000;
  if (label.startsWith(query)) return 850;
  if (label.includes(query)) return 750;
  const words = label.split(" ");
  const tokens = query.split(" ");
  // Examples: TDIU, TATU, OTM acronyms formed by consecutive initials.
  if (tokens.length === 1 && query.length >= 3) {
    const initials = words.map((word) => word[0]).join("");
    if (initials === query) return 800;
    if (initials.includes(query)) return 680;
  }
  const scores = tokens.map((token) =>
    Math.max(...words.map((word) => tokenScore(token, word))),
  );
  return scores.every((n) => n > 0)
    ? scores.reduce((sum, n) => sum + n, 0) / scores.length
    : 0;
}

export function searchCatalog(
  options: readonly string[],
  query: string,
  displayName: (name: string) => string = (name) => name,
): string[] {
  const normalized = normalizeCatalogName(query).slice(0, 120);
  if (!normalized) return [...options];
  return options
    .map((value, index) => ({
      value,
      index,
      rank: Math.max(
        score(normalized, normalizeCatalogName(value)),
        score(normalized, normalizeCatalogName(displayName(value))),
      ),
    }))
    .filter(({ rank }) => rank > 0)
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map(({ value }) => value);
}

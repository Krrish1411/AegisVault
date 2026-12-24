const SEARCH_WORDS = new Set(['search', 'searchbox', 'searchbar', 'query', 'q', 'keyword', 'keywords', 'lookup']);

/** "searchInput", "site_search" and "nav-search-q" become separate words before matching. */
export function toWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export interface FieldHints {
  readonly type: string;
  readonly role: string | null;
  readonly autocomplete: string;
  readonly texts: readonly string[];
}

export function isSearchField(hints: FieldHints): boolean {
  const autocomplete = hints.autocomplete.toLowerCase();
  if (autocomplete.includes('username') || autocomplete.includes('email')) return false;
  if (hints.type === 'search' || hints.role === 'searchbox') return true;
  return hints.texts.some((text) => toWords(text).some((word) => SEARCH_WORDS.has(word)));
}

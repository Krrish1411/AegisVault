import { describe, expect, it } from 'vitest';
import { isSearchField } from './fieldMatch';

const field = (text: string, extra = {}) => ({ type: 'text', role: null, autocomplete: '', texts: [text], ...extra });

describe('isSearchField', () => {
  it.each(['q', 'searchInput', 'site_search', 'nav-search', 'Search products', 'searchQuery', 'keyword'])(
    'treats %s as a search box',
    (name) => {
      expect(isSearchField(field(name))).toBe(true);
    }
  );

  it.each(['username', 'loginEmail', 'research_id', 'user_id', 'customerNumber'])(
    'keeps %s for the username',
    (name) => {
      expect(isSearchField(field(name))).toBe(false);
    }
  );

  it('trusts autocomplete="username" over the name', () => {
    expect(isSearchField(field('search', { autocomplete: 'username' }))).toBe(false);
  });
});

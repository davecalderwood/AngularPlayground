import { normalizeId, validateMetadata, MetadataLookup } from './document-validation.utils';

describe('document validation utilities', () => {
  const lookup: MetadataLookup = {
    categories: new Map([['0', 'Special'], ['1', 'One']]),
    subcategories: new Map([['10', 'Ten'], ['20', 'Twenty']]),
    relationships: new Map([['0', new Set(['20'])], ['1', new Set(['10'])]]),
  };
  it('normalizes numbers, strings and missing values without losing zero', () => {
    expect(normalizeId(0)).toBe('0');
    expect(normalizeId(' 0 ')).toBe('0');
    expect(normalizeId('  ')).toBeNull();
    expect(() => normalizeId(NaN)).toThrow();
  });
  it('distinguishes missing, unknown, and unrelated IDs', () => {
    expect(validateMetadata('0', '20', lookup)).toEqual([]);
    expect(validateMetadata(null, null, lookup)).toEqual(['MISSING_CATEGORY', 'MISSING_SUBCATEGORY']);
    expect(validateMetadata('9', '99', lookup)).toEqual(['UNKNOWN_CATEGORY', 'UNKNOWN_SUBCATEGORY']);
    expect(validateMetadata('0', '10', lookup)).toEqual(['INVALID_RELATIONSHIP']);
    expect(validateMetadata('0', '10', lookup, true)).toEqual([]);
  });
});

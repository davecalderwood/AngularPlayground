import { DocumentDataQualityService } from './document-data-quality.service';
import { DocumentDataQualityConfig } from '../models/document-data-quality-config.model';

interface Doc { id: string | number | null; name: string; category: string | number | null; sub: string | number | null; }
interface Category { id: number; subs: number[]; }
const categories: Category[] = [{ id: 0, subs: [20] }, { id: 1, subs: [10] }];
const config: DocumentDataQualityConfig<Doc, Category, number> = {
  documentId: d => d.id, documentName: d => d.name,
  documentCategoryId: d => d.category, documentSubcategoryId: d => d.sub,
  categoryId: c => c.id, categoryName: c => `Category ${c.id}`,
  subcategories: c => c.subs, subcategoryId: s => s, subcategoryName: s => `Sub ${s}`,
};

describe('DocumentDataQualityService', () => {
  let service: DocumentDataQualityService<Doc>;
  const doc = (id: Doc['id'], category: Doc['category'], sub: Doc['sub']): Doc =>
    ({ id, name: 'Document', category, sub });
  beforeEach(() => { service = new DocumentDataQualityService<Doc>(); });

  it('requires a successfully initialized lookup', () => {
    expect(() => service.validateDocument(doc(1, 1, 10))).toThrow();
    expect(() => service.validateDocuments([])).toThrow();
    expect(() => service.initialize(categories, {
      ...config, categoryId: () => null,
    })).toThrow();
    expect(() => service.validateDocument(doc(1, 1, 10))).toThrow();
    service.initialize(categories, config);
    expect(service.validateDocuments([])).toEqual([]);
    expect(service.validateDocument(doc(1, '1', 10)).issues).toEqual([]);
    expect(service.validateDocument(doc(2, 0, '20')).issues).toEqual([]);
  });

  it('deduplicates pages, retains all issues and removes corrected documents', () => {
    const warn = spyOn(console, 'warn');
    service.initialize(categories, config);
    const bad = doc(1, null, null);
    service.validateDocuments([bad, bad, doc('1', null, null)]);
    expect(service.getInvalidCount()).toBe(1);
    expect(service.getInvalidDocumentIds()).toEqual(['1']);
    expect(service.getInvalidDocuments()[0].issues).toEqual(['MISSING_CATEGORY', 'MISSING_SUBCATEGORY']);
    expect(service.getInvalidDocuments()[0].document).not.toBe(bad);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(service.isInvalid(1)).toBeTrue();
    service.revalidateDocument(doc('1', 1, 10));
    expect(service.getInvalidCount()).toBe(0);
    expect(service.isInvalid('1')).toBeFalse();
  });

  it('handles unidentified and malformed rows without adding editable entries', () => {
    spyOn(console, 'warn');
    service.initialize(categories, config);
    const results = service.validateDocuments([null, undefined, doc(null, 9, null), doc(5, 1, 10)]);
    expect(results.map(r => r.issues)).toEqual([
      ['UNIDENTIFIED_ROW'], ['UNIDENTIFIED_ROW'], ['UNKNOWN_CATEGORY', 'MISSING_SUBCATEGORY', 'MISSING_DOCUMENT_ID'], [],
    ]);
    expect(service.getInvalidCount()).toBe(0);
    expect(service.validateDocument({} as Doc).issues).toContain('MISSING_DOCUMENT_ID');
  });

  it('supports special rules, lookup replacement and clearing without deinitializing', () => {
    service.initialize(categories, { ...config, logging: false, isValidRelationship: (cat, sub) => cat === '0' && sub === '10' });
    expect(service.validateDocument(doc(1, 0, 10)).issues).toEqual([]);
    service.validateDocument(doc(2, 1, 20));
    expect(service.getInvalidCount()).toBe(1);
    service.initialize([{ id: 1, subs: [20] }], { ...config, logging: false });
    expect(service.getInvalidCount()).toBe(0);
    service.validateDocument(doc(3, 0, 20));
    service.clear();
    expect(service.getInvalidCount()).toBe(0);
    expect(service.validateDocument(doc(4, 1, 20)).issues).toEqual([]);
  });

  it('exposes reactive counts and removes specific documents', () => {
    const counts: number[] = [];
    service.invalidCount$.subscribe(count => counts.push(count));
    service.initialize(categories, { ...config, logging: false });
    service.validateDocuments([doc(1, 1, 20), doc(2, 1, 20)]);
    service.removeDocument('1');
    service.clear();
    expect(counts).toEqual([0, 1, 2, 1, 0]);
  });
});

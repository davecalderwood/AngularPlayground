import { TestBed } from '@angular/core/testing';
import { DocumentFilterService, FilterSegment } from './document-filter.service';

describe('DocumentFilterService', () => {
  let service: DocumentFilterService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DocumentFilterService],
    });
    service = TestBed.inject(DocumentFilterService);
  });

  it('combines navigation segments and column values in the requested format', () => {
    service.setNavigationFilter([
      { categoryId: 1, subcategoryId: 17 },
    ]);
    service.setColumnFilter('wnum', ['134', '111']);

    expect(service.getFilter()).toBe(
      "WHERE ((category='1' OR category='0') AND subcategory='17') AND (wnum='134' OR wnum='111')",
    );
  });

  it('uses segment overrides without changing the saved navigation filter', () => {
    service.setNavigationFilter([
      { categoryId: 1, subcategoryId: 17 },
    ]);

    expect(service.getFilter([{ categoryId: 2, subcategoryId: 22 }])).toContain(
      "category='2'",
    );
    expect(service.getNavigationFilter()).toContain("category='1'");
  });

  it('returns an empty filter when no filters are active', () => {
    expect(service.getFilter()).toBe('');
  });

  it('ORs complete navigation conditions for multiple segments', () => {
    const segments: FilterSegment[] = [
      { categoryId: 1, subcategoryId: 17 },
      { categoryId: 2, subcategoryId: 22 },
    ];

    expect(service.buildNavigationFilter(segments)).toBe(
      "((category='1' OR category='0') AND subcategory='17') OR ((category='2' OR category='0') AND subcategory='22')",
    );
  });

  it('adds a validated section membership condition', () => {
    expect(
      service.buildNavigationFilter([
        { categoryId: 1, subcategoryId: 17, sectionId: '4' },
      ]),
    ).toBe(
      "(section_ids_jb @> '[4]'::jsonb AND (category='1' OR category='0') AND subcategory='17')",
    );
  });

  it('escapes values and deduplicates selected values', () => {
    service.setColumnFilter('wnum', ["O'Brien", "O'Brien", '']);

    expect(service.getColumnFilter()).toBe(
      "WHERE (wnum='O''Brien')",
    );
  });

  it('rejects unsupported column names', () => {
    expect(() => service.setColumnFilter('name', ['document'])).toThrowError(
      'Unsupported filter column: name',
    );
  });

  it('does not notify when an applied column filter is unchanged', () => {
    const changed = jasmine.createSpy('filterChanged');
    service.filterChanged$.subscribe(changed);

    service.setColumnFilter('status', ['Approved', 'Pending']);
    service.setColumnFilter('status', ['Approved', 'Pending']);

    expect(changed).toHaveBeenCalledTimes(1);
  });
});

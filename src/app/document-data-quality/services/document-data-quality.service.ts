import { Injectable } from '@angular/core';
import { BehaviorSubject, distinctUntilChanged, map } from 'rxjs';
import { DocumentDataQualityConfig } from '../models/document-data-quality-config.model';
import { InvalidDocument, MetadataId, ValidationResult } from '../models/document-data-quality.model';
import { MetadataLookup, normalizeId, validateMetadata } from '../utils/document-validation.utils';

@Injectable()
export class DocumentDataQualityService<TDocument = unknown> {
  private readonly invalid = new Map<string, InvalidDocument<TDocument>>();
  private readonly invalidSubject = new BehaviorSubject<InvalidDocument<TDocument>[]>([]);
  private readonly initializedSubject = new BehaviorSubject(false);
  private lookup: MetadataLookup | null = null;
  private selectors: {
    id: (document: TDocument) => MetadataId;
    name: (document: TDocument) => string;
    category: (document: TDocument) => MetadataId;
    subcategory: (document: TDocument) => MetadataId;
    relationship?: (category: string, subcategory: string, document: TDocument) => boolean;
    logging: boolean;
  } | null = null;

  readonly invalidDocuments$ = this.invalidSubject.asObservable();
  readonly invalidCount$ = this.invalidDocuments$.pipe(map(items => items.length), distinctUntilChanged());
  readonly hasIssues$ = this.invalidCount$.pipe(map(count => count > 0), distinctUntilChanged());
  readonly initialized$ = this.initializedSubject.asObservable();

  initialize<TCategory, TSubcategory>(
    categories: readonly TCategory[],
    config: DocumentDataQualityConfig<TDocument, TCategory, TSubcategory>,
  ): void {
    const lookup: MetadataLookup = { categories: new Map(), subcategories: new Map(), relationships: new Map() };
    for (const category of categories) {
      const id = normalizeId(config.categoryId(category));
      if (id === null) throw new Error('Category lookup contains a missing ID.');
      lookup.categories.set(id, config.categoryName(category));
      const relationships = lookup.relationships.get(id) ?? new Set<string>();
      for (const subcategory of config.subcategories(category)) {
        const subId = normalizeId(config.subcategoryId(subcategory));
        if (subId === null) throw new Error('Subcategory lookup contains a missing ID.');
        lookup.subcategories.set(subId, config.subcategoryName(subcategory));
        relationships.add(subId);
      }
      lookup.relationships.set(id, relationships);
    }
    this.lookup = lookup;
    this.selectors = {
      id: config.documentId, name: config.documentName,
      category: config.documentCategoryId, subcategory: config.documentSubcategoryId,
      relationship: config.isValidRelationship, logging: config.logging !== false,
    };
    this.initializedSubject.next(true);
    for (const item of [...this.invalid.values()]) this.revalidateDocument(item.document);
  }

  validateDocument(document: TDocument | null | undefined): ValidationResult<TDocument> {
    if (!this.lookup || !this.selectors) throw new Error('Document data quality lookup is not initialized.');
    if (document === null || document === undefined) {
      if (this.selectors.logging) console.warn('[Document Data Quality]', { issues: ['UNIDENTIFIED_ROW'] });
      return { document, documentId: null, categoryId: null, subcategoryId: null, issues: ['UNIDENTIFIED_ROW'] };
    }
    try {
      const documentId = normalizeId(this.selectors.id(document));
      const categoryId = normalizeId(this.selectors.category(document));
      const subcategoryId = normalizeId(this.selectors.subcategory(document));
      const allow = categoryId !== null && subcategoryId !== null &&
        !!this.selectors.relationship?.(categoryId, subcategoryId, document);
      const issues = validateMetadata(categoryId, subcategoryId, this.lookup, allow);
      if (documentId === null) issues.push('MISSING_DOCUMENT_ID');
      const result: ValidationResult<TDocument> = { document, documentId, categoryId, subcategoryId, issues };
      if (documentId === null) {
        if (this.selectors.logging) console.warn('[Document Data Quality]', { documentId, categoryId, subcategoryId, issues });
      } else if (issues.length) {
        const previous = this.invalid.get(documentId);
        const entry: InvalidDocument<TDocument> = {
          ...result, document, documentId, name: this.selectors.name(document),
          categoryName: categoryId === null ? null : this.lookup.categories.get(categoryId) ?? null,
          subcategoryName: subcategoryId === null ? null : this.lookup.subcategories.get(subcategoryId) ?? null,
        };
        this.invalid.set(documentId, entry);
        if (this.selectors.logging && (!previous || previous.categoryId !== categoryId ||
            previous.subcategoryId !== subcategoryId || previous.issues.join('|') !== issues.join('|'))) {
          console.warn('[Document Data Quality]', { documentId, categoryId, subcategoryId, issues });
        }
        this.publish();
      } else {
        this.removeDocument(documentId);
      }
      return result;
    } catch {
      console.warn('[Document Data Quality] Unable to validate malformed row. Check document selectors and ID types.');
      return { document, documentId: null, categoryId: null, subcategoryId: null, issues: ['MALFORMED_ROW'] };
    }
  }

  validateDocuments(documents: readonly (TDocument | null | undefined)[]): ValidationResult<TDocument>[] {
    if (!this.lookup) throw new Error('Document data quality lookup is not initialized.');
    return documents.map(document => this.validateDocument(document));
  }

  revalidateDocument(document: TDocument): void { this.validateDocument(document); }
  getInvalidDocuments(): InvalidDocument<TDocument>[] { return [...this.invalid.values()]; }
  getInvalidDocumentIds(): string[] { return [...this.invalid.keys()]; }
  getInvalidCount(): number { return this.invalid.size; }
  isInvalid(documentId: MetadataId): boolean {
    const id = normalizeId(documentId);
    return id !== null && this.invalid.has(id);
  }
  removeDocument(documentId: MetadataId): void {
    const id = normalizeId(documentId);
    if (id !== null && this.invalid.delete(id)) this.publish();
  }
  clear(): void { this.invalid.clear(); this.publish(); }
  private publish(): void { this.invalidSubject.next(this.getInvalidDocuments()); }
}

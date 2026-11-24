import { MetadataId, ValidationIssue } from '../models/document-data-quality.model';

export interface MetadataLookup {
  categories: Map<string, string>;
  subcategories: Map<string, string>;
  relationships: Map<string, Set<string>>;
}

export function normalizeId(id: MetadataId): string | null {
  if (id === null || id === undefined) return null;
  if (typeof id !== 'string' && (typeof id !== 'number' || !Number.isFinite(id))) {
    throw new Error('Metadata IDs must be strings or finite numbers.');
  }
  const value = String(id).trim();
  return value === '' ? null : value;
}

export function validateMetadata(
  categoryId: string | null,
  subcategoryId: string | null,
  lookup: MetadataLookup,
  allowRelationship = false,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (categoryId === null) issues.push('MISSING_CATEGORY');
  else if (!lookup.categories.has(categoryId)) issues.push('UNKNOWN_CATEGORY');
  if (subcategoryId === null) issues.push('MISSING_SUBCATEGORY');
  else if (!lookup.subcategories.has(subcategoryId)) issues.push('UNKNOWN_SUBCATEGORY');
  if (categoryId !== null && subcategoryId !== null &&
      lookup.categories.has(categoryId) && lookup.subcategories.has(subcategoryId) &&
      !lookup.relationships.get(categoryId)?.has(subcategoryId) && !allowRelationship) {
    issues.push('INVALID_RELATIONSHIP');
  }
  return issues;
}

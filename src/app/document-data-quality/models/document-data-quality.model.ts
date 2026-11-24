export type MetadataId = string | number | null | undefined;

export type ValidationIssue =
  | 'MISSING_CATEGORY'
  | 'MISSING_SUBCATEGORY'
  | 'UNKNOWN_CATEGORY'
  | 'UNKNOWN_SUBCATEGORY'
  | 'INVALID_RELATIONSHIP'
  | 'MISSING_DOCUMENT_ID'
  | 'UNIDENTIFIED_ROW'
  | 'MALFORMED_ROW';

export interface ValidationResult<T> {
  document: T | null | undefined;
  documentId: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  issues: ValidationIssue[];
}

export interface InvalidDocument<T> extends ValidationResult<T> {
  document: T;
  documentId: string;
  name: string;
  categoryName: string | null;
  subcategoryName: string | null;
}

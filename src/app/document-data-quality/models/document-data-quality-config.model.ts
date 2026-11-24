import { MetadataId } from './document-data-quality.model';

export interface DocumentDataQualityConfig<TDocument, TCategory, TSubcategory> {
  documentId: (document: TDocument) => MetadataId;
  documentName: (document: TDocument) => string;
  documentCategoryId: (document: TDocument) => MetadataId;
  documentSubcategoryId: (document: TDocument) => MetadataId;
  categoryId: (category: TCategory) => MetadataId;
  categoryName: (category: TCategory) => string;
  subcategories: (category: TCategory) => readonly TSubcategory[];
  subcategoryId: (subcategory: TSubcategory) => MetadataId;
  subcategoryName: (subcategory: TSubcategory) => string;
  isValidRelationship?: (categoryId: string, subcategoryId: string, document: TDocument) => boolean;
  logging?: boolean;
}

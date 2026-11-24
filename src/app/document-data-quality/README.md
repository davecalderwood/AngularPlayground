# Document Data Quality

This standalone Angular 16+ feature validates document category and subcategory metadata against an authoritative lookup. It keeps the original objects, reports unique invalid documents in a warning panel, and emits the selected object for your existing editor. It has no application-specific or AG Grid imports and adds no dependencies.

**Coverage is incremental:** the indicator represents only rows passed to the service, not every result in a search job. Missing-ID and null rows are reported in validation results and the console, but cannot appear as editable documents.

## Folder

```text
document-data-quality/
  components/data-quality-indicator/  # standalone overlay
  models/                            # selectors and result types
  services/                          # scoped reactive state
  utils/                             # normalization and validation
  index.ts                           # public exports
  README.md
```

## Install in another Angular 16 project

1. Copy the entire `document-data-quality` folder into your application's source tree.
2. Ensure Angular Material, Angular CDK, RxJS, a Material theme, and Material icons are available in the target application. Configure Angular animations as appropriate for the app. No other packages are needed.
3. Import `DataQualityIndicatorComponent` in your standalone search component (or in an NgModule's `imports`).
4. Provide `DocumentDataQualityService` on **each search component**, not globally, to isolate search state. The indicator must be a descendant of that provider.
5. Adapt the selectors below to your API models, initialize only after the authoritative lookup succeeds, and validate fetched pages. The category lookup must contain every valid category and subcategory, not just groups present in the current page or search.
6. Connect the output to the existing editor and revalidate only after a successful save. Use your normal persistence and cache update/invalidation mechanisms.

## Minimal integration

For example, given documents `{id, name, categoryId, subcategoryId}` and lookup categories `{id, name, subcategories: [{id, name}]}`:

```ts
import { Component } from '@angular/core';
import { DataQualityIndicatorComponent, DocumentDataQualityService } from './document-data-quality';

@Component({
  standalone: true,
  imports: [DataQualityIndicatorComponent],
  providers: [DocumentDataQualityService],
  templateUrl: './search.component.html'
})
export class SearchComponent {
  constructor(readonly quality: DocumentDataQualityService<Document>) {}

  // Call after the lookup API succeeds, before validating any rows.
  initializeQuality(categories: readonly Category[]): void {
    this.quality.initialize(categories, {
      documentId: doc => doc.id,
      documentName: doc => doc.name,
      documentCategoryId: doc => doc.categoryId,
      documentSubcategoryId: doc => doc.subcategoryId,
      categoryId: category => category.id,
      categoryName: category => category.name,
      subcategories: category => category.subcategories,
      subcategoryId: subcategory => subcategory.id,
      subcategoryName: subcategory => subcategory.name,
      logging: false, // enable for development if appropriate
      // Optional: permit an additional relationship between known IDs.
      isValidRelationship: (categoryId, subcategoryId, doc) =>
        categoryId === '0' && subcategoryId === 'special' && doc.allowSpecial
    });
  }

  startNewSearch(): void {
    this.quality.clear();
    // Continue the existing search flow.
  }

  onPageLoaded(docs: Document[]): void {
    this.quality.validateDocuments(docs); // optionally guard on All Documents selection
    this.rowData = docs;                  // existing assignment, unchanged
  }

  openEditDocument(value: unknown): void {
    // Check/narrow the event to your Document type at this boundary.
    if (!isDocument(value)) return;
    this.existingEditor.open(value).afterClosed().subscribe(saved => {
      if (saved) {
        // Update/invalidate your normal document caches as your app requires.
        this.quality.revalidateDocument(saved);
      }
    });
  }
}
```

`Document`, `Category`, `isDocument`, `existingEditor`, and `rowData` are placeholders for your application's own types and members. The output is `unknown` because the standalone indicator does not import your model. Use your application's type guard. The selector adapters work with any nested or flat lookup; for a flat list, group related subcategories in the consumer before initialization, or return the corresponding items from `subcategories`.

```html
<app-data-quality-indicator (editDocument)="openEditDocument($event)">
</app-data-quality-indicator>
```

The component emits the original object and closes the panel. Opening or cancelling an editor does not remove a warning.

## API and behavior

- `initialize(categories, config)` builds category, subcategory and relationship maps. An invalid lookup throws and does not replace an earlier successful initialization. Empty lookups are allowed if authoritative.
- `validateDocument(document)` and `validateDocuments(documents)` return results and update state. Calling either before initialization throws. Null/undefined rows and rows without IDs are not tracked as editable documents. Bad selector input is reported as `MALFORMED_ROW` without blocking other rows.
- `getInvalidDocuments()`, `getInvalidDocumentIds()`, `getInvalidCount()`, `isInvalid(id)`, `revalidateDocument(document)`, `removeDocument(id)`, and `clear()` operate on the per-instance ID map. `clear()` retains the lookup.
- `invalidDocuments$`, `invalidCount$`, `hasIssues$`, and `initialized$` are observable state. Multiple issues count once per document. Repeated IDs update the object; a corrected row removes the old entry.
- IDs are trimmed strings; finite numbers and equivalent strings normalize identically, including zero. Blank strings, null and undefined are missing. Invalid ID types or selector failures are reported as malformed rows.
- `isValidRelationship` can allow additional relationships between IDs present in the lookup; add special categories such as `0` to the authoritative lookup. It does not turn unknown IDs into known IDs.
- Reinitialization revalidates currently tracked invalid documents. Previously valid documents are not retained, so revalidate loaded pages after a lookup change to find newly invalid rows.
- Logging defaults to enabled. Set `logging: false` in production. Warnings include IDs and issue codes, never document objects. Unchanged issues are not repeatedly logged; unidentified rows cannot be deduplicated.

## Optional AG Grid highlighting

In the consuming application only:

```ts
rowClassRules = {
  'invalid-document-row': (params: RowClassParams<Document>) =>
    !!params.data && this.quality.isInvalid(params.data.id)
};
// Subscribe with your component's normal teardown strategy:
this.quality.invalidDocuments$.subscribe(() => this.gridApi?.redrawRows());
```

```scss
.ag-theme-alpine .invalid-document-row { background-color: #fff5d6; }
```

Register the rules on the grid, retain its API from `gridReady`, and unsubscribe on destroy. Refresh/redraw rows after validation, including after edits; the feature does not manipulate the grid.

## Future backend

A future endpoint such as `GET /search-jobs/{jobId}/invalid-documents?offset=0&limit=100` could return `{ items: Document[], offset, limit, totalInvalidCount }`, with a stable order and a search/lookup version. Feed each returned `items` page to `validateDocuments` after initialization; ID-based upserts deduplicate local and backend discoveries. Keep `totalInvalidCount`, the job ID, and a backend-completeness flag separately in the consuming app, and mark the set complete only after all pages for the same job/version are received. The indicator count is the currently tracked, locally validated unique set, **not** the backend total; mismatched backend rules require an explicit adapter or a separate backend state. Discard stale responses when searches change. No backend endpoint is required today.

## Troubleshooting

- **No warning:** initialize the authoritative lookup first, then validate each loaded page. Confirm the selected IDs and their relationships.
- **Unexpected unknown IDs:** ensure numeric/string representations and whitespace match, and the lookup includes all valid values.
- **Warning persists after save:** pass the saved document to `revalidateDocument`, and update or invalidate stale caches so old rows do not reintroduce the warning.
- **No popup or icons:** include a Material theme, icon font/registry, CDK overlay styles (normally included by the Material theme), and animation providers.
- **Instances share warnings:** provide the service on each search component rather than at the root.
- **Missing rows:** inspect console warnings and returned `ValidationResult`s for missing IDs, null rows or malformed selector values. Such rows cannot safely be edited by ID.

The playground's v2 route uses a simulated lookup, mapper fields and demo editor because it has no authoritative lookup API or existing edit window. Five Benefits rows intentionally have missing, unknown or mismatched mappings. Other tree/grouping fields remain unchanged.

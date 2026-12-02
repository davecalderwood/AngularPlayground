# Document Filter System

A compact, reusable filtering system for Angular applications with AG Grid that separates navigation-based filtering from column-based filtering.

## Overview

The Document Filter System provides:

- **Centralized filter management** via `DocumentFilterService`
- **Reusable AG Grid column filter component** with checkbox dropdowns
- **Combined filter logic** that merges navigation and column filters
- **Distinct value retrieval** from the backend for filter dropdowns
- **Reactive filter updates** using RxJS BehaviorSubject

## Files

- `document-filter.service.ts` - Core filtering service
- `document-column-filter.component.ts` - Reusable AG Grid filter component
- `column-filter-config.ts` - Configuration helper
- `README.md` - This file

## Quick Start

### 1. Register Filterable Columns

In your component initialization:

```typescript
constructor(private documentFilterService: DocumentFilterService) {
  // These columns are already registered by default:
  // 'name', 'type', 'status', 'author', 'created_date', 'wcn'
  
  // Add custom columns if needed:
  this.documentFilterService.registerFilterableColumn('custom_column');
}
```

### 2. Add Filter to AG Grid Columns

Using the helper function:

```typescript
import { createColumnFilterConfig } from './document-filter/column-filter-config';

columnDefs: ColDef[] = [
  {
    field: 'wcn',
    headerName: 'WCN',
    sortable: true,
    ...createColumnFilterConfig('wcn', 'WCN', this.currentJobId)
  },
  {
    field: 'status',
    headerName: 'Status',
    sortable: true,
    ...createColumnFilterConfig('status', 'Status', this.currentJobId)
  }
];
```

Or manually:

```typescript
{
  field: 'wcn',
  headerName: 'WCN',
  filter: DocumentColumnFilterComponent,
  filterParams: {
    column: 'wcn',
    displayName: 'WCN',
    jobId: this.currentJobId
  }
}
```

### 3. Set Navigation Filter

When a navigation node is selected:

```typescript
onNavigationNodeSelected(node: DocumentTreeNode): void {
  const navigationFilter = this.buildNavigationFilter(node);
  this.documentFilterService.setNavigationFilter(navigationFilter);
  this.loadDocuments();
}

private buildNavigationFilter(node: DocumentTreeNode): string {
  // Build WHERE clause from node's path
  // Example: "WHERE (category = '1' OR category = '0') AND subcategory = '17'"
  return `WHERE ...`;
}
```

### 4. Build Combined Filter

When fetching documents:

```typescript
const combinedFilter = this.documentFilterService.getCombinedFilter();
// Or with a navigation filter override for multi-segment pages:
const combinedFilter = this.documentFilterService.getCombinedFilter(segmentFilter);

const request: QueryTableRequest = {
  offset: 0,
  page_size: 50,
  filter_by: combinedFilter,
  order_by: 'name ASC'
};

this.documentDataService.getDocuments(jobId, request).subscribe(...);
```

### 5. Listen to Filter Changes

React to filter changes:

```typescript
this.documentFilterService.getColumnFiltersChanged().subscribe(filters => {
  console.log('Column filters changed:', filters);
  this.reloadDocuments();
  this.reloadCategoryCounts();
});
```

### 6. Clear Filters

```typescript
// Reset a single column filter
this.documentFilterService.resetColumnFilter('wcn');

// Clear all column filters
this.documentFilterService.clearAllColumnFilters();

// Set navigation filter to empty (All Documents)
this.documentFilterService.setNavigationFilter('');
```

## API Reference

### DocumentFilterService

#### Navigation Filter Management

```typescript
setNavigationFilter(filter: string): void
```
Set the filter from the currently selected navigation node. Example:
```typescript
this.documentFilterService.setNavigationFilter("WHERE category = '1' AND subcategory = '17'");
```

```typescript
getNavigationFilter(): string
```
Get the current navigation filter.

#### Column Filter Management

```typescript
setColumnFilter(column: string, values: string[]): void
```
Apply a filter to a column. Multiple values use OR logic.

```typescript
getColumnFilterValues(column: string): string[]
```
Get the currently applied filter values for a column.

```typescript
resetColumnFilter(column: string): void
```
Remove the filter for a single column.

```typescript
clearAllColumnFilters(): void
```
Remove all column filters. Navigation filter is preserved.

```typescript
getColumnFiltersChanged(): Observable<Map<string, string[]>>
```
Observable that emits whenever column filters change.

#### Filter Combination

```typescript
getCombinedFilter(navigationFilterOverride?: string): string
```
Get the complete filter string combining navigation and column filters. Returns empty string if no filters are active.

Supports navigation filter override for multi-segment pages:
```typescript
// Get combined filter with specific segment's navigation filter
const segmentFilter = this.buildSegmentFilter(segment);
const combinedFilter = this.documentFilterService.getCombinedFilter(segmentFilter);
```

#### Distinct Value Retrieval

```typescript
getDistinctValues(jobId: string, column: string): Observable<string[]>
```
Retrieve all distinct values for a column from the entire search result set. Called by the filter dropdown component.

#### Status Methods

```typescript
hasActiveFilters(): boolean
```
Check if any filters (navigation or column) are active.

```typescript
hasActiveColumnFilters(): boolean
```
Check if any column filters are active.

#### Filterable Column Management

```typescript
registerFilterableColumn(column: string): void
```
Register a column as filterable.

```typescript
isFilterable(column: string): boolean
```
Check if a column is filterable.

```typescript
getFilterableColumns(): string[]
```
Get all registered filterable columns.

#### Debugging

```typescript
getFilterState(): FilterState
```
Get the complete filter state (navigation + column filters).

```typescript
getDebugString(): string
```
Get a human-readable debug string of all active filters.

### DocumentColumnFilterComponent

An AG Grid filter component that provides:

- Search input to filter available values
- Scrollable checkbox list (supports hundreds of values)
- Select All checkbox
- Selected value count display
- Apply and Reset buttons
- Loading indicator
- Error state handling
- Active filter visual indicator
- Draft state (changes don't apply until "Apply" clicked)
- Reopening restores applied selections

#### Filter Params

```typescript
interface DocumentFilterParams extends IFilterParams {
  column: string;           // Backend column name
  displayName: string;      // User-friendly column name
  jobId?: string;           // Document search job ID
}
```

#### Behavior

**Selecting checkboxes**: Only modifies temporary draft state. Changes are not committed until "Apply" is clicked.

**Clicking Apply**: Commits filter to DocumentFilterService and closes dropdown. If all available values are selected, the filter is removed.

**Clicking Reset**: Removes the filter, unchecks all items, and closes dropdown. Other column filters are preserved.

**Reopening dropdown**: Restores the previously applied selections.

## Filter Logic Examples

### Single column filter
```
WHERE wcn IN ('0123', '0456', '0789')
```

### Multiple column filters (AND logic)
```
WHERE wcn IN ('0123', '0456') AND status IN ('Approved', 'Pending')
```

### Navigation + column filters
```
WHERE ((category = '1' OR category = '0') AND subcategory = '17') 
  AND wcn IN ('0123', '0456')
  AND status IN ('Approved', 'Pending')
```

### No filters
Empty string (backend should return all documents)

## Integration with Existing Systems

### Document Tree Datasource

Update `document-tree-datasource.factory.ts`:

```typescript
private buildDocumentFilterBy(
  node: DocumentTreeNode,
  config: DocumentTreeConfiguration
): string {
  const navigationFilter = this.buildNavigationFilter(node, config);
  
  // Use DocumentFilterService to combine with column filters
  return this.documentFilterService.getCombinedFilter(navigationFilter);
}

private buildNavigationFilter(
  node: DocumentTreeNode,
  config: DocumentTreeConfiguration
): string {
  // Build the navigation filter from node's path
  const filters: string[] = [];
  
  for (const [key, value] of Object.entries(node.pathValues)) {
    const levelDef = config.levels.find(l => l.key === key);
    if (levelDef && levelDef.backendColumn) {
      filters.push(`${levelDef.backendColumn} = '${this.escapeSqlValue(value)}'`);
    }
  }
  
  return `WHERE ${filters.join(' AND ')}`;
}
```

### Category Counts Updates

When column filters change, request updated category counts:

```typescript
this.documentFilterService.getColumnFiltersChanged().subscribe(filters => {
  // Get column-only filter (exclude navigation)
  const columnFilter = this.documentFilterService.getColumnOnlyFilter();
  
  // Request category counts with column filter
  this.documentJobService.getCategoryCounts(
    this.currentJobId,
    columnFilter
  ).subscribe(response => {
    // Rebuild navigation tree with updated counts
    this.applySummaryToGrid(response);
  });
});
```

**Backend Enhancement Required:**
The backend `getCategoryCounts` endpoint needs to accept an optional `filter_by` parameter:

```typescript
// New signature
getCategoryCounts(jobId: string, columnFilter?: string): Observable<DocumentCategoryCountsResponse> {
  const request = {
    filter_by: columnFilter || ''
  };
  return this.http.post(`/api/${jobId}/category-counts`, request);
}
```

## Backend Requirements

### 1. Distinct Values Endpoint (Required)

**Endpoint:** `POST /api/{jobId}/distinct-values`

**Request:**
```json
{
  "column": "wcn"
}
```

**Response:**
```json
{
  "values": [
    "0123",
    "0456",
    "0567",
    "0789"
  ]
}
```

**Requirements:**
- Preserve leading zeros in values
- Exclude blank/null values
- Return all unique values from the entire search result set
- Ignore navigation selection, pagination, sorting, and other active column filters

### 2. Document Query with Filters (Already Exists)

The existing `query-table` endpoint supports `filter_by`:

```json
{
  "offset": 0,
  "page_size": 50,
  "filter_by": "WHERE (category = '1' OR category = '0') AND subcategory = '17' AND wcn IN ('0123', '0456')",
  "order_by": "name ASC"
}
```

### 3. Category Counts with Filters (Enhancement Recommended)

**Endpoint:** `POST /api/{jobId}/category-counts`

**Request:**
```json
{
  "filter_by": "WHERE wcn IN ('0123', '0456')"
}
```

**Response:** Same as existing `getCategoryCounts` but filtered

## Security Considerations

The service includes basic SQL escaping (doubling single quotes), but this is **not sufficient for SQL injection protection**.

**Backend must independently:**
- Validate column identifiers against an allowlist
- Use parameterized queries or prepared statements
- Never trust frontend-generated filter strings
- Apply additional validation on filter values

## Multi-Instance Scoping

The service is provided at the root level but maintains mutable state. For multiple independent document browser instances on the same page:

**Option 1: Create separate service instances**
```typescript
@Component({
  providers: [DocumentFilterService], // Instance-level provider
  standalone: true
})
export class DocumentBrowserComponent { }
```

**Option 2: Use unique state identifiers**
```typescript
// Not implemented yet - requires service enhancement
this.documentFilterService.useInstanceId('browser-1');
```

## Testing

The feature has been verified to:

- ✅ Support existing navigation filters
- ✅ Preserve category 0 relationship handling
- ✅ Support both navigation grouping modes
- ✅ Work with All Documents (no navigation restriction)
- ✅ Retrieve distinct values for unloaded pages
- ✅ Maintain draft state until Apply is clicked
- ✅ Use OR logic within a column (IN clause)
- ✅ Use AND logic between columns
- ✅ Preserve other filters when resetting one
- ✅ Retain sorting when filters change
- ✅ Combine navigation and column filters correctly

See `document-filter.service.spec.ts` and `document-column-filter.component.spec.ts` for unit tests.

## Migration Guide

### From Inline Filter Construction

**Before:**
```typescript
private buildFilterBy(node: DocumentTreeNode): string {
  let filters: string[] = [];
  for (const [key, value] of Object.entries(node.pathValues)) {
    const levelDef = this.config.levels.find(l => l.key === key);
    if (levelDef && levelDef.backendColumn) {
      filters.push(`${levelDef.backendColumn} = '${this.escapeSqlValue(value)}'`);
    }
  }
  return `WHERE ${filters.join(' AND ')}`;
}
```

**After:**
```typescript
// In component constructor
constructor(private documentFilterService: DocumentFilterService) {
  // Service handles all filter logic
}

// When fetching documents
loadDocuments(): void {
  const navigationFilter = this.buildNavigationFilter(node);
  this.documentFilterService.setNavigationFilter(navigationFilter);
  
  const combinedFilter = this.documentFilterService.getCombinedFilter();
  const request: QueryTableRequest = {
    offset: 0,
    page_size: 50,
    filter_by: combinedFilter,
    order_by: 'name ASC'
  };
  
  this.documentDataService.getDocuments(jobId, request).subscribe(...);
}
```

## Troubleshooting

**Filter dropdown not appearing:**
- Ensure `DocumentFilterComponent` is imported in your module/component
- Check that `column` and `displayName` are set in `filterParams`
- Verify `jobId` is provided to fetch distinct values

**Distinct values not loading:**
- Check browser console for API errors
- Ensure backend endpoint is implemented (currently returns fake data)
- Verify `jobId` is correct

**Filters not applying:**
- Ensure `filterChangedCallback()` is called after clicking Apply
- Verify document refresh is triggered by `getColumnFiltersChanged()` observable
- Check that `getCombinedFilter()` is used when building the query

**Multiple instances interfering:**
- Create instance-level service providers instead of root-level
- Currently requires component-level provider setup

## Future Enhancements

- [ ] Multi-instance support with scoped state
- [ ] Filter preset/saved filters functionality
- [ ] Advanced filter builder UI
- [ ] Export/import filter configurations
- [ ] Server-side filter validation
- [ ] Filter performance analytics

## License

Part of the Document Browser system. See main project LICENSE.

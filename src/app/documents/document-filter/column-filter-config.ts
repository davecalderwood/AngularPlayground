import { DocumentColumnFilterComponent, DocumentFilterParams } from './document-column-filter.component';

/**
 * Helper interface for the column filter configuration helper.
 */
export interface ColumnFilterConfig {
  filter: any;
  filterParams: DocumentFilterParams;
}

/**
 * Helper function to easily add filter configuration to AG Grid column definitions.
 * 
 * Usage:
 * {
 *   field: 'wcn',
 *   headerName: 'WCN',
 *   sortable: true,
 *   ...documentFilterService.columnFilter('wcn', 'WCN', jobId)
 * }
 * 
 * Or with default display name matching the column:
 * {
 *   field: 'status',
 *   headerName: 'Status',
 *   sortable: true,
 *   ...documentFilterService.columnFilter('status')
 * }
 */
export function createColumnFilterConfig(
  column: string,
  displayName?: string,
  jobId?: string
): ColumnFilterConfig {
  return {
    filter: DocumentColumnFilterComponent,
    filterParams: {
      column,
      displayName: displayName || column.charAt(0).toUpperCase() + column.slice(1),
      jobId
    }
  };
}

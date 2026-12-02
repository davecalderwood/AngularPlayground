import {
  Component,
  OnInit,
  OnDestroy,
  Input,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IFilterComp, IFilterParams } from 'ag-grid-community';
import { DocumentFilterService } from './document-filter.service';

/**
 * AG Grid Filter Params for DocumentColumnFilterComponent
 * Custom filter params interface (doesn't extend IFilterParams to avoid strict typing conflicts)
 */
export interface DocumentFilterParams {
  column: string;
  displayName: string;
  jobId?: string;
  // AG Grid will provide these on the params object at runtime
  filterChangedCallback?: () => void;
  filterModifiedCallback?: () => void;
  valueGetter?: (params: any) => any;
  colDef?: any;
  column_?: any;
  node?: any;
  api?: any;
  columnApi?: any;
  context?: any;
}

/**
 * Reusable AG Grid column filter component.
 * 
 * Features:
 * - Search input to filter available values
 * - Scrollable checkbox list
 * - Select All checkbox
 * - Selected value count display
 * - Apply and Reset buttons
 * - Loading indicator
 * - Error state handling
 * - Active filter indicator
 * - Draft state management (changes don't apply until "Apply" is clicked)
 * 
 * Configuration example:
 * {
 *   field: 'wcn',
 *   headerName: 'WCN',
 *   filter: DocumentColumnFilterComponent,
 *   filterParams: {
 *     column: 'wcn',
 *     displayName: 'WCN',
 *     jobId: currentJobId
 *   }
 * }
 */
@Component({
  selector: 'app-document-column-filter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="document-filter-dropdown">
      <div class="filter-header">
        <span class="filter-title">{{ displayName }}</span>
        <span class="filter-count" *ngIf="selectedValues.length > 0">
          ({{ selectedValues.length }})
        </span>
        <span class="active-indicator" *ngIf="hasAppliedFilter" title="Filter applied">●</span>
      </div>

      <div class="filter-search">
        <input
          type="text"
          #searchInput
          [(ngModel)]="searchText"
          placeholder="Search..."
          class="search-input"
        />
      </div>

      <div class="filter-select-all">
        <input
          type="checkbox"
          [(ngModel)]="selectAllChecked"
          (change)="onSelectAllChange()"
          id="selectAll"
        />
        <label for="selectAll">Select All</label>
      </div>

      <div class="filter-loading" *ngIf="isLoading">
        <span>Loading...</span>
      </div>

      <div class="filter-error" *ngIf="errorMessage">
        <span>{{ errorMessage }}</span>
      </div>

      <div class="filter-items" *ngIf="!isLoading && !errorMessage">
        <div class="filter-item" *ngFor="let item of filteredItems">
          <input
            type="checkbox"
            [(ngModel)]="item.checked"
            [id]="'filter-' + item.value"
            (change)="onItemChange()"
          />
          <label [for]="'filter-' + item.value" class="item-label">
            {{ item.value }}
          </label>
        </div>
      </div>

      <div class="filter-actions">
        <button
          (click)="onApply()"
          class="btn btn-apply"
          [disabled]="isApplyDisabled"
        >
          Apply
        </button>
        <button (click)="onReset()" class="btn btn-reset">
          Reset
        </button>
      </div>
    </div>
  `,
  styles: [`
    .document-filter-dropdown {
      display: flex;
      flex-direction: column;
      padding: 8px;
      background-color: #fff;
      border: 1px solid #ccc;
      border-radius: 4px;
      font-family: Arial, sans-serif;
      font-size: 13px;
      width: 250px;
      max-height: 400px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    }

    .filter-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      font-weight: bold;
      border-bottom: 1px solid #eee;
      padding-bottom: 6px;
    }

    .filter-title {
      flex: 1;
    }

    .filter-count {
      color: #0066cc;
      font-size: 12px;
      font-weight: normal;
    }

    .active-indicator {
      color: #d9534f;
      font-size: 16px;
      margin-left: 4px;
    }

    .filter-search {
      margin-bottom: 8px;
    }

    .search-input {
      width: 100%;
      padding: 6px;
      border: 1px solid #ddd;
      border-radius: 3px;
      font-size: 12px;
      box-sizing: border-box;
    }

    .filter-select-all {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 8px;
      padding: 6px;
      background-color: #f9f9f9;
      border-radius: 3px;
    }

    .filter-select-all input[type="checkbox"] {
      cursor: pointer;
    }

    .filter-select-all label {
      cursor: pointer;
      font-weight: 500;
      flex: 1;
      margin: 0;
    }

    .filter-loading,
    .filter-error {
      padding: 12px;
      text-align: center;
      color: #666;
    }

    .filter-error {
      color: #d9534f;
      background-color: #f8d7da;
      border: 1px solid #f5c6cb;
      border-radius: 3px;
    }

    .filter-items {
      flex: 1;
      overflow-y: auto;
      border: 1px solid #eee;
      border-radius: 3px;
      margin-bottom: 8px;
      max-height: 200px;
    }

    .filter-item {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-bottom: 1px solid #f0f0f0;
    }

    .filter-item:last-child {
      border-bottom: none;
    }

    .filter-item input[type="checkbox"] {
      cursor: pointer;
      flex-shrink: 0;
    }

    .item-label {
      cursor: pointer;
      flex: 1;
      margin: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      user-select: none;
    }

    .filter-item:hover {
      background-color: #f9f9f9;
    }

    .filter-actions {
      display: flex;
      gap: 6px;
      justify-content: space-between;
    }

    .btn {
      flex: 1;
      padding: 6px 12px;
      border: 1px solid #ccc;
      border-radius: 3px;
      background-color: #f5f5f5;
      cursor: pointer;
      font-size: 12px;
      font-weight: 500;
      transition: all 0.2s;
    }

    .btn:hover:not(:disabled) {
      background-color: #e8e8e8;
      border-color: #999;
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-apply {
      background-color: #0066cc;
      color: white;
      border-color: #0052a3;
    }

    .btn-apply:hover:not(:disabled) {
      background-color: #0052a3;
    }

    .btn-reset {
      background-color: #fff;
      color: #333;
    }
  `],
})
export class DocumentColumnFilterComponent implements IFilterComp, OnInit, OnDestroy {
  @Input() params!: DocumentFilterParams;
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  column!: string;
  displayName!: string;
  jobId?: string;

  allItems: Array<{ value: string; checked: boolean }> = [];
  filteredItems: Array<{ value: string; checked: boolean }> = [];
  selectedValues: string[] = [];
  searchText: string = '';
  selectAllChecked: boolean = false;
  isLoading: boolean = false;
  errorMessage: string = '';
  hasAppliedFilter: boolean = false;

  private initialValues: string[] = [];

  constructor(private documentFilterService: DocumentFilterService) {}

  ngOnInit(): void {
    this.column = this.params.column;
    this.displayName = this.params.displayName || this.column;
    this.jobId = this.params.jobId || '';

    // Load distinct values and restore applied filters
    this.loadDistinctValues();
  }

  ngOnDestroy(): void {
    // Component will be destroyed when the filter dropdown closes
  }

  private loadDistinctValues(): void {
    if (!this.jobId) {
      this.errorMessage = 'Job ID not provided';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.documentFilterService.getDistinctValues(this.jobId, this.column).subscribe({
      next: (values: string[]) => {
        this.allItems = values.map(v => ({
          value: v,
          checked: false
        }));

        // Restore previously applied filter values
        const appliedValues = this.documentFilterService.getColumnFilterValues(this.column);
        this.initialValues = [...appliedValues];
        this.hasAppliedFilter = appliedValues.length > 0;

        for (const item of this.allItems) {
          item.checked = appliedValues.includes(item.value);
        }

        this.updateFilteredItems();
        this.updateSelectedValues();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Failed to load distinct values', error);
        this.errorMessage = 'Failed to load values';
        this.isLoading = false;
      }
    });
  }

  private updateFilteredItems(): void {
    const searchLower = this.searchText.toLowerCase();
    this.filteredItems = this.allItems.filter(item =>
      item.value.toLowerCase().includes(searchLower)
    );
  }

  private updateSelectedValues(): void {
    this.selectedValues = this.allItems
      .filter(item => item.checked)
      .map(item => item.value);

    this.selectAllChecked = this.selectedValues.length > 0 && 
                            this.selectedValues.length === this.allItems.length;
  }

  onSelectAllChange(): void {
    if (this.selectAllChecked) {
      for (const item of this.allItems) {
        item.checked = true;
      }
    } else {
      for (const item of this.allItems) {
        item.checked = false;
      }
    }
    this.updateSelectedValues();
  }

  onItemChange(): void {
    this.updateSelectedValues();
  }

  get isApplyDisabled(): boolean {
    return this.selectedValues.length === 0;
  }

  onApply(): void {
    // Selecting all available values removes the filter entirely
    if (this.selectedValues.length === this.allItems.length) {
      this.documentFilterService.resetColumnFilter(this.column);
      this.hasAppliedFilter = false;
    } else if (this.selectedValues.length > 0) {
      this.documentFilterService.setColumnFilter(this.column, this.selectedValues);
      this.hasAppliedFilter = true;
    }

    // Close the filter dropdown by signaling to AG Grid
    this.params.filterChangedCallback?.();
  }

  onReset(): void {
    // Reset removes the filter entirely and restores all available values
    this.documentFilterService.resetColumnFilter(this.column);
    this.hasAppliedFilter = false;
    
    // Restore all items as unchecked
    for (const item of this.allItems) {
      item.checked = false;
    }
    
    this.updateSelectedValues();
    
    // Close the filter dropdown and reload documents
    this.params.filterChangedCallback?.();
  }

  getModel(): any {
    // AG Grid uses this to determine if a filter is active
    return this.selectedValues.length > 0 ? { values: this.selectedValues } : null;
  }

  setModel(model: any): void {
    // AG Grid may call this to set the filter state
    if (model && model.values) {
      for (const item of this.allItems) {
        item.checked = model.values.includes(item.value);
      }
      this.updateSelectedValues();
    }
  }

  onFloatingFilterButtonClick(): void {
    // This is called when the floating filter button is clicked
  }

  doesFilterPass(): boolean {
    // This component doesn't do client-side filtering
    return true;
  }

  getGui(): HTMLElement {
    // AG Grid calls this to get the DOM element for the filter
    // For a component-based filter, return the host element
    return document.querySelector('.document-filter-dropdown') || document.createElement('div');
  }

  isFilterActive(): boolean {
    return this.selectedValues.length > 0 && this.selectedValues.length < this.allItems.length;
  }
}

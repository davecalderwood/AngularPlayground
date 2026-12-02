import { Injectable } from '@angular/core';
import { Observable, of, Subject } from 'rxjs';
import { delay } from 'rxjs/operators';

export interface FilterSegment {
  categoryId: string | number;
  subcategoryId: string | number;
  sectionId?: string | number;
}

@Injectable()
export class DocumentFilterService {
  private navigationFilter = '';
  private readonly columnFilters = new Map<string, string[]>();
  private readonly allowedColumns = new Set([
    'wnum',
    'wcn',
    'status',
    'type',
    'author',
  ]);
  private readonly filterChangedSubject = new Subject<void>();

  readonly filterChanged$ = this.filterChangedSubject.asObservable();

  setNavigationFilter(segments: FilterSegment[]): void {
    this.navigationFilter = this.buildNavigationFilter(segments);
  }

  buildNavigationFilter(segments: FilterSegment[]): string {
    const conditions = segments.map((segment) => {
      const category = this.escape(segment.categoryId);
      const subcategory = this.escape(segment.subcategoryId);
      let condition =
        `(category='${category}' OR category='0')` +
        ` AND subcategory='${subcategory}'`;

      if (segment.sectionId != null) {
        const sectionValue = String(segment.sectionId).trim();
        const sectionId = Number(sectionValue);

        if (!sectionValue || !Number.isSafeInteger(sectionId)) {
          throw new Error('Invalid section ID');
        }

        condition =
          `section_ids_jb @> '[${sectionId}]'::jsonb` +
          ` AND ${condition}`;
      }

      return `(${condition})`;
    });

    return [...new Set(conditions)].join(' OR ');
  }

  setColumnFilter(column: string, values: string[]): void {
    this.validateColumn(column);

    const uniqueValues = [...new Set(values)]
      .filter((value) => value.trim() !== '');
    const existing = this.getColumnValues(column);

    if (
      existing.length === uniqueValues.length &&
      existing.every((value) => uniqueValues.includes(value))
    ) {
      return;
    }

    if (uniqueValues.length === 0) {
      this.columnFilters.delete(column);
    } else {
      this.columnFilters.set(column, uniqueValues);
    }

    this.filterChangedSubject.next();
  }

  getColumnValues(column: string): string[] {
    return [...(this.columnFilters.get(column) ?? [])];
  }

  getActiveColumnFilters(): Record<string, string[]> {
    return Object.fromEntries(
      [...this.columnFilters].map(([column, values]) => [
        column,
        [...values],
      ]),
    );
  }

  isColumnFiltered(column: string): boolean {
    return this.columnFilters.has(column);
  }

  hasColumnFilters(): boolean {
    return this.columnFilters.size > 0;
  }

  getNavigationFilter(): string {
    return this.combine(this.navigationFilter);
  }

  getColumnFilter(): string {
    return this.combine(this.buildColumnConditions());
  }

  getFilter(segments?: FilterSegment[]): string {
    const navigation =
      segments === undefined
        ? this.navigationFilter
        : this.buildNavigationFilter(segments);

    return this.combine(navigation, this.buildColumnConditions());
  }

  resetColumnFilter(column: string): void {
    this.setColumnFilter(column, []);
  }

  clearNavigationFilter(): void {
    this.navigationFilter = '';
  }

  clearColumnFilters(): void {
    if (!this.hasColumnFilters()) return;

    this.columnFilters.clear();
    this.filterChangedSubject.next();
  }

  clearAllFilters(): void {
    if (!this.navigationFilter && !this.hasColumnFilters()) return;

    this.navigationFilter = '';
    this.columnFilters.clear();
    this.filterChangedSubject.next();
  }

  getColumnFilterValues(column: string): string[] {
    return this.getColumnValues(column);
  }

  clearAllColumnFilters(): void {
    this.clearColumnFilters();
  }

  hasActiveColumnFilters(): boolean {
    return this.hasColumnFilters();
  }

  hasActiveFilters(): boolean {
    return this.navigationFilter.length > 0 || this.hasColumnFilters();
  }

  getColumnOnlyFilter(): string {
    return this.buildColumnConditions();
  }

  getCombinedFilter(navigationFilterOverride?: string): string {
    const navigation =
      navigationFilterOverride === undefined
        ? this.navigationFilter
        : this.stripWhere(navigationFilterOverride);

    return this.combine(navigation, this.buildColumnConditions());
  }

  getDistinctValues(jobId: string, column: string): Observable<string[]> {
    if (!this.allowedColumns.has(column)) {
      return of([]);
    }

    const demoValues: Record<string, string[]> = {
      wnum: ['134', '111', '0123', '0456'],
      wcn: ['0123', '0456', '0567', '0789'],
      status: ['Approved', 'Pending', 'Archived', 'Draft'],
      type: ['PDF', 'DOCX', 'XLSX', 'TXT'],
      author: ['Jane Smith', 'David Calderwood'],
    };

    void jobId;
    return of(demoValues[column] ?? []).pipe(delay(300));
  }

  getFilterState(): {
    navigationFilter: string;
    columnFilters: Map<string, string[]>;
  } {
    return {
      navigationFilter: this.navigationFilter,
      columnFilters: new Map(
        [...this.columnFilters].map(([column, values]) => [
          column,
          [...values],
        ]),
      ),
    };
  }

  getDebugString(): string {
    const filters = [...this.columnFilters.entries()]
      .map(([column, values]) => `${column}: [${values.join(', ')}]`);
    return filters.length ? filters.join('\n') : 'No active column filters';
  }

  private buildColumnConditions(): string {
    return [...this.columnFilters.entries()]
      .map(([column, values]) => {
        const conditions = values
          .map((value) => `${column}='${this.escape(value)}'`)
          .join(' OR ');

        return `(${conditions})`;
      })
      .join(' AND ');
  }

  private combine(...conditions: string[]): string {
    const valid = conditions
      .map((condition) => this.stripWhere(condition).trim())
      .filter((condition) => condition !== '')
      .map((condition) => this.wrapIfNeeded(condition));

    return valid.length ? `WHERE ${valid.join(' AND ')}` : '';
  }

  private wrapIfNeeded(condition: string): string {
    if (condition.startsWith('(') && this.hasMatchingOuterParentheses(condition)) {
      return condition;
    }

    return `(${condition})`;
  }

  private hasMatchingOuterParentheses(value: string): boolean {
    let depth = 0;
    let insideString = false;

    for (let index = 0; index < value.length; index++) {
      const character = value[index];

      if (character === "'") {
        if (insideString && value[index + 1] === "'") {
          index++;
          continue;
        }
        insideString = !insideString;
        continue;
      }

      if (insideString) continue;
      if (character === '(') depth++;
      if (character === ')') depth--;

      if (depth === 0 && index < value.length - 1) return false;
      if (depth < 0) return false;
    }

    return depth === 0 && !insideString;
  }

  private stripWhere(value: string): string {
    return value.replace(/^\s*WHERE\s+/i, '').trim();
  }

  private escape(value: string | number): string {
    return String(value).replace(/'/g, "''");
  }

  private validateColumn(column: string): void {
    if (!this.allowedColumns.has(column)) {
      throw new Error(`Unsupported filter column: ${column}`);
    }
  }
}

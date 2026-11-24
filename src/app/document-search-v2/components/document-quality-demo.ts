import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { PaginatedTableSet } from '../../documents/document.models';

export const DEMO_CATEGORIES = [
  { id: 1, name: 'Management', subcategories: ['Policies', 'Reports', 'Procedures'] },
  { id: 2, name: 'Finance', subcategories: ['Payroll', 'Invoices', 'Budgets'] },
  { id: 3, name: 'Human Resources', subcategories: ['Employees', 'Benefits'] },
  { id: 4, name: 'Legal', subcategories: ['Contracts', 'Compliance'] },
];

export interface DemoMetadata {
  categoryId: number | null;
  subcategoryId: string | null;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatDialogModule, MatFormFieldModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>Edit demo metadata</h2>
    <mat-dialog-content>
      <p>{{ document.name }} (ID {{ document.id }})</p>
      <p>This playground editor updates only the simulated mapper fields.</p>
      <mat-form-field>
        <mat-label>Category</mat-label>
        <mat-select [(ngModel)]="metadata.categoryId">
          <mat-option *ngFor="let category of categories" [value]="category.id">{{ category.name }}</mat-option>
        </mat-select>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Subcategory</mat-label>
        <mat-select [(ngModel)]="metadata.subcategoryId">
          <ng-container *ngFor="let category of categories">
            <mat-option *ngFor="let subcategory of category.subcategories" [value]="subcategory">
              {{ category.name }} / {{ subcategory }}
            </mat-option>
          </ng-container>
        </mat-select>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-button [mat-dialog-close]="metadata">Save</button>
    </mat-dialog-actions>
  `,
})
export class DocumentQualityDemoEditorComponent {
  readonly categories = DEMO_CATEGORIES;
  metadata: DemoMetadata;
  constructor(@Inject(MAT_DIALOG_DATA) readonly document: PaginatedTableSet) {
    this.metadata = {
      categoryId: document.quality_category_id ?? null,
      subcategoryId: document.quality_subcategory_id ?? null,
    };
  }
}

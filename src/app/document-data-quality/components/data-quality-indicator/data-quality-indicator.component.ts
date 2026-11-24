import { CommonModule } from '@angular/common';
import { A11yModule } from '@angular/cdk/a11y';
import { OverlayModule } from '@angular/cdk/overlay';
import { Component, EventEmitter, OnDestroy, Output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription } from 'rxjs';
import { InvalidDocument, ValidationIssue } from '../../models/document-data-quality.model';
import { DocumentDataQualityService } from '../../services/document-data-quality.service';

@Component({
  selector: 'app-data-quality-indicator',
  standalone: true,
  imports: [CommonModule, A11yModule, OverlayModule, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './data-quality-indicator.component.html',
  styleUrls: ['./data-quality-indicator.component.scss'],
})
export class DataQualityIndicatorComponent implements OnDestroy {
  @Output() readonly editDocument = new EventEmitter<unknown>();
  open = false;
  readonly issueLabels: Record<ValidationIssue, string> = {
    MISSING_CATEGORY: 'Category is missing.',
    MISSING_SUBCATEGORY: 'Subcategory is missing.',
    UNKNOWN_CATEGORY: 'Category is not in the lookup.',
    UNKNOWN_SUBCATEGORY: 'Subcategory is not in the lookup.',
    INVALID_RELATIONSHIP: 'Subcategory does not belong to this category.',
    MISSING_DOCUMENT_ID: 'Document ID is missing.',
    UNIDENTIFIED_ROW: 'Document row is missing.',
    MALFORMED_ROW: 'Document row could not be read.',
  };

  private readonly subscription: Subscription;

  constructor(readonly quality: DocumentDataQualityService) {
    this.subscription = quality.hasIssues$.subscribe(hasIssues => {
      if (!hasIssues) this.open = false;
    });
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  edit(item: InvalidDocument<unknown>): void {
    this.open = false;
    this.editDocument.emit(item.document);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.open = false;
    }
  }
}

import { OverlayContainer } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { DocumentDataQualityService } from '../../services/document-data-quality.service';
import { DataQualityIndicatorComponent } from './data-quality-indicator.component';

describe('DataQualityIndicatorComponent', () => {
  it('shows issues, emits the original document, and hides after correction', () => {
    const document = { id: 1, name: 'Example', category: 1, sub: 20 };
    const quality = new DocumentDataQualityService<typeof document>();
    TestBed.configureTestingModule({
      imports: [DataQualityIndicatorComponent, NoopAnimationsModule],
      providers: [{ provide: DocumentDataQualityService, useValue: quality }],
    });
    const fixture = TestBed.createComponent(DataQualityIndicatorComponent);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    quality.initialize([{ id: 1, sub: 10 }, { id: 2, sub: 20 }], {
      documentId: (d: typeof document) => d.id, documentName: d => d.name,
      documentCategoryId: d => d.category, documentSubcategoryId: d => d.sub,
      categoryId: c => c.id, categoryName: c => String(c.id),
      subcategories: c => [c.sub], subcategoryId: s => s, subcategoryName: s => String(s),
      logging: false,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    quality.validateDocument(document);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    expect(overlay.textContent).toContain('Subcategory does not belong');
    let emitted: unknown;
    fixture.componentInstance.editDocument.subscribe(value => emitted = value);
    const edit = Array.from(overlay.querySelectorAll('button')).find(button => button.textContent?.includes('Edit'));
    expect(edit).toBeDefined();
    edit!.click();
    fixture.detectChanges();
    expect(emitted).toBe(document);
    expect(quality.getInvalidCount()).toBe(1);
    quality.revalidateDocument({ ...document, sub: 10 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    fixture.destroy();
  });
});

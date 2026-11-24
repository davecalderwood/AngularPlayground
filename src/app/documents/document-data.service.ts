import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import {
  PaginatedTableSet,
  QueryTableRequest
} from './document.models';

@Injectable({ providedIn: 'root' })
export class DocumentDataService {
  private readonly fakeDocuments: PaginatedTableSet[] = this.buildFakeDocuments();

  saveDemoMetadata(id: number, categoryId: number | null, subcategoryId: string | null): PaginatedTableSet {
    const document = this.fakeDocuments.find(row => row.id === id);
    if (!document) throw new Error(`Demo document ${id} was not found.`);
    document.quality_category_id = categoryId;
    document.quality_subcategory_id = subcategoryId;
    return document;
  }

  getDocumentsForSubcategory(
    jobId: string,
    request: QueryTableRequest
  ): Observable<PaginatedTableSet[]> {
    console.log('Fake POST query-table:', {
      url: `/api/${jobId}/query-table`,
      body: request
    });

    let rows = this.fakeDocuments;

    if (request.filter_by) {
        // Evaluate the raw sql filter string directly since it is dynamically built based on configs
        const safeFilter = request.filter_by
             .replace('WHERE', '')
             .trim()
             .split(' AND ');

        for (const condition of safeFilter) {
            const match = /([a-zA-Z_]+)\s*=\s*'([^']+)'/i.exec(condition);
            if (match) {
                const column = match[1];
                let value = match[2];
                // basic unescape
                value = value.replace(/''/g, "'");

                rows = rows.filter(document => document[column] === value);
            }
        }
    }

    rows = this.applySort(rows, request.order_by);

    const pagedRows = rows.slice(
      request.offset,
      request.offset + request.page_size
    );

    return of(pagedRows).pipe(delay(400));
  }

  private applySort(
    rows: PaginatedTableSet[],
    orderBy: string
  ): PaginatedTableSet[] {
    const normalized = orderBy.toLowerCase();

    const sorted = [...rows];

    if (normalized.includes('created_date')) {
      sorted.sort((a, b) =>
        a.created_date.localeCompare(b.created_date)
      );
    } else {
      sorted.sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    }

    if (normalized.includes('desc')) {
      sorted.reverse();
    }

    return sorted;
  }

  private buildFakeDocuments(): PaginatedTableSet[] {
    const categories = [
      {
        categoryId: 1,
        section: 'Section B',
        category: 'Management',
        subcategories: ['Policies', 'Reports', 'Procedures']
      },
      {
        categoryId: 2,
        section: 'Section A',
        category: 'Finance',
        subcategories: ['Payroll', 'Invoices', 'Budgets']
      },
      {
        categoryId: 3,
        section: 'Section B',
        category: 'Human Resources',
        subcategories: ['Employees', 'Benefits']
      },
      {
        categoryId: 4,
        section: 'Section A',
        category: 'Legal',
        subcategories: ['Contracts', 'Compliance']
      }
    ];

    const documents: PaginatedTableSet[] = [];
    let id = 1;

    categories.forEach(category => {
      category.subcategories.forEach(subcategory => {
        const count = this.getFakeCount(subcategory);

        for (let i = 1; i <= count; i++) {
          let date = `2026-07-${String((i % 28) + 1).padStart(2, '0')}`;
          if (category.category === 'Legal' && subcategory === 'Compliance' && i < 10) {
              date = `2020-01-0${i}`;
          }

          documents.push({
            category: category.categoryId,
            id,
            name: `${subcategory} Document ${i}`,
            section_desc: category.section,
            category_desc: category.category,
            subcategory_desc: subcategory,
            type: i % 2 === 0 ? 'PDF' : 'DOCX',
            status: i % 3 === 0 ? 'Archived' : 'Ready',
            author: i % 2 === 0 ? 'Jane Smith' : 'David Calderwood',
            created_date: date,
            // Deliberately broken mapper output, separate from the search grouping fields.
            quality_category_id: subcategory === 'Benefits' && i === 1 ? null :
              subcategory === 'Benefits' && i === 2 ? 999 :
              subcategory === 'Benefits' && i === 3 ? 1 : category.categoryId,
            quality_subcategory_id: subcategory === 'Benefits' && i === 4 ? null :
              subcategory === 'Benefits' && i === 5 ? 'Unknown mapper value' : subcategory
          });

          id++;
        }
      });
    });

    return documents;
  }

  private getFakeCount(subcategory: string): number {
    const counts: Record<string, number> = {
      Policies: 125,
      Reports: 80,
      Procedures: 45,
      Payroll: 150,
      Invoices: 90,
      Budgets: 60,
      Employees: 1200,
      Benefits: 70,
      Contracts: 130,
      Compliance: 40
    };

    return counts[subcategory] ?? 0;
  }
}

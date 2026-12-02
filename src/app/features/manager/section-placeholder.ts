import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Trang tạm cho các mục chưa dựng. Lấy tiêu đề từ `data.title` của route. */
@Component({
  selector: 'app-section-placeholder',
  template: `
    <h1>{{ title }}</h1>
    <p class="muted">Màn hình này sẽ được dựng ở bước tiếp theo.</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
  `,
})
export class SectionPlaceholder {
  protected readonly title: string = inject(ActivatedRoute).snapshot.data['title'] ?? '';
}

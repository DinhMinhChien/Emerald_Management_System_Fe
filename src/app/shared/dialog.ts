import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';

let nextId = 0;

/**
 * Hộp thoại dùng thẻ <dialog> gốc của trình duyệt: có sẵn lớp phủ, giữ focus và đóng bằng phím Esc.
 * Cha hiển thị bằng @if và gỡ đi khi nhận sự kiện `closed`.
 */
@Component({
  selector: 'app-dialog',
  template: `
    <dialog
      #dialog
      class="dialog"
      [class.dialog--wide]="wide()"
      [class.dialog--large]="large()"
      [attr.aria-labelledby]="titleId"
      (close)="closed.emit()"
    >
      <div class="dialog__panel">
        <header>
          <h2 class="dialog__title" [id]="titleId">{{ heading() }}</h2>
          @if (subtitle()) {
            <p class="muted">{{ subtitle() }}</p>
          }
        </header>
        <ng-content />
      </div>
    </dialog>
  `,
  styles: `
    .dialog {
      width: min(560px, calc(100vw - 32px));
      max-height: calc(100vh - 32px);
      overflow-y: auto;
      padding: 0;
      font: inherit;
      color: var(--text);
      background: var(--bg);
      border: 0;
      border-radius: 12px;
      box-shadow: 0 12px 40px rgb(0 0 0 / 0.2);
    }

    .dialog::backdrop {
      background: rgb(28 42 36 / 0.45);
    }

    .dialog__panel {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 28px 32px;
    }

    .dialog__title {
      margin: 0;
      font-size: 22px;
      line-height: 1.25;
    }

    .dialog--wide {
      width: min(720px, calc(100vw - 32px));
    }

    .dialog--wide .dialog__title {
      font-size: 26px;
    }

    .dialog--wide header .muted {
      font-size: 16px;
    }

    .dialog--large {
      width: min(760px, calc(100vw - 32px));
      max-height: calc(100dvh - 40px);
    }

    .dialog--large .dialog__panel {
      padding: 20px 24px;
    }

    .dialog--large .dialog__title {
      font-size: 24px;
    }

    .dialog--large header .muted {
      font-size: 15px;
    }

    @media (max-width: 480px) {
      .dialog__panel {
        padding: 20px 16px;
      }
    }
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly subtitle = input<string>();
  readonly wide = input(false);
  readonly large = input(false);
  readonly closed = output<void>();

  protected readonly titleId = `dialog-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }
}

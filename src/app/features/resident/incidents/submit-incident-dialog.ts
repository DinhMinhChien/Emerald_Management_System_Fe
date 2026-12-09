import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, of, switchMap } from 'rxjs';

import { FileService, MAX_IMAGES, MAX_IMAGE_BYTES } from '../../../core/file.service';
import { USE_MOCK_API } from '../../../core/api-mode';
import { Dialog } from '../../../shared/dialog';
import { PortalService } from '../portal.service';

/** Cư dân gửi yêu cầu sự cố. Chỉ về khu vực chung và dịch vụ vận hành. */
@Component({
  selector: 'app-submit-incident-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './submit-incident-dialog.html',
  styles: `
    .resident-submit-form {
      gap: 16px;
      font-size: 16px;
    }

    .resident-submit-form .field {
      gap: 8px;
    }

    .resident-submit-form .field__label {
      font-size: 15px;
    }

    .resident-submit-form .field__input {
      padding: 11px 12px;
      font-size: 16px;
    }

    .resident-submit-form .field__error {
      font-size: 14px;
    }

    .resident-submit-form .callout {
      font-size: 16px;
      line-height: 1.5;
    }

    .resident-submit-form .dialog-actions .btn {
      padding: 12px 20px;
      font-size: 16px;
    }

    .files {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .files li {
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
    }
  `,
})
export class SubmitIncidentDialog {
  /** Phát ra id yêu cầu vừa gửi. */
  readonly created = output<string>();
  readonly closed = output<void>();

  private readonly service = inject(PortalService);
  private readonly fileService = inject(FileService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    area: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', [Validators.required, Validators.maxLength(255)]],
  });
  protected readonly files = signal<File[]>([]);
  protected readonly fileError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly maxImages = MAX_IMAGES;

  protected shown(name: 'title' | 'area' | 'description'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected onFiles(input: HTMLInputElement): void {
    this.fileError.set(null);
    const picked = Array.from(input.files ?? []);
    input.value = '';
    const next = [...this.files()];
    for (const file of picked) {
      if (!file.type.startsWith('image/')) {
        this.fileError.set(`"${file.name}" không phải ảnh.`);
      } else if (file.size > MAX_IMAGE_BYTES) {
        this.fileError.set(`"${file.name}" lớn hơn ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`);
      } else if (next.length >= MAX_IMAGES) {
        this.fileError.set(`Chỉ đính kèm tối đa ${MAX_IMAGES} ảnh.`);
      } else {
        next.push(file);
      }
    }
    this.files.set(next);
  }

  protected removeFile(index: number): void {
    this.files.update((list) => list.filter((_, i) => i !== index));
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const files = this.files();
    this.submitting.set(true);
    this.error.set(null);

    (USE_MOCK_API && files.length ? this.fileService.upload(files) : of<string[]>([]))
      .pipe(
        switchMap((keys) =>
          this.service.createIncident({
            area: v.area.trim(),
            title: v.title.trim(),
            description: v.description.trim(),
            attachmentKeys: keys,
            files: USE_MOCK_API ? undefined : files,
          }),
        ),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (created) => this.created.emit(created.id),
        error: (error: HttpErrorResponse) =>
          this.error.set(
            error.status === 413
              ? 'Ảnh đính kèm vượt quá dung lượng tối đa 5 MB.'
              : error.status === 502
                ? 'Không tải được ảnh lên Cloudinary. Vui lòng thử lại sau.'
                : files.length
                  ? 'Chưa gửi được yêu cầu. Kiểm tra ảnh đính kèm rồi thử lại.'
                  : 'Chưa gửi được yêu cầu. Thử lại sau ít phút.',
          ),
      });
  }
}

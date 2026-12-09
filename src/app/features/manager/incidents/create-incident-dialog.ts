import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, finalize, of, switchMap } from 'rxjs';

import { MAX_IMAGES, MAX_IMAGE_BYTES, FileService } from '../../../core/file.service';
import { USE_MOCK_API } from '../../../core/api-mode';
import { Dialog } from '../../../shared/dialog';
import { ApartmentListItem, RELATION_LABEL, Residency, Tower } from '../apartments/apartment.models';
import { ApartmentService } from '../apartments/apartment.service';
import { CHANNEL_LABEL, IncidentChannel, MANAGER_CHANNELS } from './incident.models';
import { IncidentService } from './incident.service';

const OTHER_REPORTER = 'OTHER';

@Component({
  selector: 'app-create-incident-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './create-incident-dialog.html',
  styles: `
    .create-incident-form {
      font-size: 16px;
    }

    .create-incident-form .field__label {
      font-size: 15px;
    }

    .create-incident-form .field__input {
      padding: 11px 12px;
      font-size: 16px;
    }

    .create-incident-form .field__error {
      font-size: 14px;
    }

    .create-incident-form .dialog-actions .btn {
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
export class CreateIncidentDialog implements OnInit {
  /** Phát ra id yêu cầu vừa tạo. */
  readonly created = output<string>();
  readonly closed = output<void>();

  private readonly apartments = inject(ApartmentService);
  private readonly incidents = inject(IncidentService);
  private readonly fileService = inject(FileService);

  protected readonly channels = MANAGER_CHANNELS.map((value) => ({ value, label: CHANNEL_LABEL[value] }));
  protected readonly towers = toSignal(
    this.apartments.towers().pipe(catchError(() => of<Tower[]>([]))),
    { initialValue: [] as Tower[] },
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    apartmentId: ['', Validators.required],
    channel: ['PHONE' as Exclude<IncidentChannel, 'PORTAL'>, Validators.required],
    reporter: [''],
    reporterName: [''],
    towerId: [''],
    areaText: ['', [Validators.required, Validators.maxLength(120)]],
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.maxLength(255)],
  });
  private readonly reporterChoice = toSignal(this.form.controls.reporter.valueChanges, { initialValue: '' });

  protected readonly options = signal<ApartmentListItem[] | null>(null);
  protected readonly optionsFailed = signal(false);
  protected readonly residents = signal<Residency[]>([]);
  protected readonly files = signal<File[]>([]);
  protected readonly fileError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly otherReporter = computed(() => this.reporterChoice() === OTHER_REPORTER);
  protected readonly reporterOther = OTHER_REPORTER;
  protected readonly maxImages = MAX_IMAGES;
  protected readonly residentLabel = (r: Residency): string =>
    `${r.fullName} · ${r.role === 'HEAD' ? 'Chủ hộ' : r.relation ? RELATION_LABEL[r.relation] : ''}`;

  ngOnInit(): void {
    this.apartments.all().subscribe({
      next: (items) => this.options.set(items),
      error: () => this.optionsFailed.set(true),
    });

    // Chọn căn thì tải người trong căn và đặt sẵn tòa của căn đó.
    this.form.controls.apartmentId.valueChanges
      .pipe(
        switchMap((id) => {
          const apartment = this.options()?.find((a) => a.id === id);
          const tower = this.towers().find((t) => t.name === apartment?.towerName);
          this.form.controls.towerId.setValue(tower?.id ?? '');
          this.residents.set([]);
          return id ? this.apartments.residencies(id, true).pipe(catchError(() => of<Residency[]>([]))) : of<Residency[]>([]);
        }),
      )
      .subscribe((rows) => {
        this.residents.set(rows);
        const head = rows.find((r) => r.role === 'HEAD');
        this.form.controls.reporter.setValue(head?.residentId ?? (rows[0]?.residentId ?? OTHER_REPORTER));
      });
  }

  protected shown(name: 'apartmentId' | 'areaText' | 'title' | 'description'): boolean {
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
    const v = this.form.getRawValue();
    const needsName = v.reporter === OTHER_REPORTER || v.reporter === '';
    if (this.form.invalid || (needsName && !v.reporterName.trim())) {
      this.form.markAllAsTouched();
      if (needsName && !v.reporterName.trim()) {
        this.form.controls.reporterName.setErrors({ required: true });
        this.form.controls.reporterName.markAsTouched();
      }
      return;
    }

    const area = v.areaText.trim();
    const files = this.files();

    this.submitting.set(true);
    this.error.set(null);
    (USE_MOCK_API && files.length ? this.fileService.upload(files) : of<string[]>([]))
      .pipe(
        switchMap((keys) =>
          this.incidents.create({
            apartmentId: v.apartmentId,
            reportedBy: needsName ? null : v.reporter,
            reporterName: needsName ? v.reporterName.trim() : null,
            channel: v.channel,
            area,
            title: v.title.trim(),
            description: v.description.trim() || null,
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
                  ? 'Chưa tạo được yêu cầu. Kiểm tra ảnh đính kèm rồi thử lại.'
                  : 'Chưa tạo được yêu cầu. Thử lại sau ít phút.',
          ),
      });
  }
}

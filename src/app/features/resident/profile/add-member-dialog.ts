import { Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { Dialog } from '../../../shared/dialog';
import { RELATION_LABEL, Relation } from '../../manager/apartments/apartment.models';
import { Gender } from '../../manager/residents/resident.models';
import { PortalService } from '../portal.service';

@Component({
  selector: 'app-add-member-dialog',
  imports: [ReactiveFormsModule, Dialog],
  templateUrl: './add-member-dialog.html',
})
export class AddMemberDialog {
  readonly apartmentCode = input.required<string>();
  readonly added = output<void>();
  readonly closed = output<void>();

  private readonly service = inject(PortalService);

  protected readonly relations = (Object.keys(RELATION_LABEL) as Relation[]).map((value) => ({
    value,
    label: RELATION_LABEL[value],
  }));
  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', Validators.required],
    relation: ['SPOUSE' as Relation, Validators.required],
    gender: ['' as '' | Gender],
    birthDate: [''],
    phone: ['', Validators.pattern(/^([0-9 +]{9,15})?$/)],
    nationalId: ['', Validators.pattern(/^(\d{9}|\d{12})?$/)],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected shown(name: 'fullName' | 'phone' | 'nationalId'): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);

    this.service
      .addMember({
        fullName: v.fullName.trim(),
        relation: v.relation,
        gender: v.gender || null,
        birthDate: v.birthDate || null,
        phone: v.phone.trim() || null,
        nationalId: v.nationalId.trim() || null,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.added.emit(),
        error: () => this.error.set('Chưa thêm được thành viên. Thử lại sau ít phút.'),
      });
  }
}

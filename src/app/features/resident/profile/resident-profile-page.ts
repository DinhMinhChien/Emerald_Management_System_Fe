import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import { AuthService } from '../../../core/auth.service';
import { formatDate } from '../../../core/format';
import { RELATION_LABEL } from '../../manager/apartments/apartment.models';
import { VEHICLE_TYPE_LABEL } from '../../manager/vehicles/vehicle.models';
import { PortalMember, PortalProfile, PortalVehicle } from '../portal.models';
import { PortalService } from '../portal.service';
import { AddMemberDialog } from './add-member-dialog';
import { ChangePasswordDialog } from './change-password-dialog';

@Component({
  selector: 'app-resident-profile-page',
  imports: [AddMemberDialog, ChangePasswordDialog],
  templateUrl: './resident-profile-page.html',
  styleUrl: './resident-profile-page.css',
})
export class ResidentProfilePage {
  private readonly service = inject(PortalService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly profile = signal<PortalProfile | null>(null);
  protected readonly failed = signal(false);
  protected readonly dialog = signal<'member' | 'password' | null>(null);

  protected readonly formatDate = formatDate;
  protected readonly relationLabel = (m: PortalMember): string => (m.relation ? RELATION_LABEL[m.relation] : '');
  protected readonly vehicleLabel = (v: PortalVehicle): string => VEHICLE_TYPE_LABEL[v.type];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.failed.set(false);
    this.service
      .profile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => this.profile.set(profile),
        error: () => this.failed.set(true),
      });
  }

  protected onMemberAdded(): void {
    this.dialog.set(null);
    this.load();
  }

  protected logout(): void {
    this.auth.logout().subscribe({
      next: () => this.router.navigateByUrl('/login'),
      error: (error: unknown) => {
        console.error('Unable to revoke the login session.', error);
        this.router.navigateByUrl('/login');
      },
    });
  }
}

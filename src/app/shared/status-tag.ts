import { Component, computed, input } from '@angular/core';

type Tone = 'red' | 'red-bright' | 'amber' | 'blue' | 'purple' | 'green' | 'grey';

const META: Record<string, { label: string; tone: Tone }> = {
  // Sự cố
  NEW: { label: 'Mới', tone: 'red' },
  ACKNOWLEDGED: { label: 'Đã tiếp nhận', tone: 'amber' },
  IN_PROGRESS: { label: 'Đang xử lý', tone: 'blue' },
  CLOSED: { label: 'Đã đóng', tone: 'green' },
  CANCELLED: { label: 'Đã hủy', tone: 'grey' },
  // Hóa đơn (OVERDUE là trạng thái hiển thị, suy ra từ hạn thanh toán)
  PENDING: { label: 'Chờ thanh toán', tone: 'blue' },
  PAID: { label: 'Đã thanh toán', tone: 'green' },
  OVERDUE: { label: 'Quá hạn', tone: 'red' },
  VOID: { label: 'Đã hủy', tone: 'grey' },
  // Căn hộ
  OCCUPIED: { label: 'Đang ở', tone: 'green' },
  VACANT: { label: 'Trống', tone: 'grey' },
  REPAIRING: { label: 'Đang sửa chữa', tone: 'amber' },
  // Cư dân
  RESIDING: { label: 'Đang cư trú', tone: 'green' },
  MOVED_AWAY: { label: 'Đã chuyển đi', tone: 'grey' },
  // Thẻ xe
  PARKING: { label: 'Đang gửi', tone: 'green' },
  REVOKED: { label: 'Đã thu hồi', tone: 'grey' },
  // Cư trú và tài khoản
  HEAD: { label: 'Chủ hộ', tone: 'green' },
  ACTIVE: { label: 'Hoạt động', tone: 'green' },
  LOCKED: { label: 'Đã khóa', tone: 'red-bright' },
};

@Component({
  selector: 'app-status-tag',
  template: `<span class="tag" [class]="'tag tag--' + meta().tone">{{ meta().label }}</span>`,
  styles: `
    .tag {
      display: inline-block;
      padding: 2px 9px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      border-radius: 999px;
    }
    .tag--red { color: #9c2f25; background: #fde8e6; }
    .tag--red-bright { color: #dc2626; background: #fee2e2; }
    .tag--amber { color: #7a4f00; background: #fff1d6; }
    .tag--blue { color: #1f4f93; background: #e0ecfb; }
    .tag--purple { color: #5b3a99; background: #efe6fb; }
    .tag--green { color: #2f5a45; background: #e0f0e8; }
    .tag--grey { color: #4d4d4d; background: #ececec; }
  `,
})
export class StatusTag {
  readonly status = input.required<string>();
  protected readonly meta = computed(
    () => META[this.status()] ?? { label: this.status(), tone: 'grey' as Tone },
  );
}

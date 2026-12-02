export type EndReason = 'MOVED_OUT' | 'MOVED_APARTMENT' | 'OTHER';

export const END_REASONS: { value: EndReason; label: string }[] = [
  { value: 'MOVED_OUT', label: 'Chuyển đi' },
  { value: 'MOVED_APARTMENT', label: 'Chuyển sang căn khác' },
  { value: 'OTHER', label: 'Khác' },
];

export type VehicleAction =
  | { vehicleId: string; action: 'REVOKE' }
  | { vehicleId: string; action: 'TRANSFER'; transferToResidentId: string };

/** Body của POST /api/v1/manager/residencies/{id}/move-out */
export interface MoveOutRequest {
  /** yyyy-MM-dd */
  endDate: string;
  endReason: EndReason;
  /** Chỉ khi người rời đi là chủ hộ và căn vẫn còn người ở. */
  newHead?: {
    residentId: string;
    /** Chỉ khi chủ hộ mới chưa có tài khoản. */
    account?: { username: string; temporaryPassword: string };
  };
  /** Mỗi thẻ xe đang gửi của người rời đi phải được thu hồi hoặc chuyển cho người khác. */
  vehicleActions: VehicleAction[];
}

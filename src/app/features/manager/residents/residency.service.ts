import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { MoveOutRequest } from './residency.models';

@Injectable({ providedIn: 'root' })
export class ResidencyService {
  private readonly http = inject(HttpClient);

  /**
   * Ghi nhận chuyển đi. Trả 409 khi tên đăng nhập của chủ hộ mới đã tồn tại,
   * 422 khi thiếu chủ hộ mới hoặc còn thẻ xe chưa xử lý.
   */
  moveOut(residencyId: string, body: MoveOutRequest): Observable<void> {
    const request = {
      ...body,
      newHead: body.newHead
        ? {
            residentId: body.newHead.residentId,
            username: body.newHead.account?.username,
            temporaryPassword: body.newHead.account?.temporaryPassword,
          }
        : null,
    };
    return this.http.post<void>(
      `/api/v1/manager/residencies/${residencyId}/move-out`,
      request,
    );
  }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, switchMap } from 'rxjs';

export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface UploadSlot {
  storageKey: string;
  uploadUrl: string;
}

/** Tải ảnh lên kho lưu trữ (S3 hoặc MinIO) bằng URL ký sẵn, trả về storageKey để gắn vào yêu cầu. */
@Injectable({ providedIn: 'root' })
export class FileService {
  private readonly http = inject(HttpClient);

  upload(files: File[]): Observable<string[]> {
    return this.http
      .post<{ uploads: UploadSlot[] }>('/api/v1/files/upload-urls', {
        files: files.map((f) => ({ name: f.name, contentType: f.type })),
      })
      .pipe(
        switchMap(({ uploads }) =>
          forkJoin(
            uploads.map((slot, i) =>
              this.http
                .put(slot.uploadUrl, files[i], {
                  headers: { 'Content-Type': files[i].type },
                  responseType: 'text',
                })
                .pipe(map(() => slot.storageKey)),
            ),
          ),
        ),
      );
  }
}

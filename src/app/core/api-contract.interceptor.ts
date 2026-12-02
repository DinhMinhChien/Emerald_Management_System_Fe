import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizePages(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizePages);
  if (!isRecord(value)) return value;

  const normalized = Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, normalizePages(item)]),
  );
  if (
    Array.isArray(normalized['items']) &&
    typeof normalized['pageNumber'] === 'number' &&
    typeof normalized['pageSize'] === 'number'
  ) {
    normalized['page'] = normalized['pageNumber'];
    normalized['size'] = normalized['pageSize'];
  }
  return normalized;
}

export const apiContractInterceptor: HttpInterceptorFn = (req, next) => {
  let request = req;
  if (req.url.startsWith('/api/v1')) {
    let params = req.params;
    if (params.has('page')) {
      params = params.set('pageNumber', params.get('page') ?? '1').delete('page');
    }
    if (params.has('size')) {
      params = params.set('pageSize', params.get('size') ?? '15').delete('size');
    }
    if (params !== req.params) request = req.clone({ params });
  }

  return next(request).pipe(
    map((event) => {
      if (!(event instanceof HttpResponse) || event.body === null || req.responseType !== 'json') {
        return event;
      }

      const body = event.body;
      const data =
        isRecord(body) && 'meta' in body && 'data' in body ? body['data'] : body;
      return event.clone({ body: normalizePages(data) });
    }),
  );
};

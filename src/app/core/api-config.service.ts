import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

interface RuntimeConfig {
  apiBaseUrl: string;
  webSocketUrl: string;
}

function isRuntimeConfig(value: unknown): value is RuntimeConfig {
  if (typeof value !== 'object' || value === null) return false;
  const config = value as Record<string, unknown>;
  return typeof config['apiBaseUrl'] === 'string' && typeof config['webSocketUrl'] === 'string';
}

function normalizeApiBaseUrl(value: string): string {
  const baseUrl = value.trim().replace(/\/+$/, '');
  if (!baseUrl) return '';

  const parsed = new URL(baseUrl);
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.search || parsed.hash) {
    throw new Error('API_BASE_URL must be an HTTP(S) URL without a query or fragment.');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

function normalizeWebSocketUrl(value: string): string {
  const url = value.trim();
  if (!url) return '';

  const parsed = new URL(url);
  if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
    throw new Error('WS_BASE_URL must use the ws:// or wss:// protocol.');
  }
  return parsed.toString();
}

@Injectable({ providedIn: 'root' })
export class ApiConfigService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private apiBaseUrl = '';
  private configuredWebSocketUrl = '';

  async load(): Promise<void> {
    try {
      const config = await firstValueFrom(this.http.get<unknown>('/runtime-config.json'));
      if (!isRuntimeConfig(config)) {
        throw new Error('The runtime configuration has an unexpected shape.');
      }

      this.apiBaseUrl = normalizeApiBaseUrl(config.apiBaseUrl);
      this.configuredWebSocketUrl = normalizeWebSocketUrl(config.webSocketUrl);
    } catch (error) {
      throw new Error('Unable to load or validate /runtime-config.json.', { cause: error });
    }
  }

  apiUrl(path: string): string {
    if (!path.startsWith('/')) throw new Error('API paths must start with "/".');
    return this.apiBaseUrl ? `${this.apiBaseUrl}${path}` : path;
  }

  get webSocketUrl(): string | null {
    if (this.configuredWebSocketUrl) return this.configuredWebSocketUrl;

    const location = this.document.defaultView?.location;
    const baseUrl = this.apiBaseUrl || location?.href;
    if (!baseUrl) return null;

    const url = new URL('/ws', baseUrl);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.toString();
  }
}

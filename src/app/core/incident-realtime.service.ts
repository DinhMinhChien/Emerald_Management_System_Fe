import { DOCUMENT } from '@angular/common';
import { effect, inject, Injectable } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import { Subject } from 'rxjs';

import { AuthService, Role } from './auth.service';
import { USE_MOCK_API } from './api-mode';
import type { IncidentStatus } from '../shared/status';

export interface IncidentRealtimeEvent {
  eventType: 'CREATED' | 'STATUS_CHANGED';
  incidentId: string;
  apartmentId: string;
  title: string;
  area: string;
  status: IncidentStatus;
  assigneeName: string | null;
  occurredAt: string;
}

function isIncidentRealtimeEvent(value: unknown): value is IncidentRealtimeEvent {
  if (typeof value !== 'object' || value === null) return false;
  const event = value as Record<string, unknown>;
  const status = event['status'];
  return (
    (event['eventType'] === 'CREATED' || event['eventType'] === 'STATUS_CHANGED') &&
    typeof event['incidentId'] === 'string' &&
    typeof event['apartmentId'] === 'string' &&
    typeof event['title'] === 'string' &&
    typeof event['area'] === 'string' &&
    (status === 'NEW' ||
      status === 'ACKNOWLEDGED' ||
      status === 'IN_PROGRESS' ||
      status === 'CLOSED' ||
      status === 'CANCELLED') &&
    (typeof event['assigneeName'] === 'string' || event['assigneeName'] === null) &&
    typeof event['occurredAt'] === 'string'
  );
}

@Injectable({ providedIn: 'root' })
export class IncidentRealtimeService {
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);
  private readonly eventsSubject = new Subject<IncidentRealtimeEvent>();

  readonly events$ = this.eventsSubject.asObservable();

  constructor() {
    effect((onCleanup) => {
      const token = this.auth.accessToken;
      const role = this.auth.role();
      const location = this.document.defaultView?.location;
      if (USE_MOCK_API || !token || !role || !location) return;

      const brokerUrl = new URL('/ws', location.href);
      brokerUrl.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';

      const client = new Client({
        brokerURL: brokerUrl.toString(),
        connectHeaders: { Authorization: `Bearer ${token}` },
        reconnectDelay: 5_000,
        heartbeatIncoming: 10_000,
        heartbeatOutgoing: 10_000,
        debug: () => undefined,
      });

      client.onConnect = () => {
        const destination = subscriptionDestination(role);
        client.subscribe(destination, (message) => this.handleMessage(message));
      };
      client.onStompError = (frame) => {
        console.error('Incident WebSocket broker rejected the connection.', frame.headers, frame.body);
      };
      client.onWebSocketError = (error) => {
        console.error('Incident WebSocket connection failed.', error);
      };

      client.activate();
      onCleanup(() => {
        void client.deactivate().catch((error: unknown) => {
          console.error('Unable to close the incident WebSocket connection.', error);
        });
      });
    });
  }

  private handleMessage(message: IMessage): void {
    let payload: unknown;
    try {
      payload = JSON.parse(message.body);
    } catch (error) {
      console.error('Received an invalid incident WebSocket payload.', error);
      return;
    }

    if (!isIncidentRealtimeEvent(payload)) {
      console.error('Received an incident WebSocket payload with an unexpected shape.', payload);
      return;
    }
    this.eventsSubject.next(payload);
  }
}

function subscriptionDestination(role: Role): string {
  return role === 'MANAGER' ? '/topic/manager/incidents' : '/user/queue/incidents';
}

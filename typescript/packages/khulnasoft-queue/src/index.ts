import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

export interface QueueMessage<T = unknown> {
  id: string;
  body: T;
  topic?: string;
  createdAt?: string;
}

export interface SendMessageOptions {
  topic?: string;
  delaySeconds?: number;
}

export interface ReceiveMessagesOptions {
  topic?: string;
  max?: number;
  visibilityTimeoutSeconds?: number;
}

export type QueueClientOptions = ClientOptions;

/** Queue service client: send/receive/delete messages. */
export class QueueClient {
  private readonly http: KhulnasoftClient;

  constructor(options: QueueClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  async send<T = unknown>(
    body: T,
    options: SendMessageOptions = {},
  ): Promise<QueueMessage<T>> {
    const payload: Record<string, unknown> = { body };
    if (options.topic !== undefined) payload.topic = options.topic;
    if (options.delaySeconds !== undefined) {
      payload.delaySeconds = options.delaySeconds;
    }
    return this.http.post<QueueMessage<T>>('/v1/queue/messages', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async receive<T = unknown>(
    options: ReceiveMessagesOptions = {},
  ): Promise<QueueMessage<T>[]> {
    const query: Record<string, string | number | undefined> = {};
    if (options.topic !== undefined) query.topic = options.topic;
    if (options.max !== undefined) query.max = options.max;
    if (options.visibilityTimeoutSeconds !== undefined) {
      query.visibilityTimeoutSeconds = options.visibilityTimeoutSeconds;
    }
    const res = await this.http.get<{ messages: QueueMessage<T>[] }>(
      '/v1/queue/messages',
      { query },
    );
    return res.messages;
  }

  async ack(messageId: string): Promise<void> {
    await this.http.post(
      `/v1/queue/messages/${encodeURIComponent(messageId)}/ack`,
    );
  }

  async nack(messageId: string): Promise<void> {
    await this.http.post(
      `/v1/queue/messages/${encodeURIComponent(messageId)}/nack`,
    );
  }
}

export function getQueueService(options?: QueueClientOptions): QueueClient {
  return new QueueClient(options);
}

export {
  normalizeName,
  sanitizeName,
  SanitizedName,
  validateName,
  validateSubscriptionPattern,
  validateTopicName,
  VQS_NAME_PATTERN,
} from './names.js';

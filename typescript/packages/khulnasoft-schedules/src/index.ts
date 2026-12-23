import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

export interface Schedule {
  id: string;
  name?: string;
  cron?: string;
  /** ISO 8601 timestamp or duration until next run. */
  nextRunAt?: string;
  enabled?: boolean;
}

export interface CreateScheduleInput {
  name?: string;
  /** Cron expression or ISO timestamp for one-shot schedules. */
  schedule: string;
  /** Payload delivered when the schedule fires. */
  payload?: unknown;
}

export type SchedulesClientOptions = ClientOptions;

/** Schedules service client: cron/one-shot schedule CRUD. */
export class SchedulesClient {
  private readonly http: KhulnasoftClient;

  constructor(options: SchedulesClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  async list(): Promise<Schedule[]> {
    const res = await this.http.get<{ schedules: Schedule[] }>(
      '/v1/schedules',
    );
    return res.schedules;
  }

  async create(input: CreateScheduleInput): Promise<Schedule> {
    return this.http.post<Schedule>('/v1/schedules', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  }

  async get(scheduleId: string): Promise<Schedule> {
    return this.http.get<Schedule>(
      `/v1/schedules/${encodeURIComponent(scheduleId)}`,
    );
  }

  async delete(scheduleId: string): Promise<void> {
    await this.http.delete(
      `/v1/schedules/${encodeURIComponent(scheduleId)}`,
    );
  }

  async pause(scheduleId: string): Promise<Schedule> {
    return this.http.post<Schedule>(
      `/v1/schedules/${encodeURIComponent(scheduleId)}/pause`,
    );
  }

  async resume(scheduleId: string): Promise<Schedule> {
    return this.http.post<Schedule>(
      `/v1/schedules/${encodeURIComponent(scheduleId)}/resume`,
    );
  }
}

export function getSchedulesService(
  options?: SchedulesClientOptions,
): SchedulesClient {
  return new SchedulesClient(options);
}

export * from './models.js';
export {
  clearRegisteredSchedules,
  getRegisteredSchedules,
  schedule,
} from './registry.js';
export type { RegisteredSchedule, ScheduleOptions } from './registry.js';

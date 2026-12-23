import { KhulnasoftServiceOptionsError } from './errors.js';

/** Base class for per-service session options. */
export abstract class ServiceOptions {
  /** Registry key identifying the logical service. */
  static serviceOptionsKey(): typeof ServiceOptions {
    return this;
  }

  /** Instance-side key used when collecting options. */
  get serviceOptionsKey(): typeof ServiceOptions {
    return (this.constructor as typeof ServiceOptions).serviceOptionsKey();
  }
}

export type ServiceOptionsMap = Map<typeof ServiceOptions, ServiceOptions>;

/** Validate a service-options list and key it by logical service. */
export function collectServiceOptions(
  serviceOptions?: readonly ServiceOptions[] | null,
): ServiceOptionsMap {
  const map: ServiceOptionsMap = new Map();
  if (serviceOptions == null) return map;

  for (const option of serviceOptions) {
    if (!(option instanceof ServiceOptions)) {
      throw new KhulnasoftServiceOptionsError(
        'service_options must contain only ServiceOptions instances',
      );
    }
    const key = option.serviceOptionsKey;
    if (map.has(key)) {
      throw new KhulnasoftServiceOptionsError(
        'service_options may contain at most one object per logical service',
      );
    }
    map.set(key, option);
  }
  return map;
}

/** Apply a scoped option list over inherited options by logical service. */
export function mergeServiceOptions(
  inherited: ServiceOptionsMap,
  serviceOptions?: readonly ServiceOptions[] | null,
): ServiceOptionsMap {
  const merged = new Map(inherited);
  for (const [key, value] of collectServiceOptions(serviceOptions)) {
    merged.set(key, value);
  }
  return merged;
}

/** Passport identity models and claim validation. */

export const PASSPORT_ISSUER = 'https://passport.khulnasoft.com';

const OWNER_SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/;

export class PassportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PassportError';
  }
}

export class PassportValidationError extends PassportError {
  constructor(message: string) {
    super(message);
    this.name = 'PassportValidationError';
  }
}

export class PassportIdentityError extends PassportError {
  constructor(message: string) {
    super(message);
    this.name = 'PassportIdentityError';
  }
}

export class PassportVerificationError extends PassportIdentityError {
  constructor(message: string) {
    super(message);
    this.name = 'PassportVerificationError';
  }
}

export type PassportClaims = Record<string, unknown>;

/** Whether `value` is the Passport issuer, root or owner-scoped. */
export function isPassportIssuer(value: unknown): boolean {
  if (value === PASSPORT_ISSUER) return true;
  if (typeof value !== 'string') return false;
  const prefix = `${PASSPORT_ISSUER}/`;
  if (!value.startsWith(prefix)) return false;
  return OWNER_SLUG.test(value.slice(prefix.length));
}

function str(claims: PassportClaims, name: string): string | undefined {
  const v = claims[name];
  return typeof v === 'string' ? v : undefined;
}

export interface PassportOwner {
  slug: string;
  id?: string | undefined;
}

export interface PassportProject {
  id: string;
  name?: string | undefined;
}

export type TokenSource = 'header' | 'cookie' | 'body' | 'query';

export interface PassportIdentityFields {
  subject: string;
  external_subject: string;
  connector_id: string;
  owner: PassportOwner;
  external_issuer?: string;
  email?: string;
  name?: string;
  project?: PassportProject;
  environment?: string;
}

/**
 * Validate that claims are Passport-shaped and derive identity fields.
 * Throws {@link PassportIdentityError} on shape violations.
 */
export function identityFieldsFromClaims(
  claims: PassportClaims,
): PassportIdentityFields {
  if (claims['typ'] !== 'passport') {
    throw new PassportIdentityError(
      'Passport identity token is missing typ "passport"',
    );
  }
  const subject = str(claims, 'sub');
  if (!subject) {
    throw new PassportIdentityError(
      'Passport identity is missing a "sub" claim',
    );
  }
  const issuer = claims['iss'];
  if (!isPassportIssuer(issuer)) {
    throw new PassportIdentityError(
      `Passport identity issuer ${JSON.stringify(issuer)} is not ${PASSPORT_ISSUER} or an owner-scoped issuer under it`,
    );
  }
  const ownerSlug = str(claims, 'owner');
  if (!ownerSlug) {
    throw new PassportIdentityError(
      'Passport identity is missing an "owner" claim',
    );
  }
  const connectorId = str(claims, 'connector_id');
  if (!connectorId) {
    throw new PassportIdentityError(
      'Passport identity is missing a "connector_id" claim',
    );
  }
  const externalSubject = str(claims, 'external_sub');
  if (!externalSubject) {
    throw new PassportIdentityError(
      'Passport identity is missing an "external_sub" claim',
    );
  }
  const projectId = str(claims, 'project_id');

  const fields: PassportIdentityFields = {
    subject,
    external_subject: externalSubject,
    connector_id: connectorId,
    owner: { slug: ownerSlug, ...(str(claims, 'owner_id') !== undefined ? { id: str(claims, 'owner_id') } : {}) },
  };
  const externalIssuer = str(claims, 'external_iss');
  if (externalIssuer !== undefined) fields.external_issuer = externalIssuer;
  const email = str(claims, 'email');
  if (email !== undefined) fields.email = email;
  const name = str(claims, 'name');
  if (name !== undefined) fields.name = name;
  if (projectId !== undefined) {
    const projectName = str(claims, 'project');
    fields.project = {
      id: projectId,
      ...(projectName !== undefined ? { name: projectName } : {}),
    };
  }
  const environment = str(claims, 'environment');
  if (environment !== undefined) fields.environment = environment;
  return fields;
}

/** A verified (or claimed) Passport visitor identity. */
export class PassportIdentity implements PassportIdentityFields {
  readonly subject: string;
  readonly external_subject: string;
  readonly connector_id: string;
  readonly owner: PassportOwner;
  readonly external_issuer?: string;
  readonly email?: string;
  readonly name?: string;
  readonly project?: PassportProject;
  readonly environment?: string;
  readonly tokenSource: TokenSource;
  readonly verified: boolean;
  /** The encoded bearer token, when supplied. Never logged via toJSON. */
  readonly token?: string;
  /** All claims, including ones without a dedicated field. */
  readonly payload: PassportClaims;

  constructor(init: {
    payload: PassportClaims;
    tokenSource: TokenSource;
    verified: boolean;
    token?: string;
  }) {
    const claims = structuredClone(init.payload);
    const fields = identityFieldsFromClaims(claims);
    this.subject = fields.subject;
    this.external_subject = fields.external_subject;
    this.connector_id = fields.connector_id;
    this.owner = fields.owner;
    if (fields.external_issuer !== undefined) {
      this.external_issuer = fields.external_issuer;
    }
    if (fields.email !== undefined) this.email = fields.email;
    if (fields.name !== undefined) this.name = fields.name;
    if (fields.project !== undefined) this.project = fields.project;
    if (fields.environment !== undefined) {
      this.environment = fields.environment;
    }
    this.tokenSource = init.tokenSource;
    this.verified = init.verified;
    if (init.token !== undefined) this.token = init.token;
    this.payload = claims;
  }

  /** Identity equality ignores `payload` and `token`, like Python. */
  equals(other: PassportIdentity): boolean {
    return (
      this.subject === other.subject &&
      this.external_subject === other.external_subject &&
      this.connector_id === other.connector_id &&
      this.owner.slug === other.owner.slug &&
      this.owner.id === other.owner.id &&
      this.external_issuer === other.external_issuer &&
      this.email === other.email &&
      this.name === other.name &&
      this.project?.id === other.project?.id &&
      this.environment === other.environment &&
      this.tokenSource === other.tokenSource &&
      this.verified === other.verified
    );
  }

  /** Serialize without the bearer token. */
  toJSON(): Record<string, unknown> {
    const out: Record<string, unknown> = {
      subject: this.subject,
      external_subject: this.external_subject,
      connector_id: this.connector_id,
      owner: this.owner,
      tokenSource: this.tokenSource,
      verified: this.verified,
      payload: this.payload,
    };
    if (this.external_issuer !== undefined) out.external_issuer = this.external_issuer;
    if (this.email !== undefined) out.email = this.email;
    if (this.name !== undefined) out.name = this.name;
    if (this.project !== undefined) out.project = this.project;
    if (this.environment !== undefined) out.environment = this.environment;
    return out;
  }
}

const DEV_ENV: Record<string, string[]> = {
  owner: ['KHULNASOFT_PASSPORT_DEV_OWNER'],
  owner_id: ['KHULNASOFT_PASSPORT_DEV_OWNER_ID'],
  connector_id: ['KHULNASOFT_PASSPORT_DEV_CONNECTOR_ID'],
  external_issuer: ['KHULNASOFT_PASSPORT_DEV_EXTERNAL_ISSUER'],
  external_subject: ['KHULNASOFT_PASSPORT_DEV_EXTERNAL_SUBJECT'],
  environment: ['KHULNASOFT_PASSPORT_DEV_ENVIRONMENT'],
  project: ['KHULNASOFT_PASSPORT_DEV_PROJECT'],
  project_id: ['KHULNASOFT_PASSPORT_DEV_PROJECT_ID'],
};

/** Development identity synthesized for local runs. */
export class PassportDevelopmentIdentity {
  readonly owner: string;
  readonly owner_id: string | undefined;
  readonly connector_id: string;
  readonly external_issuer: string | undefined;
  readonly external_subject: string;
  readonly environment: string;
  readonly project: string;
  readonly project_id: string | undefined;
  readonly issuer: string;
  readonly audience: string;

  constructor(overrides: Partial<{
    owner: string;
    owner_id: string | null;
    connector_id: string;
    external_issuer: string | null;
    external_subject: string;
    environment: string;
    project: string;
    project_id: string | null;
  }> = {}, env: NodeJS.ProcessEnv = process.env) {
    const fromEnv = (names: string[]): string | undefined => {
      for (const v of names) {
        const val = env[v];
        if (val !== undefined && val !== '') return val;
      }
      return undefined;
    };
    const pick = <K extends keyof typeof DEV_ENV>(
      key: K,
      explicit: string | null | undefined,
      fallback: string,
    ): string | undefined => {
      if (explicit === null) return undefined;
      if (explicit !== undefined) return explicit;
      return fromEnv(DEV_ENV[key]!) ?? fallback;
    };

    this.owner = pick('owner', overrides.owner, 'local')!;
    const ownerId = pick('owner_id', overrides.owner_id, '');
    this.owner_id = ownerId === '' ? undefined : ownerId;
    this.connector_id = pick('connector_id', overrides.connector_id, 'local')!;
    this.external_subject = pick('external_subject', overrides.external_subject, 'test-user')!;
    this.environment = pick('environment', overrides.environment, 'development')!;
    this.project = pick('project', overrides.project, 'local')!;
    this.external_issuer =
      overrides.external_issuer === null
        ? undefined
        : (overrides.external_issuer ?? fromEnv(DEV_ENV['external_issuer']!));
    const projectId = pick('project_id', overrides.project_id, '');
    this.project_id = projectId === '' ? undefined : projectId;
    this.issuer = `${PASSPORT_ISSUER}/${this.owner}`;
    this.audience = `https://khulnasoft.com/${this.owner}/${this.project}/${this.environment}`;
  }

  /** Render as Passport token claims. */
  toClaims(): PassportClaims {
    const subject = `owner:${this.owner}:connector:${this.connector_id}:principal:${this.external_subject}`;
    const claims: PassportClaims = {
      iss: this.issuer,
      aud: this.audience,
      owner: this.owner,
      connector_id: this.connector_id,
      external_sub: this.external_subject,
      environment: this.environment,
      project: this.project,
      email: 'test-user@passport.local',
      name: 'Test User',
      scope: subject,
      sub: subject,
      typ: 'passport',
    };
    if (this.owner_id !== undefined) claims['owner_id'] = this.owner_id;
    if (this.external_issuer !== undefined) {
      claims['external_iss'] = this.external_issuer;
    }
    if (this.project_id !== undefined) claims['project_id'] = this.project_id;
    return claims;
  }
}

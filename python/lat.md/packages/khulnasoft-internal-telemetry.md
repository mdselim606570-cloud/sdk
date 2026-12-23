# khulnasoft-internal-telemetry

Opt-out usage telemetry for SDK operations, batched in process and flushed at exit.

Lives in [[src/khulnasoft-internal-telemetry]] and is exposed as [[src/khulnasoft-internal-telemetry/khulnasoft/internal/telemetry/__init__.py|khulnasoft.internal.telemetry]]. Used by [[khulnasoft-platform]] (deployments, projects) and [[khulnasoft-cache]].

## Event collection

Operations record events through one tracker; the client buffers them and sends a batch when the process exits.

[[src/khulnasoft-internal-telemetry/khulnasoft/internal/telemetry/tracker.py#track]] and the `telemetry` decorator are the only entry points packages use. [[src/khulnasoft-internal-telemetry/khulnasoft/internal/telemetry/client.py#TelemetryClient]] attaches a per-process session ID and registers an `atexit` flush. Event fields pass through a whitelist rather than being forwarded wholesale. Team and project IDs come from [[src/khulnasoft-internal-telemetry/khulnasoft/internal/telemetry/credentials.py#extract_credentials]].

## Opting out

Telemetry is controlled entirely by environment variables, so it can be disabled without code changes.

`KHULNASOFT_TELEMETRY_DISABLED=1` disables collection, `KHULNASOFT_TELEMETRY_DEBUG=1` prints delivery results and errors, and `KHULNASOFT_TELEMETRY_BRIDGE_URL` overrides the endpoint. Tracking and delivery failures are swallowed so telemetry can never break the operation being tracked.

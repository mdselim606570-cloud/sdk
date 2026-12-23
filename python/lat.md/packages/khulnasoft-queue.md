# khulnasoft-queue

Client for KhulnaSoft Queues: publish to topics, consume through push-triggered Functions or polling, and emulate the service locally.

Lives in [[src/khulnasoft-queue]] and is exposed as [[src/khulnasoft-queue/khulnasoft/queue/__init__.py|khulnasoft.queue]] (async) and [[src/khulnasoft-queue/khulnasoft/queue/sync.py|khulnasoft.queue.sync]]. [[khulnasoft-workflow]] and every framework integration build on it.

## Delivery model

Delivery is at least once, and a message stays invisible to other consumers only while its processing lease is alive.

A message is sent to a topic and delivered once per consumer group, so separate groups fan out while consumers in the same group compete. A received message is leased: until the lease expires or is extended, nobody else can claim it. It is then acknowledged, made visible again after a delay, or left to expire and be redelivered. Handlers must therefore be idempotent. `send` accepts an `idempotency_key` to deduplicate publishes, as well as `delay` and `retention`.

Messages can only be received in the region they were sent to. Push delivery handles this automatically; polling code must pin one region for both sending and receiving.

## Client and HTTP runtime

The queue client carries its own HTTP layer rather than the shared [[khulnasoft-internal-core]] transports and sessions.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/client.py#BaseQueueClient]] holds the business logic, and the async [[src/khulnasoft-queue/khulnasoft/queue/_internal/client.py#QueueClient]] and [[src/khulnasoft-queue/khulnasoft/queue/_internal/client_sync.py#QueueClient|sync QueueClient]] specialize it. The sync client runs the shared coroutines through the package's own [[src/khulnasoft-queue/khulnasoft/queue/_internal/asynctools.py#iter_coroutine]]. Requests go through [[src/khulnasoft-queue/khulnasoft/queue/_internal/http.py#BaseQueueRuntime]], which accepts any HTTPX-compatible client factory. It parses multipart receive responses and streams bodies itself, and borrows only the legacy `httpx` client detection from [[khulnasoft-internal-core]].

[[src/khulnasoft-queue/khulnasoft/queue/_internal/multipart.py#_MultipartParser]] passes header count and size limits to `python-multipart`. The minimum in [[src/khulnasoft-queue/pyproject.toml]] is the first release that accepts both limits. When the input ends before the closing boundary, [[src/khulnasoft-queue/khulnasoft/queue/_internal/multipart.py#_MultipartParser#_advance]] calls `finalize()` first, because `python-multipart` 0.0.37 treats bytes before the first boundary as a preamble and reports a body with no boundary only there. Parse errors from `write()` and `finalize()` map to the same `ProtocolError` messages, and a truncated stream is still an unexpected end.

Configuration resolves from arguments first, then the environment:

- [[src/khulnasoft-queue/khulnasoft/queue/_internal/config.py#resolve_region]] uses `KHULNASOFT_REGION`.
- [[src/khulnasoft-queue/khulnasoft/queue/_internal/config.py#resolve_base_url]] defaults to `https://<region>.khulnasoft-queue.com/`, and accepts a fixed URL, a `{region}` template, or a callable.
- [[src/khulnasoft-queue/khulnasoft/queue/_internal/config.py#resolve_token]] takes `KHULNASOFT_QUEUE_TOKEN`, then the [[khulnasoft-oidc]] token.
- [[src/khulnasoft-queue/khulnasoft/queue/_internal/config.py#resolve_deployment]] pins the current deployment from `KHULNASOFT_DEPLOYMENT_ID`, unless the caller passes `ALL_DEPLOYMENTS` or an explicit ID.

## Subscriptions

`@subscribe` declares handlers in a process-wide registry, which both push delivery and the KhulnaSoft build read.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/subscribers.py#subscribe]] records a [[src/khulnasoft-queue/khulnasoft/queue/_internal/subscribers.py#Subscription]] for a topic and consumer group, along with delivery tuning: `retry_after`, `initial_delay`, `max_concurrency`, and `max_attempts`. Topic patterns ending in `*` match prefixes, and a bare `*` is a catch-all. Overlapping registrations raise `DuplicateSubscriptionError`. Handlers are held by weak reference, so registering does not keep a function alive.

A project declares a subscriber entrypoint under `[[tool.khulnasoft.subscribers]]` in `pyproject.toml`. At build time, KhulnaSoft imports that module, reads its registered subscriptions, and compiles them into a queue-triggered Function, so no `khulnasoft.json` trigger configuration is needed. The framework integrations register their own queues in this same registry.

## Payload transports

The handler's type annotation, or a typed topic, selects how payloads are serialized, so typed messages need no extra configuration.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/transports.py#receive_transport_for_annotation]] maps annotations to transports:

- Plain JSON values use raw JSON.
- Pydantic models and other structured types use JSON with validation on receive (the `typed` extra).
- `bytes` and `str` are buffered.
- `Iterable`/`AsyncIterable` of `bytes` or `str` are streamed, for large payloads.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/types.py#Topic]] carries a payload type or an explicit transport, so senders and handlers can agree on custom serialization. A handler may instead take a [[src/khulnasoft-queue/khulnasoft/queue/_internal/types.py#Message]] to receive the payload together with its [[src/khulnasoft-queue/khulnasoft/queue/_internal/types.py#MessageMetadata]], such as the delivery count.

Topic names must match `[A-Za-z0-9_-]+`. [[src/khulnasoft-queue/khulnasoft/queue/_internal/names.py#sanitize_name]] reversibly escapes arbitrary names into a [[src/khulnasoft-queue/khulnasoft/queue/_internal/names.py#SanitizedName]]; consumer groups are always sanitized.

## Push delivery

On KhulnaSoft, the queue service calls the subscriber Function, and the SDK owns the delivery lifecycle around the user's handlers.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/api_async.py#accept_and_handle]] parses the callback ([[src/khulnasoft-queue/khulnasoft/queue/_internal/push.py#parse_push_delivery]]), starts lease renewal, and dispatches every subscription matching the topic. When they all return, it acknowledges the message. If no subscription matches, it raises `UnhandledMessageError`.

Handlers steer the outcome with [[src/khulnasoft-queue/khulnasoft/queue/_internal/types.py#QueueDirective]] exceptions:

- Any other exception reports failure; the message is redelivered after the subscription's `retry_after`.
- [[src/khulnasoft-queue/khulnasoft/queue/_internal/types.py#RetryAfter]] stops dispatch and makes the message visible again after a chosen delay. The SDK performs that update before reporting success.
- [[src/khulnasoft-queue/khulnasoft/queue/_internal/types.py#Handoff]] stops dispatch and leaves the lease open for an external system to finish. [[khulnasoft-celery]] and [[khulnasoft-dramatiq]] use it after passing a delivery to their frameworks' own acknowledgement machinery.

## Lease renewal

Leases are extended in the background while handlers run, through one process-wide worker shared by sync and async callers.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/lease.py#LeaseRenewal]] registers a message with a daemon thread running an AnyIO worker, which runs one renewal task per message. Starting a renewal waits for the worker to schedule it, but not for the first extension, so handler startup never waits on renewal network I/O.

Acknowledgement stops renewal without waiting and cancels any in-flight extension, because a late renewal after acknowledgement is harmless. The `RetryAfter` and `Handoff` paths wait for the stop instead, and a waited stop lets an in-flight extension finish rather than cancelling it: a request the service has already received cannot be retracted, so only its completion guarantees a late renewal cannot overwrite the explicit visibility change. An extension that outlasts the stop timeout is cancelled. Each renewal handle is single-use, and at most one extension per message is in flight.

## Polling

Off KhulnaSoft, or for self-hosted workers, consumers poll the service instead of being invoked.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/api_async.py#poll]] makes one request for up to `limit` messages and yields deliveries; it never blocks waiting for new messages. Each [[src/khulnasoft-queue/khulnasoft/queue/_internal/client.py#Delivery]] is a context manager: entering starts lease renewal, a clean exit acknowledges, and an exception leaves the message unacknowledged for redelivery. [[src/khulnasoft-queue/khulnasoft/queue/_internal/api_async.py#poll_and_handle]] runs a loop that dispatches to a subscriber. The sync variant runs on a thread ([[src/khulnasoft-queue/khulnasoft/queue/_internal/polling.py#start_sync_polling_thread]]). Wildcard subscriptions cannot be polled without explicit concrete topics.

## Local emulation

An in-process emulation of the queue service exercises the same client, push, lease, and acknowledgement paths without a deployment.

[[src/khulnasoft-queue/khulnasoft/queue/_internal/embedded.py#embedded_queue_service]] runs [[src/khulnasoft-queue/khulnasoft/queue/_internal/embedded.py#EmbeddedQueueServer]] with a dispatcher that invokes subscribers through `accept_and_handle`, using synthetic push headers. Failures retry through lease expiry or visibility changes, just as they do in production. [[khulnasoft-workflow]]'s local world is built on it.

Like the service, [[src/khulnasoft-queue/khulnasoft/queue/_internal/embedded.py#EmbeddedQueueServer#put]] deduplicates by idempotency key alone within a topic and deployment, whatever the payload, for as long as the original message lives. A duplicate is never delivered, and receiving it by ID redirects to the original.

The [[src/khulnasoft-queue/khulnasoft/queue/testing/pytest.py#embedded_queue_server]] fixture shares one server per test session and resets it between tests. If that server stops serving mid-session, the fixture fails each later test with the reason it stopped ([[src/khulnasoft-queue/khulnasoft/queue/_internal/embedded.py#EmbeddedQueueDevServer#ensure_running]]), rather than letting them fail one by one on connection errors. The `devserver` extra serves the same emulation over HTTP (`python -m khulnasoft.queue.devserver`) for cross-process and cross-language development.

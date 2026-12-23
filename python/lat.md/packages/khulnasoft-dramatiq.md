# khulnasoft-dramatiq

Dramatiq on KhulnaSoft: a broker backed by KhulnaSoft Queues and a results backend backed by Runtime Cache.

Lives in [[integrations/khulnasoft-dramatiq]] and is exposed as [[integrations/khulnasoft-dramatiq/khulnasoft/integrations/dramatiq/__init__.py|khulnasoft.integrations.dramatiq]]. It builds on [[khulnasoft-queue]] and [[khulnasoft-cache]].

## Broker

The broker forwards client options to a KhulnaSoft Queue client and maps each Dramatiq queue, including its delay queue, to a topic.

[[integrations/khulnasoft-dramatiq/khulnasoft/integrations/dramatiq/_broker.py#KhulnaSoftQueueBroker]] accepts queue client options (token, region, base URL, deployment, timeout, headers) and broker options (consumer group, retention, lease duration, requeue delay, middleware). Workers share the consumer group `dramatiq` by default.

Each declared queue also declares Dramatiq's delay queue: `default` maps to the topics `default` and the sanitized `default_DDQ`. Retries and delayed messages travel through the delay topic, so subscriber registration has to cover both. [[integrations/khulnasoft-dramatiq/khulnasoft/integrations/dramatiq/_broker.py#register_dramatiq_queues]] registers every declared queue as a [[khulnasoft-queue#Subscriptions|subscription]], and a `[[tool.khulnasoft.subscribers]]` entry points at the broker.

Constructing the broker explicitly is the recommended setup. [[integrations/khulnasoft-dramatiq/khulnasoft/integrations/dramatiq/_broker.py#install_khulnasoft_dramatiq_integration]] installs a default broker only when no global broker exists yet. KhulnaSoft Functions install the integration before user code runs, so options passed to a later installer call have no effect there.

## Push delivery

Push deliveries are handed to Dramatiq's own consumers and settled before the invocation returns, as in [[khulnasoft-celery#Push and poll delivery]].

`handle_push_message` waits in-request for a consumer to accept the delivery, within a handoff budget, and falls back to `RetryAfter` if none does. It then waits for the message to settle and raises `Handoff`, leaving acknowledgement to Dramatiq. Push is used when `KHULNASOFT` is truthy and polling otherwise; `poll=True` or `poll=False` forces a mode. `KHULNASOFT_DRAMATIQ_DEBUG=1` enables debug logging for the integration and Dramatiq's worker loggers.

## Results

Actor results can be stored in Runtime Cache through Dramatiq's results middleware.

[[integrations/khulnasoft-dramatiq/khulnasoft/integrations/dramatiq/_result_backend.py#KhulnaSoftRuntimeCacheBackend]] plugs into `dramatiq.results.Results`. Like every Runtime Cache-backed store, results expire and are not durable.

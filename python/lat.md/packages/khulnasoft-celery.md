# khulnasoft-celery

Celery on Khulnasoft: a Kombu broker transport backed by Khulnasoft Queues and a result backend backed by Runtime Cache.

Lives in [[integrations/khulnasoft-celery]] and is exposed as [[integrations/khulnasoft-celery/khulnasoft/integrations/celery/__init__.py|khulnasoft.integrations.celery]]. It builds on [[khulnasoft-queue]] and [[khulnasoft-cache]].

## Installation and defaults

One installer wires Celery's defaults to Khulnasoft, without overriding anything the application already configured.

[[integrations/khulnasoft-celery/khulnasoft/integrations/celery/__init__.py#install_khulnasoft_celery_integration]] sets `broker_url` to `khulnasoft://` and `result_backend` to `khulnasoft-runtime-cache://`, but only where Celery has no default yet; each can be opted out. It also registers the app's queues as [[khulnasoft-queue#Subscriptions]], so the Khulnasoft build can compile a `[[tool.khulnasoft.subscribers]]` entry pointing at the Celery app into a queue-triggered Function. [[integrations/khulnasoft-celery/khulnasoft/integrations/celery/_broker.py#register_celery_app_queues]] does this manually when automatic registration is off.

The minimum in [[integrations/khulnasoft-celery/pyproject.toml]] excludes Celery 5.3.0, whose shared configuration observers retain closed apps after [[integrations/khulnasoft-celery/khulnasoft/integrations/celery/_broker.py#_app_queue_names]] reads their AMQP queues.

## Topics and consumer groups

Celery queues map onto Khulnasoft Queue topics, and consumer groups decide between competing workers and fan-out.

Named apps use app-prefixed topics: `Celery("my_app")` maps queue `emails` to the sanitized topic `celery-my__app-emails`. Unnamed apps use unprefixed topics, and `queue_name_prefix` overrides the prefix. Workers share the consumer group `celery` by default, so they compete for tasks; giving workers different groups produces fan-out copies.

## Push and poll delivery

The `khulnasoft://` transport delivers by push on Khulnasoft and by polling elsewhere; explicit schemes force either mode.

[[integrations/khulnasoft-celery/khulnasoft/integrations/celery/__init__.py#KhulnasoftQueueTransport]] picks push when `KHULNASOFT` is truthy and polling otherwise. `khulnasoft-push://` ([[integrations/khulnasoft-celery/khulnasoft/integrations/celery/__init__.py#KhulnasoftQueuePushTransport]]) and `khulnasoft-poll://` ([[integrations/khulnasoft-celery/khulnasoft/integrations/celery/__init__.py#KhulnasoftQueuePollTransport]]) force one mode.

In push mode, a delivery is handed into Kombu, and the handler raises [[khulnasoft-queue#Push delivery|Handoff]] so that Celery, not the queue SDK, owns acknowledgement. Two details matter on Khulnasoft:

- If the embedded worker has no prefetch capacity yet, the handler waits in-request, up to a budget (30 seconds by default), before bouncing the delivery with `RetryAfter`. Server-paced redelivery can take up to the remaining visibility timeout, so waiting is usually cheaper.
- Celery normally drains acknowledgements from its consumer loop, but that thread is suspended between requests. The handler therefore settles the acknowledgement or reject before the push invocation returns; otherwise the lease would expire and the task would run again.

## Result backend

Task results live in Runtime Cache, which makes them expiring rather than durable.

[[integrations/khulnasoft-celery/khulnasoft/integrations/celery/_result_backend.py#KhulnasoftRuntimeCacheBackend]] stores results under an app-scoped namespace (`celery-results-<app>`). Their TTL defaults to Celery's `result_expires`. Binary serializers such as pickle are wrapped in base64, because the cache accepts only JSON-compatible values. Missing entries read as pending. There are no native bulk fetches and no increment-backed chord counters, because Runtime Cache is a single-key API.

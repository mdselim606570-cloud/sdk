# khulnasoft-apscheduler

Runs APScheduler 3.x schedules as one durable chain of delayed Khulnasoft Queue messages per deployment, on a managed job store in Runtime Cache.

Lives in [[integrations/khulnasoft-apscheduler]] and is exposed as [[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/__init__.py|khulnasoft.integrations.apscheduler]]. The full state machine and failure model are in [[integrations/khulnasoft-apscheduler/SCHEDULER.md]]. It builds on [[khulnasoft-queue]] and [[khulnasoft-cache]].

## Subscriber contract

Applications declare an ordinary scheduler; the builder activates the integration, which registers internal start and wake subscriptions on it.

The project's `[[tool.khulnasoft.subscribers]]` entry points at the scheduler object. Before importing it for discovery, the Khulnasoft builder activates the integration ([[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_adapter.py#install_khulnasoft_apscheduler_integration]]). The scheduler then registers two [[khulnasoft-queue#Subscriptions|subscriptions]] through [[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_subscriber.py#register_scheduler]]: *start* activates a generation and reserves its first wake, and *wake* evaluates due jobs and reserves the next wake. Topic names are implementation details that applications never configure.

The scheduler's durable identity is the builder-assigned subscriber ID, not the entrypoint, so renaming a variable or moving a module never orphans its state. The `scheduler_id` option pins an identity explicitly. Imports during discovery have no external effects.

## Wake chain

A wake message asks the scheduler to evaluate every job at one logical time, rather than representing a single job.

[[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_adapter.py#SchedulerAdapter]] processes each wake, runs due jobs on [[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_executor.py#KhulnasoftInlineExecutor]], and publishes exactly one successor timed for the next due job. Chain progress travels in the messages themselves. Racing finishers compute the same canonical successor under the same idempotency key, so the queue accepts it once, and an evicted cache document cannot fork or strand the chain. There is no idle heartbeat: the chain sleeps until the next job is due.

Only the current [[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_types.py#WakeToken]] can run and reserve a successor. `pause()` fences the current generation, and `resume()` creates a new one, skipping occurrences that fell inside the pause. These are chain guarantees, not exactly-once execution: delivery is at least once, so jobs must be idempotent.

## Managed job store

Runtime Cache is evictable and per-region, so each guarantee is carried by something that can actually keep it.

- Jobs declared in code are durable because the code is the backup: reconciliation rewrites them whenever the store's documents are missing.
- Jobs added at runtime and lifecycle flags are best-effort and can be lost to eviction. `pause()` also publishes a queue-borne control message so it reaches the process serving the chain.
- Under `khulnasoft dev`, the cache falls back to process memory, which gives a zero-infrastructure development mode.

The store lives under [[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_backends/cache]]. Stores under other aliases are read-only source stores whose schedules an external system owns.

## Activation and environments

Production schedulers activate on their first real request; preview schedulers are inactive unless the project opts in.

[[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_automatic.py#register_automatic_activation]] defers the first durable transition until the runtime has installed the request's OIDC credentials, so builds never enqueue messages. A deployment that has never received a request cannot start on its own.

State is scoped by environment in production and by deployment in previews ([[integrations/khulnasoft-apscheduler/khulnasoft/integrations/apscheduler/_options.py#resolve_state_scope]]). Preview scheduling, when enabled under `[tool.khulnasoft.apscheduler.previews]`, has an idle timeout renewed by incoming requests. One production deployment owns the chain at a time; taking ownership syncs the store to that code's declarations, and a demoted deployment's actions are inert.

## Restrictions

The first version deliberately narrows APScheduler's surface to what the durable chain can guarantee.

It supports APScheduler 3.x only, with the managed store as the sole `default` store and the default inline executor; other executors and third-party default stores are rejected. Jobs declared in code need explicit stable IDs. Runtime job changes require the scheduler to be active in that Function instance, either automatically or after an explicit `scheduler.start()`.

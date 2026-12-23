# khulnasoft-schedules

Client for KhulnaSoft Schedules: declares schedules in code, manages them through the Schedules API, and reads the current firing.

Lives in [[src/khulnasoft-schedules]] and is exposed as [[src/khulnasoft-schedules/khulnasoft/schedules/__init__.py|khulnasoft.schedules]] (async) and [[src/khulnasoft-schedules/khulnasoft/schedules/sync.py|khulnasoft.schedules.sync]], which use identical names and arguments. It follows the TypeScript `@khulnasoft/schedules` wire contract, as of version 0.0.3.

## Layering

Schedules follows [[runtime#Service packages]]: one async-only service, thin sync and async runtimes, and an API client that owns the wire format.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/service.py#SchedulesService]] validates arguments and makes the decisions a request depends on, such as the timezone of a one-off. It passes Python values to [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/api_client.py#SchedulesApiClient]], whose request models, such as [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/api_client.py#_UpdateScheduleRequest]], render field names, the crontab string, the one-off wall-clock time, jitter minutes, and `until` milliseconds. On PATCH, `None` is sent as `null` to remove a jitter or payload, and an omitted field is left unchanged. The API client also maps error responses to [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#SchedulesApiError]], with the API's error `code` and `Retry-After` seconds. A 404 raises [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#ScheduleNotFoundError]], which is also a `LookupError`.

Responses are parsed strictly: a schedule with an unrecognized target or a cron expression [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/models.py#Cron]] cannot parse raises [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#SchedulesResponseError]]. Static schedules declared in `khulnasoft.json` target functions and paths, so those targets parse even though creation only accepts queue topics.

## Expressions

A schedule fires on a cron cadence or once at a wall-clock time in an IANA timezone.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/models.py#Cron]] holds the five crontab fields, after APScheduler's `CronTrigger`: omitted fields default to `*`, except fields less significant than every field set, which default to their minimum, so `Cron(hour=3)` fires once a day. `day_of_week` always defaults to `*`. Fields accept only numbers, `*`, `,`, `-`, and `/`, which is what the service accepts. Each number must be in the field's range, a range must not end before it starts, and a step must not be zero; the service rejects all of these too, so responses still parse. A crontab string passed as `cron=` is parsed into a `Cron` first, so a malformed one fails before any request.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/service.py#resolve_one_off]] renders a one-off `at` as the wall-clock time and timezone name the service stores. An aware `at` supplies its own `ZoneInfo` name, a naive one needs `timezone=`, and a fixed offset other than UTC is rejected because it carries no name. The service has minute precision, so a time with seconds is rounded up: the firing never runs before `at`, and an `at` in the future never becomes one in the past.

## Credentials

Requests send the deployment's KhulnaSoft OIDC token, unless the session's options supply a `credentials_factory` or `khulnasoft dev` serves a local API.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/options.py#SchedulesServiceOptions]] takes an async factory and [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/options.py#SyncSchedulesServiceOptions]] a plain one, which `khulnasoft.schedules.sync` exports as `SchedulesServiceOptions`. A fixed token is `static_credentials_factory(token)`, from either module.

`khulnasoft dev` sets `KHULNASOFT_SCHEDULE_DEV_API_VERSION` and points `KHULNASOFT_SCHEDULE_BASE_URL` at its local Schedules API, which accepts `KHULNASOFT_SCHEDULE_TOKEN` instead. [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/options.py#local_credentials]] selects that token only outside a deployment and only for the advertised base URL, matching `@khulnasoft/schedules`. An unsupported local API version raises [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#SchedulesCredentialsError]] when the first request is made.

## Declared schedules

`@schedule` declares a function as the handler of a recurring schedule in a process-wide registry, which a build can read by importing the module.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/registry.py#schedule]] validates the cron, timezone, jitter, and name when the module is imported, so an invalid declaration fails at import rather than at deploy. The name defaults to the function's `__name__`, and must match the names the Schedules API accepts. A name can be registered by one function, so a copy-pasted handler fails instead of replacing the first. Running the same definition again replaces its registration: [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/registry.py#_is_rerun]] matches the function's `__qualname__` and either its module or its source file, which covers a module reload, a file run as `__main__` after it was imported, and an edited notebook cell. A function with stacked `@schedule` decorators must pass `name` to each, so no schedule takes the function's name.

A schedule can also set the `max_duration` and `regions` of the function that runs it. The decorator checks only their shape: a `timedelta` of a positive whole number of seconds, and a non-empty list of region IDs, where a bare string is rejected because Python would read it as a list of characters. Plan limits and region IDs are checked by the deployment. A deployment groups schedules by these settings, one function per distinct combination.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/registry.py#get_registered_schedules]] returns the registered schedules. [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/registry.py#RegisteredSchedule#run]] calls the handler for one firing, in a worker thread unless it is a coroutine function, so a blocking handler does not stall the event loop. It also awaits an awaitable that a regular function returns, so a sync wrapper around a coroutine function, such as one made with `functools.wraps`, still runs the job. [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/registry.py#_metadata_parameter]] finds the parameter annotated `ScheduleMetadata`, also as `ScheduleMetadata | None` or inside `Annotated`, and `run` passes the metadata to it by name, so its name and position are free. Nothing is passed by position: a firing supplies only the metadata, so every other parameter needs a default and keeps it, which leaves those parameters to the function's other callers. The decorator rejects a parameter without a default that is not annotated, a second annotated parameter, `*args` and `**kwargs`, and an unresolvable annotation that names `ScheduleMetadata`, such as one imported under `TYPE_CHECKING`. `cron` is keyword-only, like every other `@schedule` argument. It does not compare the firing's name with its own: a deployment names the schedule `<entry>.<name>` after its `khulnasoft.json` entry, and the caller routes firings by that name.

## Firing metadata

A firing's metadata reaches a schedule command in `KHULNASOFT_SCHEDULE_*` environment variables, and a function or path in the dispatch request's CloudEvent headers.

[[src/khulnasoft-schedules/khulnasoft/schedules/_internal/metadata.py#ScheduleMetadata#from_headers]] implements the receiving side of the schedule dispatch protocol, and its tests run the protocol's conformance fixtures from `khulnasoft/schedules`. It does not check the request method. A request without `ce-type`, such as a legacy Cron Job on a public path, raises [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#NotAScheduleInvocationError]], so a path handler can tell it apart from a malformed dispatch.

A schedule command runs once per firing. [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/metadata.py#ScheduleMetadata#from_env]] reads its variables into a [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/metadata.py#ScheduleMetadata]], a frozen Pydantic model. Its fields match `ScheduleMetadata` in the TypeScript `@khulnasoft/schedules`, and each variable carries one schedule dispatch header, such as `ce-vssschedulename` in `KHULNASOFT_SCHEDULE_NAME`.

`KHULNASOFT_SCHEDULE_EXECUTION_ID` decides whether the process is a firing. Client settings such as `KHULNASOFT_SCHEDULE_BASE_URL` share the prefix and can be inherited by any process, but the execution ID is set only per firing. Without it, `from_env` raises [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#NotAScheduleInvocationError]]. Any other missing or invalid variable raises its parent, [[src/khulnasoft-schedules/khulnasoft/schedules/_internal/errors.py#ScheduleEventParseError]].

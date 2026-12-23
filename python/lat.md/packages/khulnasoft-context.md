# khulnasoft-context

Helpers for code running inside a KhulnaSoft Function, plus typed access to KhulnaSoft's system environment variables.

Lives in [[src/khulnasoft-context]] and is exposed as [[src/khulnasoft-context/khulnasoft/functions/__init__.py|khulnasoft.functions]] and [[src/khulnasoft-context/khulnasoft/env.py|khulnasoft.env]]. It depends on [[khulnasoft-cache]] and [[khulnasoft-headers]] for the helpers it re-exports.

## Function helpers

Helpers for code running inside a KhulnaSoft Function, mostly re-exported from the packages that own them.

[[src/khulnasoft-context/khulnasoft/functions/__init__.py|khulnasoft.functions]] gathers cache, headers, geolocation, environment, and lifecycle helpers in one import:

- [[src/khulnasoft-context/khulnasoft/functions/wait_until.py#wait_until]] keeps the invocation alive for an awaitable after the response is sent, through the runtime callback registered in the [[khulnasoft-cache#Request context]]. Outside a Function it is a no-op that closes an un-awaited coroutine rather than leaking a warning.
- [[src/khulnasoft-context/khulnasoft/functions/deadline.py#get_deadline]] returns the invocation deadline from the `khulnasoft_runtime` module when it is present, and `None` off KhulnaSoft.
- [[src/khulnasoft-context/khulnasoft/functions/metric.py#metric]] reports a custom metric through `khulnasoft_runtime.send_metric` when available, and is a silent no-op outside a compatible KhulnaSoft Function runtime.
- [[src/khulnasoft-context/khulnasoft/env.py#get_env]] parses KhulnaSoft's system environment variables into a typed [[src/khulnasoft-context/khulnasoft/env.py#Env]].

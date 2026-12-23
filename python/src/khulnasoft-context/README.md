# KhulnaSoft Context

Python helpers for code running inside a KhulnaSoft Function: request context,
lifecycle hooks, and KhulnaSoft system environment variables.

```sh
pip install khulnasoft-context
```

## Modules

- `khulnasoft.functions` - convenience exports for function code, including
  `wait_until()` and `get_deadline()`
- `khulnasoft.env` - KhulnaSoft system environment variable parsing

## Usage

```python
from khulnasoft.env import get_env
from khulnasoft.functions import get_deadline

env = get_env()
deadline = get_deadline()
print(env.KHULNASOFT_REGION, deadline)
```

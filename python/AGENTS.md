# Project tools

- `uv` for package management, virtual environment construction, and running scripts
- `ruff` for linting and formatting
- `mypy` for type checking
- Implementation code uses AnyIO primitives. Direct `asyncio` usage is allowed only in tests,
  examples, and documentation.

# Commands

- `uv run poe qa` — Run lint, typecheck, and tests. Accepts package or file
  scopes plus `-q`/`--quiet` and `-v`/`--verbose`; does not accept
  tool-specific options after `--`.
- `uv run poe test` — Run tests (excludes example tests).
- `uv run poe test-examples` — Run opted-in root and package example tests.
- `uv run poe lint` — Run lint checks (ruff check + format).
- `uv run poe typecheck` — Run type checks (mypy + ty).
- `uv run poe fix` — Auto-fix lint issues and reformat code with ruff.
- `./scripts/test-python-matrix.sh` — Run tests through tox across local Python
  versions. Accepts tox args before `--`, then normal `test.sh` scopes and
  pytest args after `--`.

The workspace `test`, `lint`, and `typecheck` Poe commands accept zero or more
scopes before `--` and tool args after `--`. The aggregate `qa` command accepts
scopes but intentionally rejects tool-specific arguments after `--`.

Example: `uv run poe test tests/unit/test_time.py -- -k coerce_duration`
Or by package name: `uv run poe test khulnasoft-oidc`.
Matrix example: `./scripts/test-python-matrix.sh -e py311,py315 -- khulnasoft-queue -- -k subscriptions`.

Example tests use the same scope and pytest passthrough conventions:

```sh
uv run poe test-examples
uv run poe test-examples khulnasoft-sandbox
uv run poe test-examples khulnasoft-sandbox -- -k sessions_and_resume
KHULNASOFT_OIDC_TOKEN="$(vc project token)" uv run poe test-examples khulnasoft-sandbox
```

Example testing is opt-in: a package declares a local
`[tool.poe.tasks.test-examples]` task, and owns its executable-example
selection, runner, pytest configuration, credentials, setup, and cleanup. The
root package declares the public aggregate plus the internal
`test-examples-root` task for root examples. Packages without a declaration are
excluded from an unscoped aggregate and produce a clear error when requested
explicitly.

The workspace task system is documented in `scripts/poe/README.md`. Workspace
packages should include `scripts/poe/poe.toml` and inherit the shared `lint`,
`typecheck`, and `test` tasks unless they have package-specific behavior.

Example package `pyproject.toml` Poe setup:

```toml
[tool.poe]
include = "../../scripts/poe/poe.toml"
verbosity = -1
```

# Testing

- Do not combine `pytest.mark.parametrize` with Hypothesis `@given` tests.
  Draw the varying value from a strategy instead, such as `st.booleans()` for
  a sync/async mode. ggt fails every parametrization after the first one of an
  async `@given` test that runs in the same worker, with `asyncio.run() cannot
  be called from a running event loop`.

# News Fragments

- Before opening a pull request or handing work back to the user, run
  `uv run poe check-news-fragments`.
- If the check reports missing fragments, add them with `uv run poe changelog`
  or explicitly tell the user that the pull request requires them to pass CI.
  Do not silently hand off package-code changes without the required fragments.

# Commit Message Guidance

- Keep commit messages short and specific.
- Use a title line of 50 characters or fewer.
- Wrap commit message body lines at 72 characters.
- Explain what changed and why.
- Do not list file-by-file changes that are obvious from the diff.
- Do not include any `Co-authored-by:` line.

"""Identities used when no Passport token reaches the app.

Local development has no Passport header or cookie, because Passport creates
them in Khulnasoft's edge network. So in local development an identity can be set
for the current context with `local_identity`, supplied as JSON in
`KHULNASOFT_PASSPORT_IDENTITY`, or synthesized when `KHULNASOFT_PASSPORT_DEV=1` opts in.
None of these identities is verified, and none is ever used on a Khulnasoft
deployment other than `KHULNASOFT_ENV=development`.
"""

from __future__ import annotations

import copy
import json
import os
import threading
import warnings
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any, cast

from khulnasoft.passport._internal.models import (
    PassportClaims,
    PassportDevelopmentIdentity,
    PassportDevelopmentIdentityWarning,
    PassportIdentity,
    PassportIdentityError,
)

IDENTITY_ENV = "KHULNASOFT_PASSPORT_IDENTITY"
DEVELOPMENT_ENV = "KHULNASOFT_PASSPORT_DEV"
_ENABLED = ("1", "true")

DEVELOPMENT_WARNING = (
    f"using a synthesized development Passport identity because {DEVELOPMENT_ENV} is set; "
    "unset it to disable"
)

_override: ContextVar[PassportClaims | None] = ContextVar(
    "khulnasoft_passport_local_identity", default=None
)

_warned_lock = threading.Lock()
_warned = False


@contextmanager
def local_identity(identity: PassportDevelopmentIdentity | Mapping[str, Any]) -> Iterator[None]:
    """Use `identity` for requests without a Passport token in this context.

    For tests and local development: inside the block, `get_identity` returns
    this identity, unverified, when the request carries no token. It is ignored
    on a Khulnasoft deployment other than `KHULNASOFT_ENV=development`. It is held in a
    context variable, so tasks started inside the block see it, as do threads
    started with `anyio.to_thread` or `asyncio.to_thread`, which copy the
    context; a plain `threading.Thread` or executor does not.

    Args:
        identity: A `PassportDevelopmentIdentity`, or the full claims of a
            Passport token.

    Raises:
        TypeError: If `identity` is neither of those.
        PassportIdentityError: If the claims are not Passport-shaped.
    """
    if isinstance(identity, PassportDevelopmentIdentity):
        claims = dict(identity.to_claims())
    elif isinstance(identity, Mapping):
        # A deep copy, so later changes to the caller's claims, nested values
        # included, never reach the identity.
        claims = copy.deepcopy(dict(identity))
    else:
        raise TypeError(
            "identity must be a PassportDevelopmentIdentity or a mapping of claims, "
            f"not {type(identity).__name__}"
        )
    # Checked on entry, so a malformed identity fails where it is set rather
    # than at some later `get_identity`.
    PassportIdentity(payload=claims, token_source="local", verified=False)
    token = _override.set(claims)
    try:
        yield
    finally:
        _override.reset(token)


def local_claims() -> PassportClaims | None:
    """Return the claims of the local identity to use, if any.

    The context's `local_identity` comes first, then `KHULNASOFT_PASSPORT_IDENTITY`,
    then a synthesized identity when `KHULNASOFT_PASSPORT_DEV` opts in.
    """
    if not is_local_development():
        return None
    overridden = _override.get()
    if overridden is not None:
        return overridden
    from_env = os.environ.get(IDENTITY_ENV)
    if from_env:
        return _parse(from_env)
    return _development_identity()


def is_local_development() -> bool:
    """Whether this process is local development rather than a deployment."""
    khulnasoft_env = os.environ.get("KHULNASOFT_ENV") or None
    if os.environ.get("KHULNASOFT") == "1" and khulnasoft_env != "development":
        return False
    return khulnasoft_env in (None, "development")


def reset_development_warning() -> None:
    """Allow the development warning to be emitted again. Intended for tests."""
    global _warned
    with _warned_lock:
        _warned = False


def _parse(value: str) -> PassportClaims:
    try:
        parsed: object = json.loads(value)
    except ValueError as exc:
        raise PassportIdentityError(f"local Passport identity is not valid JSON: {exc}") from exc
    if not isinstance(parsed, dict):
        raise PassportIdentityError(
            f"local Passport identity must be a JSON object, not {type(parsed).__name__}"
        )
    return cast("dict[str, Any]", parsed)


def _development_identity() -> PassportClaims | None:
    # Opt-in: an identity that authenticates every request must never appear
    # just because a process is not on a Khulnasoft deployment, such as a
    # self-hosted production server without `KHULNASOFT_ENV`.
    if os.environ.get(DEVELOPMENT_ENV, "").strip().lower() not in _ENABLED:
        return None
    # Built per call rather than once, so the environment is read every time.
    claims = PassportDevelopmentIdentity().to_claims()
    _warn_once()
    return claims


def _warn_once() -> None:
    global _warned
    with _warned_lock:
        if _warned:
            return
        _warned = True
    # Attributed to the line that called `get_identity`: this frame, then
    # `_development_identity`, `local_claims`, `resolve_identity`, and the
    # public `get_identity` or `require_identity` of either surface.
    warnings.warn(DEVELOPMENT_WARNING, PassportDevelopmentIdentityWarning, stacklevel=6)

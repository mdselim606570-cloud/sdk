"""Shared fixtures for all tests."""

from collections.abc import Generator

import pytest


@pytest.fixture
def mock_env_clear(monkeypatch: pytest.MonkeyPatch) -> Generator[None, None, None]:
    """Clear all Khulnasoft-related environment variables for testing.

    This ensures tests don't accidentally use real credentials from the environment.
    """
    env_vars_to_clear = [
        # General Khulnasoft
        "KHULNASOFT_TOKEN",
        "KHULNASOFT_TEAM_ID",
        "KHULNASOFT_PROJECT_ID",
        # Blob storage
        "BLOB_READ_WRITE_TOKEN",
        "BLOB_STORE_ID",
        # OIDC
        "KHULNASOFT_OIDC_TOKEN",
        "KHULNASOFT_OIDC_TOKEN_FILE",
        "KHULNASOFT_OIDC_TOKEN_HEADER",
        # Cache
        "KHULNASOFT_CACHE_API_TOKEN",
        "KHULNASOFT_CACHE_API_URL",
        # Functions
        "KHULNASOFT_URL",
        "KHULNASOFT_ENV",
        "KHULNASOFT_REGION",
    ]
    for var in env_vars_to_clear:
        monkeypatch.delenv(var, raising=False)

    from khulnasoft.headers import set_headers

    set_headers(None)
    yield
    set_headers(None)

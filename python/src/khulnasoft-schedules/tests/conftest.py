"""Shared fixtures for Schedules tests."""

from collections.abc import Generator
from typing import Any

import pytest

from khulnasoft.schedules import SchedulesServiceOptions, static_credentials_factory, sync

pytest_plugins = ["vendor.respx.plugin"]

TEST_BASE_URL = "https://schedules.test"
TEST_TOKEN = "oidc-token"

SCHEDULE_JSON: dict[str, Any] = {
    "scheduleId": "sch_123",
    "ownerId": "team_123",
    "projectId": "prj_123",
    "namespace": "jobs",
    "name": "cleanup",
    "timezone": "UTC",
    "expression": {"type": "cron", "cron": "0 * * * *"},
    "target": {"type": "queue", "topic": "scheduled-cleanup"},
    "state": "active",
    "source": "dynamic",
    "createdAt": 1_700_000_000_000,
    "updatedAt": 1_700_000_000_000,
}


@pytest.fixture
def mock_env_clear(monkeypatch: pytest.MonkeyPatch) -> Generator[None, None, None]:
    """Prevent tests from resolving credentials from the developer environment."""
    for name in (
        "KHULNASOFT_TOKEN",
        "KHULNASOFT_TEAM_ID",
        "KHULNASOFT_PROJECT_ID",
        "KHULNASOFT_OIDC_TOKEN",
        "KHULNASOFT_OIDC_TOKEN_HEADER",
        "KHULNASOFT_SCHEDULE_BASE_URL",
        "KHULNASOFT_SCHEDULE_DEV_API_VERSION",
        "KHULNASOFT_SCHEDULE_TOKEN",
        "KHULNASOFT_DEPLOYMENT_ID",
    ):
        monkeypatch.delenv(name, raising=False)

    from khulnasoft.oidc.token import _clear_cached_oidc_token

    _clear_cached_oidc_token()
    yield
    _clear_cached_oidc_token()


def session_options() -> list[SchedulesServiceOptions]:
    """Async service options wired to a test base URL and a fixed token."""
    return [
        SchedulesServiceOptions(
            base_url=TEST_BASE_URL, credentials_factory=static_credentials_factory(TEST_TOKEN)
        )
    ]


def sync_session_options() -> list[sync.SchedulesServiceOptions]:
    """Sync service options wired to a test base URL and a fixed token."""
    return [
        sync.SchedulesServiceOptions(
            base_url=TEST_BASE_URL,
            credentials_factory=sync.static_credentials_factory(TEST_TOKEN),
        )
    ]

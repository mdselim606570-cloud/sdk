"""Live Drive lifecycle against the Khulnasoft API."""

import os
from uuid import uuid4

import pytest

from khulnasoft import drives
from khulnasoft.api import session

requires_drive_credentials = pytest.mark.skipif(
    not (
        os.getenv("KHULNASOFT_OIDC_TOKEN")
        or (
            os.getenv("KHULNASOFT_TOKEN")
            and os.getenv("KHULNASOFT_TEAM_ID")
            and os.getenv("KHULNASOFT_PROJECT_ID")
        )
    ),
    reason="Requires KHULNASOFT_OIDC_TOKEN, or KHULNASOFT_TOKEN plus KHULNASOFT_TEAM_ID and KHULNASOFT_PROJECT_ID",
)


@requires_drive_credentials
@pytest.mark.live
@pytest.mark.asyncio
async def test_drive_lifecycle() -> None:
    """A Drive can be created, found by name and ID, listed, and deleted."""
    name = f"khulnasoft-py-drive-{uuid4().hex[:10]}"

    async with session():
        created, was_created = await drives.get_or_create_drive(
            name=name, region="iad1", max_size_bytes=1024**3
        )
        try:
            assert was_created is True
            assert (created.name, created.region, created.max_size_bytes) == (name, "iad1", 1024**3)

            existing, was_created = await drives.get_or_create_drive(name=name)
            assert was_created is False
            assert existing.id == created.id

            assert (await drives.get_drive(name_or_id=name)).id == created.id
            assert (await drives.get_drive(name_or_id=created.id)).name == name
            listed = [
                item.id
                async for item in drives.query_drives(
                    query=drives.DriveQueryByName(name_prefix=name)
                )
            ]
            assert listed == [created.id]

            # A Drive that was never mounted has no committed data to copy.
            with pytest.raises(drives.DriveApiError) as exc_info:
                await created.fork(name=f"{name}-fork")
            assert exc_info.value.status_code == 409
        finally:
            await drives.delete_drive(name=name)

        with pytest.raises(drives.DriveApiError) as exc_info:
            await drives.get_drive(name_or_id=name)
        assert exc_info.value.status_code == 404

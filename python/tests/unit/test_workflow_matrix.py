import tomllib
from itertools import product
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).parents[2]
TOX = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["tool"]["tox"]
VERSIONS = [f"{env[2]}.{env[3:]}" for env in TOX["env_list"]]


@pytest.mark.parametrize(
    "workflow,job,mode,versions,bounds",
    [
        ("python-ci", "test", "test", VERSIONS, ["lowest", "latest"]),
        ("python-ci", "build", "wheels", ["3.12"], ["lowest", "latest"]),
        ("python-latest-deps", "lint-test-and-build", "upgrade", VERSIONS, ["upgrade"]),
    ],
)
def test_matrix_steps_cover_each_combination(
    workflow: str, job: str, mode: str, versions: list[str], bounds: list[str]
) -> None:
    # Workflows live at the monorepo root's .github/, one directory up.
    path = ROOT.parent / ".github" / "workflows" / f"{workflow}.yml"
    steps = yaml.safe_load(path.read_text(encoding="utf-8"))["jobs"][job]["steps"]
    setup = next(i for i, step in enumerate(steps) if step.get("id") == "setup")
    matrix = steps[setup + 1 :]
    command = f"bash ../.github/scripts/python/test_matrix.sh {mode}"
    assert [step["run"] for step in matrix] == [
        *(f"{command} {version} {bound}" for version, bound in product(versions, bounds)),
        f"{command} summary",
    ]
    for step in matrix:
        assert "!cancelled()" in step["if"]
        assert "steps.setup.outcome == 'success'" in step["if"]
        assert not step.get("continue-on-error")

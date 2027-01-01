from dataclasses import dataclass
from enum import StrEnum


class CheckStatus(StrEnum):
    PASS = "pass"
    WARN = "warn"
    FAIL = "fail"
    NOT_RUN = "not_run"


@dataclass(frozen=True)
class CheckResult:
    name: str
    status: CheckStatus
    message: str = ""


@dataclass(frozen=True)
class CheckReport:
    checks: tuple[CheckResult, ...]

    @property
    def ok(self) -> bool:
        """Fail closed: every check must have run and not failed.

        A report with no checks is not ok either.
        """
        accepted = (CheckStatus.PASS, CheckStatus.WARN)
        return bool(self.checks) and all(c.status in accepted for c in self.checks)

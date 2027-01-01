import pytest

from recruitment_platform.resume.report import CheckReport, CheckResult, CheckStatus


def report(*statuses: CheckStatus) -> CheckReport:
    return CheckReport(tuple(CheckResult(f"check {s}", s) for s in statuses))


@pytest.mark.parametrize("bad", [CheckStatus.FAIL, CheckStatus.NOT_RUN])
def test_not_ok_if_any_check_failed_or_did_not_run(bad: CheckStatus) -> None:
    assert not report(CheckStatus.PASS, bad, CheckStatus.WARN).ok


def test_ok_with_only_pass_and_warn() -> None:
    assert report(CheckStatus.PASS, CheckStatus.WARN).ok


def test_empty_report_is_not_ok() -> None:
    assert not report().ok

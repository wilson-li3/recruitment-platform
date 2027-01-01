from pathlib import Path

import pytest

from recruitment_platform.resume.bullets import (
    BulletError,
    find_bullets,
    visible_text,
)

SAMPLE = (Path(__file__).parent / "fixtures" / "sample.tex").read_bytes()


def document(body: bytes) -> bytes:
    return b"\\begin{document}\n" + body + b"\n\\end{document}\n"


def contents(source: bytes) -> list[bytes]:
    return [source[b.start : b.end] for b in find_bullets(source)]


def test_returns_index_line_and_byte_range() -> None:
    source = document("café\n\\resumeItem{one}\n  \\resumeItem{tw\u00f6}".encode())

    first, second = find_bullets(source)

    assert (first.index, first.line) == (0, 3)
    assert (second.index, second.line) == (1, 4)
    assert source[first.start : first.end] == b"one"
    assert source[second.start : second.end] == "tw\u00f6".encode()
    assert source[first.start - 1 : first.start] == b"{"
    assert source[second.end : second.end + 1] == b"}"


def test_sample_resume_live_bullets() -> None:
    bullets = find_bullets(SAMPLE)
    lines = SAMPLE.split(b"\n")

    assert [b.index for b in bullets] == list(range(8))
    for bullet in bullets:
        expected = b"\\resumeItem{" + SAMPLE[bullet.start : bullet.end] + b"}"
        assert lines[bullet.line - 1].strip() == expected
    assert [visible_text(SAMPLE[b.start : b.end]) for b in bullets][:3] == [
        "Built a Python service that sorts widget orders for a team of 6",
        "Cut nightly report time by 35% by caching repeated database queries",
        "Saved about $1,200 a month by removing idle test servers",
    ]


def test_sample_resume_contains_what_later_checks_need() -> None:
    for needle in (
        rb"\textbf",
        rb"\%",
        rb"\$",
        b"% \\resumeItem{",
        rb"\begin{comment}",
        rb"\newcommand{\sk}",
        rb"\begin{tabular*}",
        b"Jake Gutierrez",
        b"License: MIT",
        b"quill@example.com",
    ):
        assert needle in SAMPLE


@pytest.mark.parametrize(
    "ignored",
    [
        rb"% \resumeItem{old}",
        rb"text % \resumeItem{old}",
        b"\\begin{comment}\n\\resumeItem{old}\n\\end{comment}",
        b"\\begin{comment}\n% \\end{comment} \\resumeItem{dropped by tex}",
        rb"\resumeItemListStart \resumeItemListEnd",
        rb"% \begin{document}",
    ],
)
def test_ignores_what_is_not_a_live_bullet(ignored: bytes) -> None:
    assert contents(document(ignored + b"\n\\resumeItem{live}")) == [b"live"]


def test_ignores_definitions_in_the_preamble() -> None:
    preamble = (
        rb"\newcommand{\resumeItem}[1]{\item{#1}}"
        b"\n"
        rb"\newcommand{\resumeSubItem}[1]{\resumeItem{#1}}"
        b"\n"
    )

    assert contents(preamble + document(rb"\resumeItem{live}")) == [b"live"]


def test_ignores_anything_after_the_document() -> None:
    source = document(rb"\resumeItem{live}") + rb"\resumeItem{after}"

    assert contents(source) == [b"live"]


def test_comment_after_a_line_break_command() -> None:
    assert contents(document(rb"a \\% \resumeItem{old}")) == []


def test_escaped_percent_does_not_start_a_comment() -> None:
    assert contents(document(rb"50\% \resumeItem{live}")) == [b"live"]


@pytest.mark.parametrize(
    "content",
    [
        rb"a \textbf{b {c} d} e",
        rb"a \{ b",
        rb"a \} b",
        rb"up 5\% overall",
        rb"ends with a backslash pair \\",
    ],
)
def test_nested_and_escaped_characters_stay_inside_the_bullet(content: bytes) -> None:
    source = document(rb"\resumeItem{" + content + b"}")

    assert contents(source) == [content]


@pytest.mark.parametrize(
    "bullet",
    [
        b"\\resumeItem{first line\nsecond line}",
        b"\\resumeItem{first line\r\nsecond line}",
        b"\\resumeItem{first line % note}\n}",
        b"\\resumeItem{first line\\\nsecond line}",
        b"\\resumeItem\n{next line}",
        b"\\resumeItem{never closed",
    ],
)
def test_bullet_over_several_lines_names_the_line(bullet: bytes) -> None:
    with pytest.raises(BulletError, match="line 3"):
        find_bullets(document(b"text\n" + bullet))


@pytest.mark.parametrize(
    "source",
    [
        rb"\resumeItem{no document}",
        b"\\begin{document}\n\\resumeItem{never ends}",
        document(b"\\begin{comment}\n\\resumeItem{old}"),
    ],
)
def test_unreadable_files_raise(source: bytes) -> None:
    with pytest.raises(BulletError):
        find_bullets(source)


@pytest.mark.parametrize(
    ("content", "text"),
    [
        (rb"Wrote \textbf{fast \textbf{C++}} code", "Wrote fast C++ code"),
        (rb"\textbf {bold} and {grouped}", "bold and grouped"),
        (rb"5\% \$3 R\&D \#1 a\_b \{x\}", "5% $3 R&D #1 a_b {x}"),
        (rb"2024--2025 --- done", "2024\u20132025 \u2014 done"),
        (
            rb"``quoted'' and `single' it's",
            "\u201cquoted\u201d and \u2018single\u2019 it\u2019s",
        ),
        (rb'a "straight" quote', 'a "straight" quote'),
        (rb"-{}- \textbf{-}-", "-- --"),
        (b"  spaced~out\t  text ", "spaced out text"),
    ],
)
def test_visible_text(content: bytes, text: str) -> None:
    assert visible_text(content) == text


@pytest.mark.parametrize(
    "content",
    [
        rb"\emph{word}",
        rb"\textit{word}",
        rb"\input{file}",
        rb"\textbf word",
        rb"\textbfx{word}",
        rb"line \\ break",
        rb"$x$",
        rb"a % comment",
        rb"R&D",
        rb"x^^5cinput",
        rb"#1",
        rb"a_b",
        b"trailing \\",
        rb"{open",
        rb"close}",
        b"two\nlines",
        b"\xff",
    ],
)
def test_visible_text_raises_on_what_it_does_not_know(content: bytes) -> None:
    with pytest.raises(BulletError):
        visible_text(content)

r"""Find the editable bullets in a resume's tex source, without changing it.

A bullet is a ``\resumeItem{...}`` in the document body, on one source line.
Everything works on bytes so the offsets can be used to compare two files
byte for byte. Anything unexpected raises `BulletError` (fail closed).
"""

import re
import unicodedata
from dataclasses import dataclass


class BulletError(ValueError):
    pass


@dataclass(frozen=True)
class Bullet:
    index: int
    """Position among the live bullets, from 0."""
    line: int
    """Source line, from 1."""
    start: int
    """Offset of the first byte inside the braces."""
    end: int
    """Offset of the closing brace, so ``source[start:end]`` is the content."""


# The tex tokens that matter here: control sequences (so that \% and \{ are
# never read as a comment or a brace), comments, braces and line ends.
_TOKEN = re.compile(rb"\\(?:[A-Za-z]+|.)|%[^\r\n]*|[{}]|\r\n|\r|\n", re.DOTALL)
_NEWLINE = re.compile(rb"\r\n|\r|\n")
_DOCUMENT = re.compile(rb"\s*\{document\}")
_COMMENT_ENV = re.compile(rb"\s*\{comment\}")
_END_COMMENT = b"\\end{comment}"
_OPEN_BRACE = re.compile(rb"[ \t]*\{")


def find_bullets(source: bytes) -> list[Bullet]:
    """Return the live bullets in order.

    The preamble is skipped (it only defines commands), as are comments and
    ``comment`` environments.
    """
    bullets: list[Bullet] = []
    in_body = False
    pos = 0
    while token := _TOKEN.search(source, pos):
        pos = token.end()
        if token[0] == rb"\begin":
            if _DOCUMENT.match(source, pos):
                in_body = True
            elif environment := _COMMENT_ENV.match(source, pos):
                pos = _skip_comment_environment(source, environment.end())
        elif token[0] == rb"\end" and in_body and _DOCUMENT.match(source, pos):
            return bullets
        elif token[0] == rb"\resumeItem" and in_body:
            line = _line_number(source, token.start())
            brace = _OPEN_BRACE.match(source, pos)
            if brace is None:
                raise BulletError(
                    rf"line {line}: expected {{ after \resumeItem on the same line"
                )
            end = _closing_brace(source, brace.end(), line)
            bullets.append(Bullet(len(bullets), line, brace.end(), end))
            pos = end + 1
    raise BulletError(r"no \begin{document} ... \end{document} body found")


def _line_number(source: bytes, offset: int) -> int:
    return len(_NEWLINE.findall(source, 0, offset)) + 1


def _skip_comment_environment(source: bytes, start: int) -> int:
    end = source.find(_END_COMMENT, start)
    if end == -1:
        line = _line_number(source, start)
        raise BulletError(f"line {line}: comment environment is never closed")
    # tex also drops whatever follows \end{comment} on its line
    newline = _NEWLINE.search(source, end)
    return newline.start() if newline else len(source)


def _closing_brace(source: bytes, start: int, line: int) -> int:
    depth = 1
    for token in _TOKEN.finditer(source, start):
        text = token[0]
        if text.startswith(b"%") or _NEWLINE.search(text):
            break
        if text == b"{":
            depth += 1
        elif text == b"}":
            depth -= 1
            if depth == 0:
                return token.start()
    raise BulletError(f"line {line}: bullet does not close its braces on the same line")


_PIECE = re.compile(
    r"(?P<bold>\\textbf\s*\{)"
    r"|\\(?P<escaped>[%$&#_{}])"
    r"|(?P<command>\\(?:[A-Za-z]+|.)?)"
    r"|(?P<open>\{)"
    r"|(?P<close>\})"
    r"|(?P<special>[%$&#^_])"
    r"|(?P<text>[^\\{}%$&#^_]+)",
    re.DOTALL,
)
# What tex's input ligatures print as. Checked against the text extracted from
# a pdf built with the sample resume's fonts. Longest first.
_LIGATURES = {
    "---": "\u2014",
    "--": "\u2013",
    "``": "\u201c",
    "''": "\u201d",
    "!`": "\u00a1",
    "?`": "\u00bf",
    ",,": "\u201e",
    "<<": "\u00ab",
    ">>": "\u00bb",
    "`": "\u2018",
    "'": "\u2019",
    "~": " ",
}
_LIGATURE = re.compile("|".join(map(re.escape, _LIGATURES)))


def visible_text(content: bytes) -> str:
    r"""Return the text a bullet prints, given the bytes inside its braces.

    Only plain text, brace groups, ``\textbf{...}`` and the escapes
    ``\% \$ \& \# \_ \{ \}`` are understood. Anything else raises.
    """
    try:
        source = content.decode()
    except UnicodeDecodeError as error:
        raise BulletError("bullet is not valid utf-8") from error
    if any(unicodedata.category(c) == "Cc" and c != "\t" for c in source):
        raise BulletError("bullet contains a control character or line break")

    output: list[str] = []
    depth = 0
    for piece in _PIECE.finditer(source):
        kind = piece.lastgroup
        if kind in ("bold", "open"):
            depth += 1
        elif kind == "close":
            depth -= 1
            if depth < 0:
                raise BulletError("unbalanced braces in bullet")
        elif kind == "escaped":
            output.append(piece["escaped"])
        elif kind == "text":
            # converted one run at a time: a brace or command breaks a ligature
            output.append(_LIGATURE.sub(lambda m: _LIGATURES[m[0]], piece[0]))
        else:
            raise BulletError(f"unsupported in a bullet: {piece[0]}")
    if depth:
        raise BulletError("unbalanced braces in bullet")
    return " ".join("".join(output).split())

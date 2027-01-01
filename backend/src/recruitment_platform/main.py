from typing import Annotated

from fastapi import Depends, FastAPI
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from recruitment_platform.db import get_session

app = FastAPI(title="recruitment-platform")

SessionDep = Annotated[Session, Depends(get_session)]


class Health(BaseModel):
    status: str


@app.get("/api/health")
def health(session: SessionDep) -> Health:
    """Report ok only if the database answers too."""
    session.execute(text("SELECT 1"))
    return Health(status="ok")

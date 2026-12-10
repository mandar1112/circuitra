from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _to_camel(value: str) -> str:
    parts = value.split("_")
    return parts[0] + "".join(part[:1].upper() + part[1:] for part in parts[1:])


class StrictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", alias_generator=_to_camel, populate_by_name=True)


class ProjectCreate(StrictRequest):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=2000)
    board_id: str | None = Field(default=None, max_length=160)
    framework: str | None = Field(default=None, max_length=80)
    fqbn: str | None = Field(default=None, max_length=240)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Project name cannot be blank.")
        return value


class ProjectUpdate(StrictRequest):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    board_id: str | None = Field(default=None, max_length=160)
    framework: str | None = Field(default=None, max_length=80)
    fqbn: str | None = Field(default=None, max_length=240)
    workspace: dict[str, Any] | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Project name cannot be blank.")
        return value


class WorkspaceUpdate(StrictRequest):
    workspace: dict[str, Any]


class CodeFileUpsert(StrictRequest):
    name: str = Field(min_length=1, max_length=100)
    content: str = Field(max_length=2_000_000)
    language: Literal["ino", "cpp", "h", "c", "txt"] | None = None


class CodeFileOut(BaseModel):
    id: str
    name: str
    language: str
    content: str


class AIPlanRequest(StrictRequest):
    prompt: str = Field(min_length=3, max_length=8000)
    stream: bool = True
    outputMode: Literal["2d"] = "2d"
    projectId: str | None = None

    @field_validator("prompt")
    @classmethod
    def clean_prompt(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Describe the circuit you want to build.")
        return value


class CodeGenerationRequest(StrictRequest):
    prompt: str = Field(min_length=3, max_length=8000)
    boardId: str | None = Field(default=None, max_length=160)
    framework: str | None = Field(default=None, max_length=80)
    circuit: dict[str, Any] | None = None
    existingFiles: list[dict[str, str]] = Field(default_factory=list, max_length=20)


class BuildRequest(StrictRequest):
    fqbn: str | None = Field(default=None, max_length=240)


class CompileEditorRequest(BuildRequest):
    files: list[CodeFileUpsert] = Field(min_length=1, max_length=100)


class UploadRequest(BuildRequest):
    port: str = Field(min_length=1, max_length=300)
    baud_rate: int = Field(default=115200, ge=300, le=2_000_000)

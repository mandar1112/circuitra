from __future__ import annotations

import json
import re
from typing import Any

import httpx

from ..config import settings


class AIUnavailable(RuntimeError):
    pass


_REQUIREMENTS_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "goal": {"type": "string"},
        "boardPreference": {"type": ["string", "null"]},
        "requiredFunctions": {"type": "array", "items": {"type": "string"}, "maxItems": 8},
        "componentHints": {"type": "array", "items": {"type": "string"}, "maxItems": 8},
        "optionalComponentHints": {"type": "array", "items": {"type": "string"}, "maxItems": 8},
        "constraints": {"type": "array", "items": {"type": "string"}, "maxItems": 8},
        "ambiguities": {"type": "array", "items": {"type": "string"}, "maxItems": 8},
        "clarificationNeeded": {"type": "boolean"},
        "clarificationQuestion": {"type": ["string", "null"]},
        "clarificationOptions": {
            "type": "array",
            "maxItems": 5,
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "label": {"type": "string"},
                    "description": {"type": "string"},
                    "value": {"type": "string"},
                },
                "required": ["id", "label", "description", "value"],
                "additionalProperties": False,
            },
        },
    },
    "required": [
        "goal", "boardPreference", "requiredFunctions", "componentHints",
        "optionalComponentHints", "constraints", "ambiguities", "clarificationNeeded",
        "clarificationQuestion", "clarificationOptions",
    ],
    "additionalProperties": False,
}

_SELECTION_JSON_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "selectedComponents": {
            "type": "array",
            "maxItems": 12,
            "items": {
                "type": "object",
                "properties": {
                    "componentId": {"type": "string"},
                    "role": {"type": "string"},
                    "required": {"type": "boolean"},
                    "reason": {"type": "string"},
                },
                "required": ["componentId", "role", "required", "reason"],
                "additionalProperties": False,
            },
        },
        "missingRequirements": {"type": "array", "items": {"type": "string"}, "maxItems": 12},
        "assumptions": {"type": "array", "items": {"type": "string"}, "maxItems": 12},
        "summary": {"type": "string"},
    },
    "required": ["selectedComponents", "missingRequirements", "assumptions", "summary"],
    "additionalProperties": False,
}


class AIService:
    """Small, provider-agnostic adapter for Ollama and OpenAI-compatible chat APIs."""

    @property
    def provider(self) -> str:
        return settings.ai_provider

    async def list_models(self) -> dict[str, Any]:
        provider = settings.ai_provider
        if provider == "ollama":
            url = f"{settings.ai_base_url}/api/tags"
            try:
                async with httpx.AsyncClient(timeout=httpx.Timeout(4.0, connect=2.0)) as client:
                    response = await client.get(url)
                    response.raise_for_status()
                    payload = response.json()
            except (httpx.HTTPError, ValueError) as exc:
                return {"available": False, "provider": provider, "models": [], "error": f"Cannot reach Ollama at {settings.ai_base_url}. Start Ollama and try again. Details: {exc}"}
            models = [item.get("name") for item in payload.get("models", []) if isinstance(item, dict) and isinstance(item.get("name"), str)]
            return {"available": True, "provider": provider, "models": models, "configuredModel": settings.ai_model or None}
        if provider in {"openai", "openai-compatible"}:
            if not settings.ai_api_key and "api.openai.com" in settings.ai_base_url:
                return {"available": False, "provider": provider, "models": [], "error": "Set AI_API_KEY to use the OpenAI API."}
            try:
                headers = self._openai_headers()
                async with httpx.AsyncClient(timeout=httpx.Timeout(6.0, connect=3.0)) as client:
                    response = await client.get(f"{settings.ai_base_url}/models", headers=headers)
                    response.raise_for_status()
                    payload = response.json()
            except (httpx.HTTPError, ValueError) as exc:
                return {"available": False, "provider": provider, "models": [], "error": f"Cannot query models at {settings.ai_base_url}. Details: {exc}"}
            models = [item.get("id") for item in payload.get("data", []) if isinstance(item, dict) and isinstance(item.get("id"), str)]
            return {"available": True, "provider": provider, "models": models, "configuredModel": settings.ai_model or None}
        return {"available": False, "provider": provider, "models": [], "error": "Unsupported AI_PROVIDER. Choose 'ollama', 'openai' or 'openai-compatible'."}

    def status_config(self) -> dict[str, Any]:
        provider = settings.ai_provider
        configured = bool(settings.ai_model) and provider in {"ollama", "openai", "openai-compatible"}
        if provider in {"openai", "openai-compatible"} and "api.openai.com" in settings.ai_base_url:
            configured = configured and bool(settings.ai_api_key)
        return {
            "provider": provider,
            "baseUrl": settings.ai_base_url,
            "modelConfigured": bool(settings.ai_model),
            "model": settings.ai_model or None,
            "apiKeyConfigured": bool(settings.ai_api_key),
            "readyToCall": configured,
            "hint": None if configured else "Set AI_MODEL in backend/.env. For Ollama, use a model returned by GET /api/ai/models.",
        }

    @staticmethod
    def _openai_headers() -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if settings.ai_api_key:
            headers["Authorization"] = f"Bearer {settings.ai_api_key}"
        return headers

    async def _chat(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        json_mode: bool = False,
        max_output_tokens: int | None = None,
        json_schema: dict[str, Any] | None = None,
    ) -> str:
        provider = settings.ai_provider
        if provider not in {"ollama", "openai", "openai-compatible"}:
            raise AIUnavailable("Unsupported AI_PROVIDER. Choose 'ollama', 'openai' or 'openai-compatible'.")
        if not settings.ai_model:
            raise AIUnavailable("No AI model is configured. Set AI_MODEL in backend/.env to a model available from GET /api/ai/models.")
        if provider == "openai" and "api.openai.com" in settings.ai_base_url and not settings.ai_api_key:
            raise AIUnavailable("AI_API_KEY is missing. Add your API key to backend/.env, or use a local Ollama model.")

        timeout = httpx.Timeout(settings.ai_timeout_seconds, connect=5.0)
        if provider == "ollama":
            url = f"{settings.ai_base_url}/api/chat"
            payload: dict[str, Any] = {
                "model": settings.ai_model,
                "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}],
                "stream": False,
                # Qwen3.5 can spend substantial time in its thinking channel for simple JSON tasks.
                # Routine engineering extraction/selection should use concise, direct responses.
                "think": False,
            }
            if json_mode:
                # Ollama structured outputs constrain the response to this schema.
                # Generic JSON mode remains the fallback for non-agent JSON callers.
                payload["format"] = json_schema or "json"
            # JSON responses were occasionally cut off at 512 tokens on real selection
            # requests. Keep thinking off and allow enough output for the full object.
            output_budget = max_output_tokens or (1024 if json_mode else 512)
            payload["options"] = {
                "temperature": 0.0 if json_mode else 0.1,
                "num_ctx": min(settings.ai_num_ctx, 4096),
                "num_predict": max(128, min(output_budget, 1536)),
            }
            headers: dict[str, str] = {}
        else:
            url = f"{settings.ai_base_url}/chat/completions"
            payload = {
                "model": settings.ai_model,
                "messages": [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}],
                "temperature": 0.1,
            }
            if json_mode:
                payload["response_format"] = {"type": "json_object"}
            headers = self._openai_headers()
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.post(url, json=payload, headers=headers)
                if response.status_code >= 400:
                    detail = response.text[:600]
                    if response.status_code == 404 and provider == "ollama":
                        raise AIUnavailable(f"Ollama could not find model '{settings.ai_model}'. Pull that model or choose an installed model in AI_MODEL. {detail}")
                    raise AIUnavailable(f"AI provider returned HTTP {response.status_code}: {detail}")
                body = response.json()
        except AIUnavailable:
            raise
        except httpx.ConnectError as exc:
            raise AIUnavailable(f"Cannot connect to {provider} at {settings.ai_base_url}. Start the provider and check AI_BASE_URL. Details: {exc}") from exc
        except httpx.TimeoutException as exc:
            raise AIUnavailable(f"The AI model did not respond within {settings.ai_timeout_seconds:g} seconds. Details: {exc}") from exc
        except (httpx.HTTPError, ValueError) as exc:
            raise AIUnavailable(f"AI request failed: {exc}") from exc

        if provider == "ollama":
            message = body.get("message") if isinstance(body, dict) else None
            content = message.get("content") if isinstance(message, dict) else None
        else:
            choices = body.get("choices", []) if isinstance(body, dict) else []
            choice = choices[0] if choices and isinstance(choices[0], dict) else {}
            message = choice.get("message") if isinstance(choice, dict) else None
            content = message.get("content") if isinstance(message, dict) else None
        if not isinstance(content, str) or not content.strip():
            raise AIUnavailable("The AI provider returned an empty or unsupported response.")
        return content.strip()

    @staticmethod
    def _schema_for_prompt(system_prompt: str) -> dict[str, Any] | None:
        """Choose a strict schema for the two selection-pipeline agent roles."""
        if "Requirements Analysis Agent" in system_prompt:
            return _REQUIREMENTS_JSON_SCHEMA
        if "Component Selection Agent" in system_prompt:
            return _SELECTION_JSON_SCHEMA
        return None

    async def generate_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        # Requirements and component-selection objects can exceed 512 output tokens.
        # Ollama receives a per-agent JSON schema where the response shape is known.
        response_schema = self._schema_for_prompt(system_prompt)
        content = await self._chat(
            system_prompt,
            user_prompt,
            json_mode=True,
            max_output_tokens=1024,
            json_schema=response_schema,
        )
        parsed = self._extract_json(content)
        if isinstance(parsed, dict):
            return parsed

        # Retry once with the same source input. Avoid repeating the malformed model
        # output in the repair prompt: it wastes the small local model's context window.
        repair_system = (
            system_prompt
            + "\n\nSTRICT OUTPUT RULES:\n"
            + "- Return exactly one syntactically valid JSON object.\n"
            + "- Do not include Markdown fences, analysis, or prose outside the JSON.\n"
            + "- Use exactly the field names and structure required by the schema above.\n"
            + "- Use only the information and candidate IDs in the supplied input.\n"
            + "- If information is uncertain, express that in the relevant schema field.\n"
        )
        repair_user = (
            "Regenerate the answer to the input below. Your previous attempt could not be "
            "parsed as JSON. Follow the original schema exactly and return only the JSON object.\n\n"
            f"Original request/input:\n{user_prompt[:7500]}"
        )
        repaired_content = await self._chat(
            repair_system,
            repair_user,
            json_mode=True,
            max_output_tokens=1024,
            json_schema=response_schema,
        )
        repaired = self._extract_json(repaired_content)
        if not isinstance(repaired, dict):
            raise AIUnavailable(
                "The AI returned an incomplete or invalid JSON object after one retry. "
                "The output limit has been increased and the repair prompt shortened. "
                "No component selection was completed; retry once or use a more specific goal."
            )
        return repaired

    async def generate_text(self, system_prompt: str, user_prompt: str) -> str:
        return await self._chat(system_prompt, user_prompt, json_mode=False)

    @staticmethod
    def _extract_json(content: str) -> Any:
        # Some model versions may leak a reasoning wrapper despite think=false.
        cleaned = re.sub(r"<think>.*?</think>", "", content.strip(), flags=re.IGNORECASE | re.DOTALL)
        cleaned = re.sub(r"<analysis>.*?</analysis>", "", cleaned, flags=re.IGNORECASE | re.DOTALL)
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned.strip(), flags=re.IGNORECASE)
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            start = cleaned.find("{")
            end = cleaned.rfind("}")
            if start < 0 or end <= start:
                return None
            try:
                return json.loads(cleaned[start:end + 1])
            except json.JSONDecodeError:
                return None


ai_service = AIService()

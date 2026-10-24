from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ..config import REPO_DIR, settings


@dataclass(frozen=True)
class CatalogueEntry:
    id: str
    name: str
    library: str
    source_name: str
    description: str
    category: str
    file: str | None = None
    symbol_preview: str | None = None
    path: Path | None = None
    source: str = "KiCad"

    def public_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "name": self.name,
            "library": self.library,
            "sourceName": self.source_name,
            "description": self.description,
            "category": self.category,
            "file": self.file,
            "symbolPreview": self.symbol_preview,
            "source": self.source,
        }


class CatalogueError(RuntimeError):
    pass


class ComponentCatalogue:
    """Combines Circuitra Essentials with an optional local KiCad symbol catalogue."""

    def __init__(self) -> None:
        self._essentials: list[dict[str, Any]] | None = None
        self._kicad_root: Path | None = None
        self._kicad_entries: list[CatalogueEntry] | None = None
        self._kicad_by_id: dict[str, CatalogueEntry] = {}
        self._kicad_path_by_id: dict[str, Path] = {}

    def _load_essentials(self) -> list[dict[str, Any]]:
        if self._essentials is None:
            try:
                data = json.loads(settings.essentials_path.read_text(encoding="utf-8"))
                items = data.get("components", [])
                if not isinstance(items, list):
                    raise ValueError("The essentials file does not contain a component list.")
                self._essentials = [item for item in items if isinstance(item, dict) and isinstance(item.get("id"), str)]
            except (OSError, json.JSONDecodeError, ValueError) as exc:
                raise CatalogueError(f"Circuitra Essentials could not be loaded: {exc}") from exc
        return self._essentials

    @staticmethod
    def _normalise_index_entry(raw: Any, root: Path, default_file: str | None = None) -> CatalogueEntry | None:
        if not isinstance(raw, dict):
            return None
        component_id = raw.get("id")
        filename = raw.get("file") or default_file
        if not isinstance(component_id, str) or not component_id or not isinstance(filename, str):
            return None
        # A catalogue entry must not be able to escape the configured directory.
        if Path(filename).name != filename or Path(filename).suffix.lower() != ".json":
            return None
        component_path = root / filename
        library = raw.get("library")
        if not isinstance(library, str) or not library:
            parts = component_id.split(":")
            library = parts[1] if len(parts) >= 3 and parts[0] == "kicad" else "Other"
        source_name = raw.get("sourceName") if isinstance(raw.get("sourceName"), str) else raw.get("name")
        if not isinstance(source_name, str) or not source_name:
            source_name = component_id.rsplit(":", 1)[-1]
        name = raw.get("name") if isinstance(raw.get("name"), str) and raw.get("name") else source_name
        description = raw.get("description") if isinstance(raw.get("description"), str) else ""
        category = raw.get("category") if isinstance(raw.get("category"), str) else library
        if not category or category == "Uncategorized":
            category = library
        preview = raw.get("symbolPreview") if isinstance(raw.get("symbolPreview"), str) else None
        return CatalogueEntry(
            id=component_id,
            name=name,
            library=library,
            source_name=source_name,
            description=description,
            category=category,
            file=filename,
            symbol_preview=preview,
            path=component_path,
            source="KiCad",
        )

    def _candidate_roots(self) -> list[Path]:
        configured = settings.catalogue_path
        roots: list[Path] = []
        if configured:
            path = Path(configured).expanduser()
            roots.extend([path, path / "components"])
        roots.extend([
            REPO_DIR / "tools" / "component-ingestion" / "output-catalogue-kicad9-v2" / "components",
            REPO_DIR / "frontend" / "public" / "components" / "kicad",
            REPO_DIR / "public" / "components" / "kicad",
            Path(__file__).resolve().parents[2] / "data" / "catalogue" / "components",
        ])
        unique: list[Path] = []
        for path in roots:
            resolved = path.resolve()
            if resolved not in unique and resolved.is_dir():
                unique.append(resolved)
        return unique

    def _load_kicad(self) -> None:
        if self._kicad_entries is not None:
            return
        self._kicad_entries = []
        self._kicad_by_id = {}
        self._kicad_path_by_id = {}
        root: Path | None = None
        index_data: dict[str, Any] | None = None
        for candidate in self._candidate_roots():
            index_file = candidate / "component-index.json"
            if index_file.is_file():
                try:
                    parsed = json.loads(index_file.read_text(encoding="utf-8"))
                except (OSError, json.JSONDecodeError):
                    continue
                if isinstance(parsed, dict) and isinstance(parsed.get("components"), list):
                    root, index_data = candidate, parsed
                    break
            # The current frontend ZIP also carries a bundled subset of raw KiCad JSON.
            if any(candidate.glob("*.json")):
                root = candidate
                index_data = None
                break
        if root is None:
            self._kicad_root = None
            return
        self._kicad_root = root
        if index_data is not None:
            raws = index_data.get("components", [])
            for raw in raws:
                entry = self._normalise_index_entry(raw, root)
                if entry is None or not entry.path or not entry.path.is_file():
                    continue
                self._add_kicad_entry(entry)
        else:
            for path in sorted(root.glob("*.json")):
                if path.name == "component-index.json":
                    continue
                try:
                    data = json.loads(path.read_text(encoding="utf-8"))
                except (OSError, json.JSONDecodeError):
                    continue
                if not isinstance(data, dict) or not isinstance(data.get("id"), str):
                    continue
                parts = data["id"].split(":")
                library = parts[1] if len(parts) >= 3 and parts[0] == "kicad" else "Other"
                entry = self._normalise_index_entry({
                    "id": data.get("id"),
                    "file": path.name,
                    "name": data.get("description") or data.get("name") or data.get("id"),
                    "sourceName": data.get("name") or data.get("id"),
                    "library": library,
                    "description": data.get("description") or "",
                    "category": data.get("category") or library,
                    "symbolPreview": (data.get("assets") or {}).get("symbolPreview") if isinstance(data.get("assets"), dict) else None,
                }, root)
                if entry is not None:
                    self._add_kicad_entry(entry)

    def _add_kicad_entry(self, entry: CatalogueEntry) -> None:
        # IDs are authoritative. Duplicate IDs in a malformed index are ignored after the first.
        if entry.id in self._kicad_by_id:
            return
        self._kicad_entries.append(entry)  # type: ignore[union-attr]
        self._kicad_by_id[entry.id] = entry
        if entry.path is not None:
            self._kicad_path_by_id[entry.id] = entry.path

    @staticmethod
    def _essential_entry(component: dict[str, Any]) -> CatalogueEntry:
        return CatalogueEntry(
            id=str(component["id"]),
            name=str(component.get("name") or component["id"]),
            library="Circuitra Essentials",
            source_name=str(component.get("name") or component["id"]),
            description=str(component.get("description") or ""),
            category=str(component.get("category") or "Other"),
            source="Circuitra Essentials",
        )

    def entries(self) -> list[CatalogueEntry]:
        essentials = [self._essential_entry(item) for item in self._load_essentials()]
        self._load_kicad()
        return essentials + list(self._kicad_entries or [])

    def status(self) -> dict[str, Any]:
        essentials = self._load_essentials()
        self._load_kicad()
        kicad_count = len(self._kicad_entries or [])
        roots = self._candidate_roots()
        return {
            "available": bool(essentials) or kicad_count > 0,
            "essentialsAvailable": bool(essentials),
            "essentialsCount": len(essentials),
            "kicadAvailable": kicad_count > 0,
            "kicadComponentCount": kicad_count,
            "componentCount": len(essentials) + kicad_count,
            "kicadRoot": str(self._kicad_root) if self._kicad_root else None,
            "configuredCataloguePath": settings.catalogue_path or None,
            "hint": None if kicad_count else "Full KiCad catalogue is not configured; Circuitra Essentials remains available. Set CIRCUITRA_CATALOGUE_PATH to a folder containing component-index.json to enable the imported catalogue.",
        }

    def get(self, component_id: str) -> dict[str, Any] | None:
        for component in self._load_essentials():
            if component.get("id") == component_id:
                return component
        self._load_kicad()
        entry = self._kicad_by_id.get(component_id)
        if entry is None or entry.path is None:
            return None
        try:
            data = json.loads(entry.path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise CatalogueError(f"Could not read catalogue component {component_id}: {exc}") from exc
        if not isinstance(data, dict) or data.get("id") != component_id:
            raise CatalogueError(f"Catalogue component data failed validation for ID {component_id}.")
        return data

    @staticmethod
    def _match_score(entry: CatalogueEntry, query: str) -> int:
        if not query:
            return 0
        q = query.casefold()
        fields = [entry.name, entry.source_name, entry.id, entry.description, entry.library, entry.category]
        lowered = [field.casefold() for field in fields]
        if lowered[0] == q:
            return 0
        if lowered[1] == q:
            return 1
        if lowered[2] == q:
            return 2
        if lowered[0].startswith(q):
            return 3
        if lowered[1].startswith(q):
            return 4
        if any(q in field for field in lowered):
            return 5
        return 6

    @staticmethod
    def _matches(entry: CatalogueEntry, query: str) -> bool:
        if not query:
            return True
        q = query.casefold()
        return any(q in field.casefold() for field in [entry.id, entry.name, entry.source_name, entry.description, entry.library, entry.category])

    def search(self, query: str = "", library: str | None = None, category: str | None = None, limit: int = 40, offset: int = 0) -> dict[str, Any]:
        entries = self.entries()
        q = query.strip()[:160]
        library_key = library.strip().casefold() if library else ""
        category_key = category.strip().casefold() if category else ""
        matches = [item for item in entries if self._matches(item, q)
                   and (not library_key or item.library.casefold() == library_key)
                   and (not category_key or item.category.casefold() == category_key)]
        matches.sort(key=lambda item: (self._match_score(item, q), item.name.casefold(), item.id))
        bounded_limit = max(1, min(100, limit))
        bounded_offset = max(0, offset)
        return {
            "items": [item.public_dict() for item in matches[bounded_offset:bounded_offset + bounded_limit]],
            "total": len(matches), "offset": bounded_offset, "limit": bounded_limit,
        }

    @staticmethod
    def _tokens(value: str) -> set[str]:
        return {token for token in re.findall(r"[a-z0-9]+", value.casefold()) if len(token) >= 2}

    def find_plan_candidates(self, prompt: str, limit: int = 32) -> list[dict[str, Any]]:
        """Retrieve real definitions for planning. Only these IDs/pins may be returned by AI."""
        aliases = {
            "distance": ["ultrasonic", "hc sr04"],
            "parking": ["ultrasonic", "servo", "led", "buzzer"],
            "temperature": ["dht22", "thermistor"],
            "humidity": ["dht22"],
            "motion": ["pir"],
            "light": ["photoresistor", "ldr"],
            "wireless": ["esp32"],
            "wifi": ["esp32"],
            "bluetooth": ["esp32"],
            "microcontroller": ["esp32", "arduino uno", "raspberry pi pico"],
            "controller": ["esp32", "arduino uno", "raspberry pi pico"],
            "indicator": ["led", "buzzer"],
            "alarm": ["buzzer", "led"],
            "led": ["resistor", "current limiting resistor"],
        }
        original = prompt.casefold()
        expanded_terms = [original]
        for key, values in aliases.items():
            if key in original:
                expanded_terms.extend(values)
        stopwords = {
            "a", "an", "the", "build", "create", "design", "make", "based", "using", "with",
            "for", "that", "can", "be", "used", "to", "from", "into", "and", "or", "of", "by",
            "please", "want", "need", "simple", "smart", "circuit", "project", "system", "iot",
            "monitor", "monitoring", "use", "connect", "controlled", "control", "device", "devices", "sensor", "sensors",
        }
        words: set[str] = set()
        for term in expanded_terms:
            words.update(token for token in self._tokens(term) if token not in stopwords)
        scored: list[tuple[int, CatalogueEntry]] = []
        explicit_esp32 = "esp32" in original
        explicit_arduino = "arduino" in original
        explicit_pico = "pico" in original and ("raspberry" in original or "rp2040" in original)
        explicit_board = explicit_esp32 or explicit_arduino or explicit_pico
        generic_circuit_request = any(word in original for word in ("build", "create", "design", "circuit", "project", "monitor", "monitoring", "iot", "system"))
        for entry in self.entries():
            searchable = " ".join([entry.id, entry.name, entry.source_name, entry.description, entry.library]).casefold()
            search_words = self._tokens(searchable)
            overlap = words & search_words
            score = len(overlap) * 3
            if entry.name.casefold() in original:
                score += 14
            if entry.id.casefold() in original:
                score += 18
            # Ensure the exact board explicitly requested by the user stays in the candidate set.
            if entry.id == "board-esp32-devkit" and explicit_esp32:
                score += 30
            elif entry.id == "board-arduino-uno" and explicit_arduino:
                score += 30
            elif entry.id == "board-raspberry-pi-pico" and explicit_pico:
                score += 30
            elif entry.source == "Circuitra Essentials" and entry.category.casefold() == "boards" and generic_circuit_request and not explicit_board:
                score += 2
            if score > 0:
                scored.append((score, entry))
        scored.sort(key=lambda pair: (-pair[0], pair[1].source != "Circuitra Essentials", pair[1].name.casefold()))

        results: list[dict[str, Any]] = []
        seen: set[str] = set()
        for _, entry in scored:
            if entry.id in seen:
                continue
            component = self.get(entry.id)
            if component is None:
                continue
            pins = component.get("pins") if isinstance(component.get("pins"), list) else []
            if not pins:
                symbol = component.get("symbol")
                units = symbol.get("units") if isinstance(symbol, dict) else None
                if isinstance(units, list):
                    pins = [pin for unit in units if isinstance(unit, dict) for pin in (unit.get("pins") or []) if isinstance(pin, dict)]
            pin_items: list[dict[str, Any]] = []
            seen_pins: set[str] = set()
            for pin in pins:
                if not isinstance(pin, dict):
                    continue
                pin_id = pin.get("id") or pin.get("number")
                if not isinstance(pin_id, str) or not pin_id or pin_id in seen_pins:
                    continue
                seen_pins.add(pin_id)
                pin_items.append({
                    "id": pin_id,
                    "number": str(pin.get("number") or pin_id),
                    "name": str(pin.get("name") or pin_id),
                    "electricalType": str(pin.get("electricalType") or "unspecified"),
                })
            properties = component.get("properties") if isinstance(component.get("properties"), list) else []
            results.append({
                "id": entry.id,
                "name": entry.name,
                "library": entry.library,
                "description": entry.description,
                "category": entry.category,
                "source": entry.source,
                "pins": pin_items[:120],
                "properties": properties[:12],
                "referencePrefix": component.get("referencePrefix"),
            })
            seen.add(entry.id)
            if len(results) >= max(1, min(50, limit)):
                break
        return results

    def verified_pin_ids(self, component_id: str) -> set[str]:
        component = self.get(component_id)
        if not component:
            return set()
        pins = component.get("pins") if isinstance(component.get("pins"), list) else []
        if not pins:
            symbol = component.get("symbol")
            units = symbol.get("units") if isinstance(symbol, dict) else None
            if isinstance(units, list):
                pins = [pin for unit in units if isinstance(unit, dict) for pin in (unit.get("pins") or []) if isinstance(pin, dict)]
        result: set[str] = set()
        for pin in pins:
            if isinstance(pin, dict):
                pin_id = pin.get("id") or pin.get("number")
                if pin_id is not None:
                    result.add(str(pin_id))
        return result


catalogue = ComponentCatalogue()

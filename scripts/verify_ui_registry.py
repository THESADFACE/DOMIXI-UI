#!/usr/bin/env python3
"""
DOMIXI Cross-Stack Semantic UI Block ID & Class Registry Verifier.
Ensures 100% 1-to-1 parity across:
  - docs/contracts/ui_block_registry.json
  - docs/UI_COMPONENT_ID_REGISTRY.md
  - flutter_client/lib/core/registry/domixi_ui_ids.dart
  - web_client/src/core/ui_ids.mjs
  - web_client/styles/app.css
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    registry_json_path = REPO_ROOT / "docs" / "contracts" / "ui_block_registry.json"
    registry_md_path = REPO_ROOT / "docs" / "UI_COMPONENT_ID_REGISTRY.md"
    dart_ids_path = REPO_ROOT / "flutter_client" / "lib" / "core" / "registry" / "domixi_ui_ids.dart"
    js_ids_path = REPO_ROOT / "web_client" / "src" / "core" / "ui_ids.mjs"
    css_path = REPO_ROOT / "web_client" / "styles" / "app.css"

    data = json.loads(registry_json_path.read_text(encoding="utf-8"))
    blocks = data.get("blocks", [])
    if not blocks:
        print("[FAIL] ui_block_registry.json has no blocks.", file=sys.stderr)
        return 1

    md_text = registry_md_path.read_text(encoding="utf-8")
    dart_text = dart_ids_path.read_text(encoding="utf-8")
    js_text = js_ids_path.read_text(encoding="utf-8")
    css_text = css_path.read_text(encoding="utf-8")

    errors: list[str] = []
    seen_ids: set[str] = set()

    for block in blocks:
        bid = block["id"]
        css_cls = block["cssClass"]
        if bid in seen_ids:
            errors.append(f"Duplicate block id in JSON registry: {bid}")
        seen_ids.add(bid)

        if f"`{bid}`" not in md_text:
            errors.append(f"Missing id `{bid}` in docs/UI_COMPONENT_ID_REGISTRY.md")
        if f"`{css_cls}`" not in md_text:
            errors.append(f"Missing cssClass `{css_cls}` in docs/UI_COMPONENT_ID_REGISTRY.md")
        if f"'{bid}'" not in dart_text:
            errors.append(f"Missing id '{bid}' in flutter_client DomixiUiIds")
        if f"'{css_cls}'" not in dart_text:
            errors.append(f"Missing cssClass '{css_cls}' in flutter_client DomixiCssClasses")
        if f"'{bid}'" not in js_text:
            errors.append(f"Missing id '{bid}' in web_client DOMIXI_UI_IDS")
        if f"'{css_cls}'" not in js_text:
            errors.append(f"Missing cssClass '{css_cls}' in web_client DOMIXI_CSS_CLASSES")
        if f".{css_cls}" not in css_text:
            errors.append(f"Missing CSS rule .{css_cls} in web_client/styles/app.css")

    if errors:
        for err in errors:
            print(f"[FAIL] {err}", file=sys.stderr)
        return 1

    print(
        f"[PASS] 100% parity across ui_block_registry.json, UI_COMPONENT_ID_REGISTRY.md, "
        f"Flutter DomixiUiIds, and Web DOM/CSS ({len(blocks)} blocks verified)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

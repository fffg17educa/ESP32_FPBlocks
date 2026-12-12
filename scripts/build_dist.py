#!/usr/bin/env python3
"""
Empaquetador 100 % offline para FPBlocks (1º CFGM IEA - IES Justo Millán).
Genera dist/FPBlocks_1CFGM_IEA.html incrustando CSS, Google Blockly local,
sprites en base64 y todos los módulos JS en orden estricto de dependencia.
"""

from __future__ import annotations

import base64
import re
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
INDEX_PATH = ROOT_DIR / "index.html"
CSS_PATH = ROOT_DIR / "css" / "styles.css"
SPRITE_PATH = ROOT_DIR / "vendor" / "blockly" / "media" / "sprites.png"
ICON_SVG_PATH = ROOT_DIR / "icons" / "icon.svg"
DIST_PATH = ROOT_DIR / "dist" / "FPBlocks_1CFGM_IEA.html"

# Orden estricto de carga de scripts (debe coincidir con index.html)
JS_ORDER = [
    "vendor/blockly/blockly_compressed.js",
    "vendor/blockly/msg/es.js",
    "boards/pins.js",
    "blocks/structure.js",
    "blocks/io.js",
    "blocks/control.js",
    "blocks/serial.js",
    "blocks/sensors.js",
    "blocks/toolbox.js",
    "generators/cpp.js",
    "generators/micropython.js",
    "examples/presets.js",
    "guide/validator.js",
    "guide/assistant.js",
    "ui/workspace.js",
    "ui/codePanel.js",
    "ui/pinModal.js",
    "ui/tutorialModal.js",
    "app.js",
]

FORBIDDEN_CDN_STRINGS = [
    "cdn.jsdelivr.net",
    "unpkg.com",
    "blockly-demo.appspot.com",
]


def read_text(path: Path) -> str:
    if not path.is_file():
        raise FileNotFoundError(f"Archivo requerido no encontrado: {path}")
    return path.read_text(encoding="utf-8")


def escape_inline_style(css_text: str) -> str:
    return re.sub(r"</style", r"<\\/style", css_text, flags=re.IGNORECASE)


def escape_inline_script(js_text: str) -> str:
    return re.sub(r"</script", r"<\\/script", js_text, flags=re.IGNORECASE)


def patch_blockly_for_offline(blockly_js: str, sprite_data_uri: str) -> str:
    """Incrusta sprites.png en base64 y elimina referencias externas en Blockly."""
    patched = blockly_js.replace(
        '"https://blockly-demo.appspot.com/static/media/"',
        '""',
    )
    patched = patched.replace(
        "url(<<<PATH>>>/sprites.png)",
        f"url({sprite_data_uri})",
    )
    patched = re.sub(
        r'url\("<<<PATH>>>/(?:handdelete|handclosed|handopen)\.cur"\),\s*',
        "",
        patched,
    )
    patched = patched.replace(
        'url:"sprites.png"',
        f'url:"{sprite_data_uri}"',
    )
    return patched


def verify_bundle(html: str) -> None:
    for forbidden in FORBIDDEN_CDN_STRINGS:
        if forbidden in html:
            raise RuntimeError(f"Se encontró una referencia externa prohibida en dist: {forbidden}")

    if re.search(r'\b(?:href|src)\s*=\s*"\./', html, flags=re.IGNORECASE):
        raise RuntimeError("Se detectó una referencia relativa residual (./) en dist")

    open_scripts = len(re.findall(r"<script\b", html, flags=re.IGNORECASE))
    close_scripts = len(re.findall(r"</script>", html, flags=re.IGNORECASE))
    if open_scripts == 0 or open_scripts != close_scripts:
        raise RuntimeError(
            f"Etiquetas <script> desbalanceadas en dist: {open_scripts} apertura vs {close_scripts} cierre"
        )

    open_styles = len(re.findall(r"<style\b", html, flags=re.IGNORECASE))
    close_styles = len(re.findall(r"</style>", html, flags=re.IGNORECASE))
    if open_styles == 0 or open_styles != close_styles:
        raise RuntimeError(
            f"Etiquetas <style> desbalanceadas en dist: {open_styles} apertura vs {close_styles} cierre"
        )

    # Verificar que los cuerpos internos no contienen </script ni </style sin escapar
    for match in re.finditer(r"<script\b[^>]*>(.*?)</script>", html, flags=re.IGNORECASE | re.DOTALL):
        body = match.group(1)
        if re.search(r"</script", body, flags=re.IGNORECASE):
            raise RuntimeError("Se detectó </script sin escapar dentro de un bloque <script>")

    for match in re.finditer(r"<style\b[^>]*>(.*?)</style>", html, flags=re.IGNORECASE | re.DOTALL):
        body = match.group(1)
        if re.search(r"</style", body, flags=re.IGNORECASE):
            raise RuntimeError("Se detectó </style sin escapar dentro de un bloque <style>")


def build() -> Path:
    html = read_text(INDEX_PATH)
    css = escape_inline_style(read_text(CSS_PATH))
    sprite_b64 = base64.b64encode(SPRITE_PATH.read_bytes()).decode("ascii")
    sprite_data_uri = f"data:image/png;base64,{sprite_b64}"
    icon_b64 = base64.b64encode(ICON_SVG_PATH.read_bytes()).decode("ascii")
    icon_data_uri = f"data:image/svg+xml;base64,{icon_b64}"

    # Eliminar enlace CSS externo, manifest, iconos relativos y scripts externos
    html = re.sub(
        r'\s*<link\s+rel="stylesheet"\s+href="(?:\./)?css/styles\.css"\s*/?>',
        "",
        html,
        flags=re.IGNORECASE,
    )
    html = re.sub(
        r'\s*<link\s+rel="(?:manifest|icon|apple-touch-icon)"[^>]*>',
        "",
        html,
        flags=re.IGNORECASE,
    )
    html = re.sub(
        r'\s*<script[^>]*\ssrc="[^"]+"[^>]*></script>',
        "",
        html,
        flags=re.IGNORECASE,
    )
    # Limpiar comentarios de carga de scripts en head
    html = re.sub(r"\s*<!--\s*Google Blockly[^>]*-->", "", html)
    html = re.sub(r"\s*<!--\s*Módulos de FPBlocks[^>]*-->", "", html)

    icon_tag = f'    <link rel="icon" type="image/svg+xml" href="{icon_data_uri}" />'
    style_block = f"{icon_tag}\n    <style>\n{css}\n    </style>\n  </head>"
    if "</head>" not in html:
        raise RuntimeError("No se encontró </head> en index.html")
    html = html.replace("</head>", style_block, 1)

    script_tags = [
        "    <script>\n      window.FPBLOCKS_OFFLINE_MODE = true;\n    </script>"
    ]
    for rel_path in JS_ORDER:
        js_content = read_text(ROOT_DIR / rel_path)
        if rel_path == "vendor/blockly/blockly_compressed.js":
            js_content = patch_blockly_for_offline(js_content, sprite_data_uri)
        escaped_js = escape_inline_script(js_content)
        script_tags.append(f"    <!-- {rel_path} -->\n    <script>\n{escaped_js}\n    </script>")

    scripts_bundle = "\n".join(script_tags) + "\n  </body>"
    if "</body>" not in html:
        raise RuntimeError("No se encontró </body> en index.html")
    html = html.replace("</body>", scripts_bundle, 1)

    verify_bundle(html)

    DIST_PATH.parent.mkdir(parents=True, exist_ok=True)
    DIST_PATH.write_text(html, encoding="utf-8")
    return DIST_PATH


if __name__ == "__main__":
    try:
        out_path = build()
        size_kb = out_path.stat().st_size / 1024.0
        print(f"OK: generado {out_path.relative_to(ROOT_DIR)} ({size_kb:.1f} KiB) · verificación HTML correcta.")
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)

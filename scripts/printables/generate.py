# /// script
# requires-python = ">=3.12"
# dependencies = [
#   "django==4.2.*",
#   "weasyprint>=62",
#   "pillow",
#   "typer",
#   "lxml",
#   "yattag",
#   "tinycss",
#   "uniseg",
#   "python-bidi",
#   "pyyaml",
#   "markdown",
#   "pypdfium2",
# ]
# ///
"""Pre-generate every option combination of an upstream CS Unplugged printable.

Runs the upstream generator classes unmodified, with just enough Django
configured in-process to render their templates (no database, no server).
Seeds `random` per option combination, so the generators that shuffle (sorting
networks, number hunt, searching cards) produce the same bytes on every run.
Writes PDFs to <out>/<slug>/, named exactly as upstream's `makeresources`
names them (and so as production serves them under /static/resources/en/<slug>/),
then merges the resource's metadata into resources.json.

    uv run scripts/printables/generate.py /path/to/cs-unplugged/csunplugged binary-cards

Stubbed/replaced relative to upstream:
- Resource model rows (slug, name, content, copies): read from
  resources/content/structure/resources.yaml and content/en/<slug>.md instead.
- css/print-resource-pdf.css: upstream builds it from SCSS + Bootstrap via gulp;
  here build-print-css.py compiles the same SCSS and the result is committed.
- Thumbnails: upstream uses WeasyPrint's removed write_png; the default-options
  thumbnail page is rasterised from a one-page PDF with pdfium instead.
"""

import json
import os
import random
import shutil
import sys
import time
import zlib
from pathlib import Path
from urllib.parse import urlencode

import typer

REPO_ROOT = Path(__file__).resolve().parents[2]
LANGUAGE = "en"

PRINT_CSS = Path(__file__).resolve().parent / "print-resource-pdf.css"


def configure_django(upstream: Path, build_root: Path) -> None:
    sys.path.insert(0, str(upstream))
    os.chdir(upstream)  # generators open "static/..." relative to csunplugged/
    import django
    from django.conf import settings

    settings.configure(
        DEBUG=False,
        SECRET_KEY="offline",
        USE_I18N=True,
        LANGUAGE_CODE=LANGUAGE,
        INSTALLED_APPS=[],
        BUILD_ROOT=str(build_root) + os.sep,
        RESOURCE_GENERATORS_PACKAGE="resources.generators",
        TEMPLATES=[{
            "BACKEND": "django.template.backends.django.DjangoTemplates",
            "DIRS": [str(upstream / "templates")],
            "OPTIONS": {"builtins": [], "libraries": {}},
        }],
    )
    django.setup()


def use_upstream_fonts(upstream: Path, build_root: Path) -> None:
    """Point fontconfig at upstream's fonts, as its Docker image installs them.

    Upstream's CSS names "CS Unplugged Headings" with no @font-face, so the font
    must be a system font; the OTF's family is just "CS Unplugged", hence the alias.
    """
    conf = build_root / "fonts.conf"
    conf.write_text(f"""<?xml version="1.0"?>
<fontconfig>
  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>
  <dir>{upstream / "static/fonts"}</dir>
  <match target="pattern">
    <test name="family"><string>CS Unplugged Headings</string></test>
    <edit name="family" mode="assign" binding="same"><string>CS Unplugged</string></edit>
  </match>
</fontconfig>
""", encoding="utf-8")
    os.environ["FONTCONFIG_FILE"] = str(conf)  # before weasyprint loads fontconfig


def prepare_build_root(upstream: Path, build_root: Path) -> None:
    (build_root / "css").mkdir(parents=True, exist_ok=True)
    (build_root / "img").mkdir(parents=True, exist_ok=True)
    (build_root / "css" / "print-resource-pdf.css").write_bytes(PRINT_CSS.read_bytes())
    shutil.copy(upstream / "static/img/logo-small.png", build_root / "img/logo-small.png")


def read_resource(upstream: Path, slug: str) -> tuple[str, str, bool, str]:
    """Return (generator module, name, copies, description html) for a slug."""
    import markdown
    import yaml

    structure = yaml.safe_load((upstream / "resources/content/structure/resources.yaml").read_text())
    entry = structure[slug]
    md = (upstream / f"resources/content/{LANGUAGE}/{slug}.md").read_text(encoding="utf-8")
    title_line, _, body = md.partition("\n")
    assert title_line.startswith("# "), f"{slug}.md must start with an H1"
    html = markdown.markdown(body.strip())
    return entry["generator-module"], title_line[2:].strip(), entry["copies"], html


def main(
    upstream: Path = typer.Argument(..., help="Path to the upstream csunplugged/ directory", exists=True, file_okay=False),
    slug: str = typer.Argument(..., help="Resource slug, e.g. binary-cards"),
    out: Path = typer.Option(REPO_ROOT / "out/resources", help="Output root; PDFs go in <out>/<slug>/"),
    metadata: Path = typer.Option(REPO_ROOT / "src/data/resources.json", help="resources.json to merge into"),
    thumbnail_dir: Path = typer.Option(REPO_ROOT / "src/assets/img/resources", help="Thumbnails go in <dir>/<slug>/thumbnail.png"),
) -> None:
    upstream = upstream.resolve()
    out, metadata, thumbnail_dir = out.resolve(), metadata.resolve(), thumbnail_dir.resolve()
    build_root = out.parent / ".build"
    prepare_build_root(upstream, build_root)
    use_upstream_fonts(upstream, build_root)
    configure_django(upstream, build_root)

    from django.http.request import QueryDict
    from django.conf import settings
    from resources.utils.get_resource_generator import get_resource_generator
    from resources.utils.resource_parameters import EnumResourceParameter
    from resources.utils.resource_valid_configurations import resource_valid_configurations

    module, name, copies, description = read_resource(upstream, slug)
    template = get_resource_generator(module)
    options = template.get_options()
    if not all(isinstance(o, EnumResourceParameter) for o in options.values()):
        raise TypeError("Only EnumResourceParameters are supported for pre-generation")
    combos = resource_valid_configurations({o.name: list(o.valid_values) for o in options.values()})

    pdf_dir = out / slug
    shutil.rmtree(pdf_dir, ignore_errors=True)
    pdf_dir.mkdir(parents=True)

    start = time.monotonic()
    files = []
    for combo in combos:
        if copies:
            combo = {**combo, "copies": 20}  # settings.RESOURCE_COPY_AMOUNT upstream
        query = urlencode(combo, doseq=True)
        random.seed(zlib.crc32(f"{slug}?{query}".encode()))
        generator = get_resource_generator(module, QueryDict(query))
        pdf, filename = generator.pdf(name)
        filename = f"{filename}.pdf"
        (pdf_dir / filename).write_bytes(pdf)
        files.append({
            "options": {k: v for k, v in combo.items() if k != "copies"},
            "filename": filename,
            "bytes": len(pdf),
        })
        print(f"  {filename} ({len(pdf):,} bytes)")
    print(f"{len(files)} PDFs in {time.monotonic() - start:.1f}s -> {pdf_dir}")

    write_thumbnail(slug, module, name, thumbnail_dir / slug / "thumbnail.png")

    entry = {
        "slug": slug,
        "name": name,
        "description": description,
        "options": [
            {
                "name": o.name,
                "label": str(o.description),
                "default": o.default,
                "values": [{"value": v, "label": str(label)} for v, label in o.valid_values.items()],
            }
            for o in sorted(options.values(), key=lambda o: o.name)
        ],
        "files": files,
    }
    existing = json.loads(metadata.read_text()) if metadata.exists() else []
    merged = sorted([e for e in existing if e["slug"] != slug] + [entry], key=lambda e: e["slug"])
    metadata.parent.mkdir(parents=True, exist_ok=True)
    metadata.write_text(json.dumps(merged, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"metadata -> {metadata}")


def write_thumbnail(slug: str, module: str, name: str, path: Path) -> None:
    """Rasterise the page flagged `thumbnail` (default options) at 72 dpi, as upstream does."""
    import pypdfium2 as pdfium
    from resources.utils.get_resource_generator import get_resource_generator

    from django.http.request import QueryDict

    defaults = get_resource_generator(module).get_option_defaults()
    query = urlencode(defaults)
    random.seed(zlib.crc32(f"{slug}?{query}".encode()))
    generator = get_resource_generator(module, QueryDict(query))
    generator.copies = False
    original = generator.data
    generator.data = lambda: [p for p in _as_list(original()) if p.get("thumbnail")] or _as_list(original())[:1]
    pdf, _ = generator.pdf(name)
    path.parent.mkdir(parents=True, exist_ok=True)
    pdfium.PdfDocument(pdf)[0].render(scale=1.0).to_pil().save(path)  # scale 1.0 = 72 dpi
    print(f"thumbnail -> {path}")


def _as_list(data):
    return data if isinstance(data, list) else [data]


if __name__ == "__main__":
    typer.run(main)

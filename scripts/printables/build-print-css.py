# /// script
# requires-python = ">=3.12"
# dependencies = ["libsass", "typer"]
# ///
"""Compile upstream's print stylesheet (SCSS + Bootstrap 4) to print-resource-pdf.css.

    uv run scripts/printables/build-print-css.py /path/to/cs-unplugged/csunplugged

Bootstrap is fetched with `npm pack` at the version upstream's package.json pins.
The output sits next to this script and is committed, so generate.py needs
neither Node nor libsass.
"""

import json
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

import sass
import typer

OUTPUT = Path(__file__).resolve().parent / "print-resource-pdf.css"
NOTICE = """\
/* Compiled by build-print-css.py from uccser/cs-unplugged's print-resource-pdf.scss
   (MIT, see LICENCE) and Bootstrap {version} (MIT, Copyright 2011-2017 Twitter, Inc.
   and The Bootstrap Authors; see third-party-licences/bootstrap.txt). */

"""


def main(
    upstream: Path = typer.Argument(..., help="Path to the upstream csunplugged/ directory", exists=True, file_okay=False),
) -> None:
    version = json.loads((upstream / "package.json").read_text())["devDependencies"]["bootstrap"]
    with tempfile.TemporaryDirectory() as tmp_name:
        tmp = Path(tmp_name)
        subprocess.run(["npm", "pack", f"bootstrap@{version}"], cwd=tmp, check=True, capture_output=True)
        with tarfile.open(tmp / f"bootstrap-{version}.tgz") as tar:
            tar.extractall(tmp / "node_modules", filter="data")
        (tmp / "node_modules/package").rename(tmp / "node_modules/bootstrap")
        shutil.copytree(upstream / "static/scss", tmp / "scss")
        css = sass.compile(filename=str(tmp / "scss/print-resource-pdf.scss"), include_paths=[str(tmp), str(tmp / "scss")])
    OUTPUT.write_text(NOTICE.format(version=version) + css, encoding="utf-8")
    print(f"bootstrap {version} -> {OUTPUT}")


if __name__ == "__main__":
    typer.run(main)

"""Build an offline entry from the working manuscript and pinned local toolkit."""
from pathlib import Path
from html import escape
import json

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
# The toolkit is otherwise verbatim. A classic-script wrapper supports file://.
toolkit = (root.parent / "creative-graphics-toolkit/src/toolkit.mjs").read_text()
body = toolkit.removesuffix("export {createToolkit};\n").removesuffix("export {createToolkit};")
assert body != toolkit
(dist / "vendor/creative-graphics/toolkit.js").write_text(
    "(() => {\n" + body + "\nwindow.createCourtToolkit = createToolkit;\n})();\n")

manuscript = (root / "docs/editorial/manuscript-2026-11-30.md").read_text()
paragraphs = manuscript.split("*입증하면 된다는데*", 1)[1].strip().split("\n\n")
scenes = json.loads((root / "src/dual-path-scenes.json").read_text())
assert sorted(n for s in scenes for n in s["paragraphs"]) == list(range(1, len(paragraphs)+1))
sections = []
for i, scene in enumerate(scenes):
    paras = []
    for n in scene["paragraphs"]:
        raw = paragraphs[n-1]
        tag = "blockquote" if raw.startswith("> ") else "p"
        paras.append(f'<{tag} data-paragraph="{n}">{escape(raw.removeprefix("> "))}</{tag}>')
    sections.append(f'<section id="{scene["id"]}" data-scene {"" if i == 0 else "hidden"}>'
                    f'<h2>{escape(scene["title"])}</h2>' + "\n".join(paras) + '</section>')
template = (root / "src/dual-path.html").read_text()
services = json.loads((root / "src/dual-path-services.json").read_text())
public = []
for record in services:
    anchor = record["sceneAnchor"]
    assert anchor["phrase"] in paragraphs[anchor["paragraph"] - 1]
    assert any(s["id"] == anchor["scene"] and anchor["paragraph"] in s["paragraphs"] for s in scenes)
    public.append({key: record[key] for key in ("id", "sceneAnchor", "side", "displayText")})
template = template.replace("<!-- service data -->", json.dumps(public, ensure_ascii=False).replace("<", chr(92) + "u003c"))
references = json.loads((root / "src/dual-path-statistics.json").read_text())
template = template.replace("<!-- references -->", json.dumps(references, ensure_ascii=False).replace("<", chr(92) + "u003c"))
template = template.replace("<!-- ppl measurements -->", (root / "src/ppl-measurements.json").read_text().replace("<", chr(92) + "u003c"))
(dist / "dual-path.html").write_text(template.replace("<!-- manuscript -->", "\n".join(sections)))

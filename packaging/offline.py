"""Assemble one network-free file from the served web UI."""
from pathlib import Path
import re
import sys

base = Path(__file__).resolve().parents[1] / "web"
html = (base / "index.html").read_text(encoding="utf-8")


def inline(match):
    style, script = match.groups()
    data = (base / (style or script)).read_text(encoding="utf-8")
    tag = "style" if style else "script"
    escaped = re.sub(rf"</{tag}", lambda m: "<\\/" + m.group()[2:], data, flags=re.IGNORECASE)
    return f"<{tag}>\n{escaped}\n</{tag}>"


# Process only the template. Embedded prototypes may themselves contain HTML end tags.
licenses = ("vendor/LICENSE", "vendor/DOMPurify-LICENSE.txt")
license_text = "\n".join((base / name).read_text(encoding="utf-8") for name in licenses)
html = html.replace("</body>", "<!--\n" + license_text.replace("--", "- -") + "\n-->\n</body>")
html = re.sub(
    r'<link rel="stylesheet" href="([\w/-]+\.css)">|<script src="([\w/.-]+\.js)"></script>',
    inline, html,
)
Path(sys.argv[1]).write_text(html, encoding="utf-8")

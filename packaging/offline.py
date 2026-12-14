"""Assemble one network-free file from the served web UI."""
from pathlib import Path
import sys

base = Path(__file__).resolve().parents[1] / "web"
html = (base/"index.html").read_text(encoding="utf-8")
for name in ("workbench.css", "app.css", "tool-plan.css"):
    data = (base/name).read_text(encoding="utf-8")
    html = html.replace(f'<link rel="stylesheet" href="{name}">', "<style>\n"+data+"\n</style>")
for name in ("vendor/lucide.js", "business.js", "profile-import.js", "browser.js", "workbench.js", "decisions.js", "brain.js", "tool-routing.js", "tool-plan.js", "app.js", "identity.js"):
    data = (base/name).read_text(encoding="utf-8")
    html = html.replace(f'<script src="{name}"></script>', "<script>\n"+data.replace("</script", "<\\/script")+"\n</script>")
license_text = (base/"vendor/LICENSE").read_text(encoding="utf-8")
Path(sys.argv[1]).write_text(html.replace("</body>", "<!--\n"+license_text.replace("--","- -")+"\n-->\n</body>"),encoding="utf-8")

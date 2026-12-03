"""Le serveur local du banc 3D des bijoux (jamais déployé) : sert la racine du dépôt, comme `python3 -m http.server`, et reçoit la scène que le
banc enregistre (POST /enregistre → etude/bijoux3d/sortie/scene.json, plus scene_<mot>.json), que le script Blender lit ensuite.
Usage, depuis la racine du dépôt : python3 etude/bijoux3d/serveur.py [port]   (8010 par défaut) ;
puis http://localhost:8010/etude/bijoux3d/index.html"""

import http.server
import json
import re
import socketserver
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]
SORTIE = Path(__file__).resolve().parent / "sortie"


class Gestionnaire(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(RACINE), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")   # le banc change souvent : jamais d'ancienne version
        super().end_headers()

    def do_POST(self):
        if self.path != "/enregistre":
            self.send_error(404)
            return
        corps = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        try:
            scene = json.loads(corps)
        except ValueError:
            self.send_error(400, "JSON invalide")
            return
        SORTIE.mkdir(exist_ok=True)
        mot = re.sub(r"[^0-9a-zA-Z_-]", "", "_".join(str(k) for k in scene.get("mot", []))) or "vide"
        (SORTIE / "scene.json").write_bytes(corps)
        (SORTIE / f"scene_{scene.get('style', 'x')}_{mot}.json").write_bytes(corps)
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"enregistre": str(SORTIE / "scene.json")}).encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8010
    with socketserver.ThreadingTCPServer(("127.0.0.1", port), Gestionnaire) as h:
        print(f"banc 3D des bijoux : http://localhost:{port}/etude/bijoux3d/index.html")
        h.serve_forever()

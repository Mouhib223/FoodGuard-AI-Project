"""Démarrage local uniquement. La fenêtre s'ouvre quand le modèle est prêt."""
import argparse
import asyncio
import json
import os
from pathlib import Path
import time
from urllib.request import build_opener, ProxyHandler
import webbrowser

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8000
URL = f"http://{HOST}:{PORT}"
SIGNAL = ROOT / ".foodguard-stop"


def running():
    try:
        client = build_opener(ProxyHandler({}))
        with client.open(URL + "/api/health", timeout=1) as r:
            return json.load(r).get("model") == "FoodGuard-KNN"
    except (OSError, ValueError, AttributeError):
        return False


async def serve(open_browser):
    import uvicorn
    from backend.main import app
    config = uvicorn.Config(app, host=HOST, port=PORT, access_log=False)
    server = uvicorn.Server(config)
    start = time.time_ns()
    task = asyncio.create_task(server.serve())
    while not server.started and not task.done():
        await asyncio.sleep(.1)
    if server.started:
        print("FoodGuard AI", URL, flush=True)
        if open_browser:
            webbrowser.open(URL)
    while not task.done():
        if SIGNAL.exists() and SIGNAL.stat().st_mtime_ns >= start:
            server.should_exit = True
        await asyncio.sleep(.5)
    await task
    if not server.started:
        raise SystemExit("Echec au demarrage du serveur.")


if __name__ == "__main__":
    os.chdir(ROOT)
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--stop", action="store_true")
    args = parser.parse_args()
    if args.stop:
        SIGNAL.touch()
        print("Demande d'arret envoyee a cette application.")
    elif running():
        print("FoodGuard est deja ouvert", URL)
        if not args.no_browser:
            webbrowser.open(URL)
    else:
        print("Chargement du modele FoodGuard...", flush=True)
        asyncio.run(serve(not args.no_browser))

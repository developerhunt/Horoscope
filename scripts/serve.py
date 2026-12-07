"""Run the Vite UI and the chart API together from the repository root."""
import hashlib
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import time
from urllib.request import urlopen
import venv

root = Path(__file__).resolve().parent.parent
os.chdir(root)
env_dir = root / ".venv"
python = env_dir / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
if not python.exists():
    venv.create(env_dir, with_pip=True)
requirements = root / "backend/requirements.txt"
stamp = env_dir / ".horoscope-requirements"
digest = hashlib.sha256(requirements.read_bytes()).hexdigest()
if not stamp.exists() or stamp.read_text() != digest:
    subprocess.run([python, "-m", "pip", "install", "-r", requirements], check=True)
    stamp.write_text(digest)

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = f"http://127.0.0.1:{port}"
children = []
signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
try:
    api = subprocess.Popen([python, "-m", "uvicorn", "backend.main:app",
                            "--host", "127.0.0.1", "--port", port])
    children.append(api)
    for _ in range(300):
        if api.poll() is not None:
            sys.exit("Chart API failed to start. See the backend log above.")
        try:
            with urlopen(origin, timeout=1):
                break
        except OSError:
            time.sleep(0.1)
    else:
        sys.exit("Timed out starting the chart API.")
    ui = subprocess.Popen(["node", "node_modules/vite/bin/vite.js", *sys.argv[1:]],
                          env={**os.environ, "HOROSCOPE_API_ORIGIN": origin})
    children.append(ui)
    while ui.poll() is None and api.poll() is None:
        time.sleep(0.25)
    sys.exit(ui.returncode if ui.returncode is not None else 1)
finally:
    for child in reversed(children):
        if child.poll() is None:
            child.terminate()
    for child in children:
        child.wait()

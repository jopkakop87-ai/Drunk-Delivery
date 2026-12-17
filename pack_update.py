import os
import json
import shutil
import subprocess
import zipfile

APP_DIR = os.path.dirname(os.path.abspath(__file__))
DIST_DIR = os.path.join(APP_DIR, "dist")
VERSION_FILE = os.path.join(APP_DIR, "version.json")
ZIP_PATH = os.path.join(APP_DIR, "dist.zip")


def bump_version():
    try:
        with open(VERSION_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        data = {}
    version = int(data.get("version", 0)) + 1
    dist_url = data.get("dist_url", "https://raw.githubusercontent.com/jopkakop87-ai/Drunk-Delivery/main/dist.zip")
    with open(VERSION_FILE, "w", encoding="utf-8") as f:
        json.dump({"version": version, "dist_url": dist_url}, f)
    return version


def build():
    print("Запускаю npm run build ...")
    result = subprocess.run(["npm", "run", "build"], cwd=APP_DIR, shell=True)
    if result.returncode != 0:
        raise SystemExit("Ошибка npm run build, упаковка прервана.")


def pack():
    if not os.path.isdir(DIST_DIR):
        raise SystemExit("Папка dist/ не найдена.")

    version = bump_version()
    print(f"Версия обновлена до {version}")

    if os.path.exists(ZIP_PATH):
        os.remove(ZIP_PATH)
    with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, _, files in os.walk(DIST_DIR):
            for name in files:
                if name.lower().endswith(".exe") or name.lower().endswith(".key"):
                    continue
                full = os.path.join(root, name)
                rel = os.path.relpath(full, DIST_DIR)
                zf.write(full, rel)

    size_mb = os.path.getsize(ZIP_PATH) / (1024 * 1024)
    print(f"Готово: dist.zip ({size_mb:.1f} МБ). Сделайте git push.")


if __name__ == "__main__":
    build()
    pack()
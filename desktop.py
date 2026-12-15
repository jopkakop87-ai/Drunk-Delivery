import os
import re
import sys
import time
import json
import uuid
import shutil
import hashlib
import hmac
import platform
import zipfile
import asyncio
import threading
import traceback
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

try:
    import websockets
except ImportError:
    websockets = None

DEV_MODE = False


def get_app_dir():
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


APP_DIR = get_app_dir()
GAME_DATA_DIR = os.path.join(APP_DIR, "game_data")
VERSION_FILE = os.path.join(GAME_DATA_DIR, "version.json")


def get_hw_hash():
    parts = [str(uuid.getnode()), platform.node()]
    if sys.platform == "win32":
        try:
            import winreg
            with winreg.OpenKey(
                winreg.HKEY_LOCAL_MACHINE,
                r"SOFTWARE\Microsoft\Cryptography",
            ) as key:
                guid, _ = winreg.QueryValueEx(key, "MachineGuid")
                parts.append(str(guid))
        except OSError:
            pass
    return hashlib.sha256("|".join(parts).encode("utf-8")).hexdigest()


UPDATE_VERSION_URL = "https://raw.githubusercontent.com/jopkakop87-ai/Drunk-Delivery/main/version.json"


def resource_path(rel_path):
    if getattr(sys, 'frozen', False):
        return os.path.join(sys._MEIPASS, rel_path)
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), rel_path)


def _flatten_nested_dist():
    nested_index = os.path.join(GAME_DATA_DIR, "dist", "index.html")
    if not os.path.isfile(nested_index):
        return
    nested_dir = os.path.join(GAME_DATA_DIR, "dist")
    for name in os.listdir(nested_dir):
        src = os.path.join(nested_dir, name)
        dst = os.path.join(GAME_DATA_DIR, name)
        if os.path.exists(dst):
            if os.path.isdir(dst):
                shutil.rmtree(dst)
            else:
                os.remove(dst)
        shutil.move(src, dst)
    try:
        os.rmdir(nested_dir)
    except OSError:
        pass


def ensure_index_html():
    index_path = os.path.join(GAME_DATA_DIR, "index.html")
    if os.path.isfile(index_path) and os.path.getsize(index_path) > 0:
        return
    bundled = resource_path("dist")
    if not os.path.isdir(bundled):
        bundled_fallback = os.path.join(
            getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__))), 'dist')
        if os.path.isdir(bundled_fallback):
            bundled = bundled_fallback
        else:
            return
    try:
        os.makedirs(GAME_DATA_DIR, exist_ok=True)
    except OSError:
        pass
    try:
        shutil.copytree(bundled, GAME_DATA_DIR, dirs_exist_ok=True)
    except TypeError:
        for root, _, files in os.walk(bundled):
            for name in files:
                full = os.path.join(root, name)
                rel = os.path.relpath(full, bundled)
                target = os.path.join(GAME_DATA_DIR, rel)
                os.makedirs(os.path.dirname(target), exist_ok=True)
                shutil.copy2(full, target)


def ensure_game_data():
    if DEV_MODE:
        return
    bundled = resource_path("dist")
    if not os.path.isdir(GAME_DATA_DIR):
        shutil.copytree(bundled, GAME_DATA_DIR)


def read_local_version():
    try:
        with open(VERSION_FILE, "r", encoding="utf-8") as f:
            return float(json.load(f).get("version", 1))
    except (OSError, ValueError):
        return 1.0


def apply_update(url):
    if DEV_MODE:
        return
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "DrunkDeliveryUpdater"})
        with urllib.request.urlopen(req, timeout=4) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        remote_version = float(data.get("version", 0))
        if remote_version <= read_local_version():
            return

        zip_url = str(data.get("dist_url") or "").strip()
        if not zip_url:
            return

        with urllib.request.urlopen(urllib.request.Request(zip_url, headers={"User-Agent": "DrunkDeliveryUpdater"}), timeout=15) as resp:
            data_zip = resp.read()
        import io
        with zipfile.ZipFile(io.BytesIO(data_zip), "r") as zf:
            for member in zf.infolist():
                if not member.filename or member.filename.endswith("/"):
                    continue
                target = os.path.normpath(os.path.join(GAME_DATA_DIR, member.filename))
                if not target.startswith(os.path.abspath(GAME_DATA_DIR) + os.sep):
                    continue
                os.makedirs(os.path.dirname(target), exist_ok=True)
                with zf.open(member) as src, open(target, "wb") as dst:
                    shutil.copyfileobj(src, dst)

        try:
            os.makedirs(GAME_DATA_DIR, exist_ok=True)
            with open(VERSION_FILE, "w", encoding="utf-8") as f:
                json.dump({"version": int(remote_version)}, f)
        except OSError:
            pass

        _flatten_nested_dist()
    except Exception:
        try:
            with open(os.path.join(APP_DIR, "update_error.log"), "a", encoding="utf-8") as f:
                import traceback
                f.write(f"[{threading.current_thread().name}] update failed\n{traceback.format_exc()}\n")
        except OSError:
            pass


def start_update_thread():
    if DEV_MODE:
        return
    if not UPDATE_VERSION_URL:
        return
    threading.Thread(target=apply_update, args=(UPDATE_VERSION_URL,), daemon=True).start()



class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=GAME_DATA_DIR, **kwargs)

    def log_message(self, format, *args):
        pass


MP_PORT = 8080
HTTP_PORT = 18923
MAX_PLAYERS_PER_ROOM = 2
ROOM_ID_RE = re.compile(r"^[A-Z0-9]{4}$")


async def _mp_handler(ws):
    rooms = ws.mp_rooms
    socket_room = ws.mp_socket_room
    nicknames = ws.mp_nicknames

    async def send(msg):
        try:
            await ws.send(json.dumps(msg, ensure_ascii=False))
        except Exception:
            pass

    async def send_to(peer, msg):
        try:
            await peer.send(json.dumps(msg, ensure_ascii=False))
        except Exception:
            pass

    async def leave_room():
        room_id = socket_room.pop(ws, None)
        nicknames.pop(ws, None)
        if not room_id:
            return
        peers = rooms.get(room_id)
        if peers is not None:
            peers.discard(ws)
            for peer in list(peers):
                await send_to(peer, {"type": "peer_left"})
            if not peers:
                rooms.pop(room_id, None)

    async def broadcast(msg):
        room_id = socket_room.get(ws)
        if not room_id:
            return
        for peer in list(rooms.get(room_id, ())):
            if peer is not ws:
                await send_to(peer, msg)

    try:
        async for raw in ws:
            try:
                msg = json.loads(raw)
            except (ValueError, TypeError):
                continue
            if not isinstance(msg, dict):
                continue

            mtype = msg.get("type")
            if mtype == "create":
                room_id = str(msg.get("roomId") or "").strip().upper()
                if not ROOM_ID_RE.match(room_id):
                    await send({"type": "error", "message": "Неверный код комнаты"})
                    continue
                await leave_room()
                if room_id in rooms:
                    await send({"type": "error", "message": "Комната уже существует"})
                    continue
                rooms[room_id] = {ws}
                socket_room[ws] = room_id
                nick = str(msg.get("nickname") or "").strip()
                if nick:
                    nicknames[ws] = nick
                await send({"type": "created", "roomId": room_id})
            elif mtype == "join":
                room_id = str(msg.get("roomId") or "").strip().upper()
                if not ROOM_ID_RE.match(room_id):
                    await send({"type": "error", "message": "Неверный код комнаты"})
                    continue
                peers = rooms.get(room_id)
                if not peers:
                    await send({"type": "error", "message": "Комната не найдена"})
                    continue
                if len(peers) >= MAX_PLAYERS_PER_ROOM:
                    await send({"type": "error", "message": "Комната заполнена"})
                    continue
                await leave_room()
                peers.add(ws)
                socket_room[ws] = room_id
                nick = str(msg.get("nickname") or "").strip()
                if nick:
                    nicknames[ws] = nick
                await send({"type": "joined", "roomId": room_id})
                for peer in list(peers):
                    if peer is not ws:
                        await send_to(peer, {"type": "peer_joined"})
            elif mtype == "list_rooms":
                result = []
                for code, peers in rooms.items():
                    if not peers:
                        continue
                    host_name = "Host"
                    first_peer = next(iter(peers))
                    nick = nicknames.get(first_peer)
                    if isinstance(nick, str) and nick.strip():
                        host_name = nick.strip()
                    result.append({
                        "code": code,
                        "hostName": host_name,
                        "players": len(peers),
                        "maxPlayers": MAX_PLAYERS_PER_ROOM,
                    })
                await send({"type": "rooms_list", "rooms": result})
            elif mtype == "state":
                await broadcast({"type": "state", "state": msg.get("state")})
            else:
                await broadcast(msg)
    except Exception as e:
        print(f"WS handler error: {e}", flush=True)
        import traceback
        traceback.print_exc()
    finally:
        try:
            await leave_room()
        except Exception:
            pass


SERVER_ERROR_LOG = os.path.join(APP_DIR, "server_error.log")


def _log_server_error(text):
    try:
        with open(SERVER_ERROR_LOG, "a", encoding="utf-8") as f:
            import traceback
            f.write(f"[{threading.current_thread().name}] {text}\n{traceback.format_exc()}\n")
    except OSError:
        pass


async def _run_mp_server():
    rooms = {}
    socket_room = {}
    nicknames = {}

    async def handler(websocket):
        try:
            websocket.mp_rooms = rooms
            websocket.mp_socket_room = socket_room
            websocket.mp_nicknames = nicknames
            await _mp_handler(websocket)
        except Exception as e:
            print("Ошибка обработки WebSocket-клиента:", e, flush=True)
            traceback.print_exc()

    async def main():
        try:
            async with websockets.serve(handler, "0.0.0.0", MP_PORT) as server:
                host, port = server.sockets[0].getsockname()[:2]
                print(f"[MP] WebSocket-сервер запущен на {host}:{port}", flush=True)
                print("WS SERVER STARTED ON 8080", flush=True)
                await asyncio.Future()
        except OSError as e:
            if getattr(e, "errno", None) == 10048:
                print("WebSocket port 8080 already in use, connecting to existing server.", flush=True)
                return
            raise
        except Exception as e:
            print("Ошибка запуска WebSocket-сервера:", e, flush=True)
            traceback.print_exc()

    try:
        await main()
    except Exception as e:
        print("Критическая ошибка WebSocket-сервера:", e, flush=True)
        traceback.print_exc()
        _log_server_error(f"Ошибка WebSocket-сервера: {e}")


def start_mp_server_thread():
    if websockets is None:
        _log_server_error("Пакет websockets не установлен (ImportError)")
        return

    def run_async_server():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(_run_mp_server())
        finally:
            try:
                pending = asyncio.all_tasks(loop)
                for task in pending:
                    task.cancel()
                if pending:
                    loop.run_until_complete(asyncio.gather(*pending, return_exceptions=True))
            except Exception:
                pass
            finally:
                try:
                    loop.close()
                except Exception:
                    pass

    threading.Thread(target=run_async_server, name="MPWebSocketServer", daemon=True).start()


def create_http_server():
    server = ThreadingHTTPServer(("127.0.0.1", HTTP_PORT), QuietHandler)
    return server, server.server_address[1]


APP_DIR_FILE = os.path.join(APP_DIR, "settings.json")
PROGRESS_FILE = os.path.join(APP_DIR, "progress.json")

SECRET_SALT = b"DDS_v23_AntiCheat_99481_Key"
PROGRESS_FIELDS = ("coins", "stars", "unlocked", "outfits", "hats", "achievements", "endlessBest", "maxLevel", "playerId", "equippedOutfit", "selectedOutfit")
PROGRESS_FIELDS_V1 = ("coins", "stars", "unlocked", "outfits", "hats", "achievements", "endlessBest")
PROGRESS_FIELDS_V2 = PROGRESS_FIELDS + ("dailyQuest",)


def make_progress_sig_v1(data_dict):
    sub = {k: data_dict[k] for k in PROGRESS_FIELDS_V1 if k in data_dict}
    payload = json.dumps(sub, sort_keys=True, ensure_ascii=False)
    return hmac.new(SECRET_SALT, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def make_progress_sig(data_dict):
    sub = {k: data_dict[k] for k in PROGRESS_FIELDS_V2 if k in data_dict}
    payload = json.dumps(sub, sort_keys=True, ensure_ascii=False)
    return hmac.new(SECRET_SALT, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def make_progress_sig_legacy(data_dict):
    sub = {k: data_dict[k] for k in PROGRESS_FIELDS if k in data_dict}
    payload = json.dumps(sub, sort_keys=True, ensure_ascii=False)
    return hmac.new(SECRET_SALT, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def _write_settings_file(data):
    with open(APP_DIR_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def _verify_settings_sig(data):
    if not isinstance(data, dict) or not data:
        return True
    if ("coins" not in data) and ("stars" not in data):
        return True
    expected = make_progress_sig(data)
    sig = data.get("sig")
    if isinstance(sig, str):
        if hmac.compare_digest(sig, expected):
            return True
        legacy_expected = make_progress_sig_legacy(data)
        if hmac.compare_digest(sig, legacy_expected):
            data["sig"] = expected
            try:
                _write_settings_file(data)
            except OSError:
                pass
            return True
        old_expected = make_progress_sig_v1(data)
        if hmac.compare_digest(sig, old_expected):
            data["sig"] = expected
            try:
                _write_settings_file(data)
            except OSError:
                pass
            return True
    data["coins"] = 0
    data["stars"] = []
    data["unlocked"] = 1
    data["outfits"] = []
    data["hats"] = []
    data["maxLevel"] = 1
    data.pop("sig", None)
    data["sig"] = make_progress_sig(data)
    try:
        _write_settings_file(data)
    except OSError:
        pass
    return False


def _read_json_file(path):
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, dict):
                return data
    except (OSError, ValueError):
        pass
    return {}


def load_progress():
    settings_data = _read_json_file(APP_DIR_FILE)
    tampered = not _verify_settings_sig(settings_data)
    progress_data = _read_json_file(PROGRESS_FILE)
    merged = dict(settings_data)
    if not tampered:
        merged.update(progress_data)
    if tampered:
        merged["tampered"] = True
    return merged


def save_progress_file(data):
    ok = False
    try:
        current = load_progress()
        current.update(data)
        with open(PROGRESS_FILE, "w", encoding="utf-8") as f:
            json.dump(current, f, ensure_ascii=False, indent=2)
        ok = True
    except (OSError, ValueError):
        pass
    if isinstance(data, dict):
        for key in ("coins", "stars"):
            if key not in data:
                continue
            settings_data = _read_json_file(APP_DIR_FILE)
            settings_val = settings_data.get(key)
            new_val = data[key]
            try:
                merged_val = max(int(settings_val), int(new_val))
            except (TypeError, ValueError):
                merged_val = new_val if isinstance(new_val, (int, float)) else settings_val
            settings_data[key] = merged_val
            settings_data["sig"] = make_progress_sig(settings_data)
            try:
                _write_settings_file(settings_data)
            except OSError:
                pass
    return ok


class Api:
    def load_settings(self):
        data = _read_json_file(APP_DIR_FILE)
        tampered = not _verify_settings_sig(data)
        progress_data = _read_json_file(PROGRESS_FILE)
        if not tampered:
            for key in ("coins", "stars"):
                if key in progress_data:
                    data[key] = progress_data[key]
        if tampered:
            data["tampered"] = True
        return data

    def load_progress(self):
        return load_progress()

    def save_progress(self, data):
        return save_progress_file(data)

    def save_settings(self, data):
        try:
            if not isinstance(data, dict):
                return False
            merged = dict(data)
            merged["sig"] = make_progress_sig(merged)
            _write_settings_file(merged)
            return True
        except OSError:
            return False

    ADMIN_PASSWORD_SHA256 = "d6ddc771cbb995470f90a555630340aeafb104f468a8617b4d9951e449af431e"

    def verify_admin(self, password):
        try:
            if not isinstance(password, str) or not password:
                return False
            candidate = hashlib.sha256(password.encode("utf-8")).hexdigest()
            return hmac.compare_digest(candidate, self.ADMIN_PASSWORD_SHA256)
        except Exception:
            return False

    def _write_settings(self, data):
        return self.save_settings(data)


def main():
    print("DEV_HW_HASH:", get_hw_hash(), flush=True)
    ensure_game_data()
    start_update_thread()
    start_mp_server_thread()

    if not DEV_MODE:
        wait_until = time.monotonic() + 20
        index_path = os.path.join(GAME_DATA_DIR, "index.html")
        while time.monotonic() < wait_until:
            if os.path.isfile(index_path) and os.path.getsize(index_path) > 0:
                break
            threading.Event().wait(0.5)
        _flatten_nested_dist()
    ensure_index_html()

    server, port = create_http_server()
    threading.Thread(target=server.serve_forever, daemon=True).start()

    index_abs = os.path.abspath(os.path.join(GAME_DATA_DIR, "index.html"))
    if not os.path.isfile(index_abs):
        print(f"CRITICAL: {index_abs} не найден даже после копирования dist", flush=True)
    url = "file:///" + index_abs.replace("\\", "/")

    import webview
    icon_path = resource_path("icon.ico")
    api = Api()
    if os.path.exists(icon_path):
        try:
            webview.create_window(
                "Drunk Delivery Simulator", url, width=1280, height=720, maximized=True,
                icon=icon_path, js_api=api
            )
        except TypeError:
            webview.create_window(
                "Drunk Delivery Simulator", url, width=1280, height=720, maximized=True,
                js_api=api
            )
    else:
        webview.create_window(
            "Drunk Delivery Simulator", url, width=1280, height=720, maximized=True,
            js_api=api
        )
    webview.start(http_port=18923)


if __name__ == "__main__":
    main()
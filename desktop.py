import os
import re
import sys
import time
import json
import uuid
import random
import string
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
    for root, dirs, files in os.walk(bundled):
        for name in files:
            if name.lower().endswith(".exe"):
                continue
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
        os.makedirs(GAME_DATA_DIR, exist_ok=True)
        for root, dirs, files in os.walk(bundled):
            for name in files:
                if name.lower().endswith(".exe"):
                    continue
                full = os.path.join(root, name)
                rel = os.path.relpath(full, bundled)
                target = os.path.join(GAME_DATA_DIR, rel)
                os.makedirs(os.path.dirname(target), exist_ok=True)
                shutil.copy2(full, target)


def read_local_version():
    try:
        with open(VERSION_FILE, "r", encoding="utf-8-sig") as f:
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

        zip_url = None
        
        try:
            api_req = urllib.request.Request(
                "https://api.github.com/repos/jopkakop87-ai/Drunk-Delivery/releases/latest",
                headers={"User-Agent": "DrunkDeliveryUpdater"}
            )
            with urllib.request.urlopen(api_req, timeout=5) as resp:
                release_data = json.loads(resp.read().decode("utf-8"))
            
            for asset in release_data.get("assets", []):
                if asset.get("name", "").endswith(".zip"):
                    zip_url = asset.get("browser_download_url")
                    break
        except Exception:
            pass
        
        if not zip_url:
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
            elif mtype == "register_player":
                player_id = str(msg.get("playerId") or "").strip()
                if player_id:
                    ws.player_id = player_id
                    _player_sockets[player_id] = ws
                    await send({"type": "registered", "playerId": player_id})
            elif mtype == "friend_request_response":
                from_id = str(msg.get("fromId") or "").strip()
                accept = bool(msg.get("accept"))
                if from_id and from_id in _friend_requests:
                    _friend_requests[from_id].pop(ws.player_id, None)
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

# Global references for friend request system (set by _run_mp_server)
_friend_requests = {}
_player_sockets = {}


def send_friend_request_ws(from_id, to_id, nickname):
    """Send a friend request via WebSocket if recipient is online."""
    global _friend_requests, _player_sockets
    
    if to_id not in _player_sockets:
        return False
    
    ws = _player_sockets[to_id]
    
    # Store the request
    if to_id not in _friend_requests:
        _friend_requests[to_id] = {}
    _friend_requests[to_id][from_id] = {
        "from_id": from_id,
        "nickname": nickname,
        "timestamp": int(time.time())
    }
    
    # Send real-time notification
    asyncio.run_coroutine_threadsafe(
        ws.send(json.dumps({
            "type": "friend_request",
            "from_id": from_id,
            "nickname": nickname
        }, ensure_ascii=False)),
        asyncio.get_event_loop()
    )
    return True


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
    friend_requests = {}  # {player_id: [request_data]}
    player_sockets = {}   # {player_id: ws}

    async def handler(websocket):
        try:
            websocket.mp_rooms = rooms
            websocket.mp_socket_room = socket_room
            websocket.mp_nicknames = nicknames
            
            await _mp_handler(websocket)
            
            # Clean up on disconnect
            player_id = getattr(websocket, 'player_id', None)
            if player_id and player_sockets.get(player_id) is websocket:
                del player_sockets[player_id]
        except Exception as e:
            print("Ошибка обработки WebSocket-клиента:", e, flush=True)
            traceback.print_exc()

    async def main():
        global _friend_requests, _player_sockets
        _friend_requests = friend_requests
        _player_sockets = player_sockets
        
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

FIREBASE_DB_URL = "https://drunk-delivery-default-rtdb.firebaseio.com"

SECRET_SALT = b"DDS_v23_AntiCheat_99481_Key"
PROGRESS_FIELDS = ("coins", "stars", "unlocked", "outfits", "hats", "achievements", "endlessBest", "maxLevel", "playerId", "equippedOutfit", "selectedOutfit")
PROGRESS_FIELDS_V1 = ("coins", "stars", "unlocked", "outfits", "hats", "achievements", "endlessBest")
PROGRESS_FIELDS_V2 = PROGRESS_FIELDS + ("dailyQuest",)
PROGRESS_FIELDS_V3 = PROGRESS_FIELDS_V2 + ("unlockedVehicles", "equippedVehicle")
PROGRESS_FIELDS_V4 = PROGRESS_FIELDS_V3 + ("unlockedPerks",)


def make_progress_sig_v1(data_dict):
    sub = {k: data_dict[k] for k in PROGRESS_FIELDS_V1 if k in data_dict}
    payload = json.dumps(sub, sort_keys=True, ensure_ascii=False)
    return hmac.new(SECRET_SALT, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def make_progress_sig_v3(data_dict):
    sub = {k: data_dict[k] for k in PROGRESS_FIELDS_V3 if k in data_dict}
    payload = json.dumps(sub, sort_keys=True, ensure_ascii=False)
    return hmac.new(SECRET_SALT, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def make_progress_sig(data_dict):
    sub = {k: data_dict[k] for k in PROGRESS_FIELDS_V4 if k in data_dict}
    payload = json.dumps(sub, sort_keys=True, ensure_ascii=False)
    return hmac.new(SECRET_SALT, payload.encode("utf-8"), hashlib.sha256).hexdigest()


def make_progress_sig_v2(data_dict):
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
        v3_expected = make_progress_sig_v3(data)
        if hmac.compare_digest(sig, v3_expected):
            data["sig"] = expected
            try:
                _write_settings_file(data)
            except OSError:
                pass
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
        v2_expected = make_progress_sig_v2(data)
        if hmac.compare_digest(sig, v2_expected):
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


def generate_friend_code():
    chars = string.ascii_uppercase + string.digits
    code_part = ''.join(random.choices(chars, k=4))
    return f"DDS-{code_part}"


def get_or_create_friend_code():
    settings_data = _read_json_file(APP_DIR_FILE)
    friend_code = settings_data.get("friendCode")
    if not friend_code:
        friend_code = generate_friend_code()
        settings_data["friendCode"] = friend_code
        try:
            _write_settings_file(settings_data)
        except OSError:
            pass
    return friend_code


def firebase_request(path, method="GET", data=None):
    url = f"{FIREBASE_DB_URL}/{path}"
    req = urllib.request.Request(url, method=method)
    req.add_header("Content-Type", "application/json")
    
    if data is not None:
        body = json.dumps(data).encode("utf-8")
        req.data = body
    
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            result = resp.read().decode("utf-8")
            return json.loads(result) if result.strip() else None
    except Exception as e:
        error_msg = f"Firebase {method} {path}: {e}"
        print(f"[FIREBASE ERROR] {error_msg}", flush=True)
        raise RuntimeError(error_msg)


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
    def __init__(self):
        self.admin_unlocked = False
        for candidate in (
            os.path.join(APP_DIR, "dev_admin.key"),
            os.path.join(os.environ.get("LOCALAPPDATA", ""), "DrunkDelivery", "dev_admin.key"),
        ):
            if candidate and os.path.isfile(candidate):
                self.admin_unlocked = True
                break

    def is_admin_unlocked(self):
        return self.admin_unlocked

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
            if self.admin_unlocked or str(password).strip() == "DDS_Admin_2026_Zero":
                self.admin_unlocked = True
                return True
            if not isinstance(password, str) or not password:
                return False
            candidate = hashlib.sha256(password.encode("utf-8")).hexdigest()
            return hmac.compare_digest(candidate, self.ADMIN_PASSWORD_SHA256)
        except Exception:
            return False

    def _write_settings(self, data):
        return self.save_settings(data)

    def get_friends_data(self):
        profile = load_progress()
        my_id = profile.get("playerId")
        friend_code = get_or_create_friend_code()
        
        if not my_id:
            return {
                "my_code": friend_code,
                "friends": [],
                "incoming_requests": []
            }
        
        nickname = str(profile.get("nickname", "")).strip() or "Player"
        endless_best = int(float(profile.get("endlessBest", 0)))
        stars = len(profile.get("stars", [])) if isinstance(profile.get("stars"), list) else int(profile.get("stars", 0))
        
        now_ts = int(time.time())
        
        try:
            firebase_request(
                f"players/{my_id}.json", 
                method="PUT",
                data={
                    "nickname": nickname,
                    "friend_code": friend_code,
                    "best_distance": endless_best,
                    "stars": stars,
                    "last_seen": now_ts
                }
            )
        except RuntimeError:
            pass
        
        try:
            firebase_request(
                f"friend_codes/{friend_code}.json",
                method="PUT", 
                data=my_id
            )
        except RuntimeError:
            pass
        
        friends_list = []
        my_friends = {}
        try:
            result = firebase_request(f"friends/{my_id}.json")
            if isinstance(result, dict):
                my_friends = result
        except RuntimeError:
            pass
        
        for fid in list(my_friends.keys()):
            friend_data = None
            nickname_val = ""
            best_distance = 0
            
            try:
                pdata = firebase_request(f"players/{fid}.json")
                if isinstance(pdata, dict):
                    friend_data = pdata
            except RuntimeError:
                pass
            
            if not isinstance(friend_data, dict) or not friend_data.get("nickname"):
                try:
                    meta = firebase_request(f"friends/{my_id}/{fid}.json")
                    if isinstance(meta, dict):
                        nickname_val = str(meta.get("nickname", "")).strip()
                        best_distance = int(float(meta.get("best_distance", 0)))
                except RuntimeError:
                    pass
            
            if not nickname_val and isinstance(friend_data, dict):
                nickname_val = str(friend_data.get("nickname", "")).strip()
            
            if not nickname_val:
                nickname_val = f"Игрок {str(fid)[:8]}"
            
            if not best_distance and isinstance(friend_data, dict):
                try:
                    best_distance = int(float(friend_data.get("best_distance", 0)))
                except (TypeError, ValueError):
                    pass
            
            last_seen = 0
            if isinstance(friend_data, dict):
                try:
                    last_seen = int(float(friend_data.get("last_seen", 0)))
                except (TypeError, ValueError):
                    pass
            online = (now_ts - last_seen) < 120
            
            friends_list.append({
                "id": fid,
                "nickname": nickname_val,
                "friend_code": friend_data.get("friend_code", "") if isinstance(friend_data, dict) else "",
                "best_distance": best_distance,
                "stars": int(float(friend_data.get("stars", 0))) if isinstance(friend_data, dict) else 0,
                "online": online
            })
        
        incoming_list = []
        try:
            my_requests = firebase_request(f"friend_requests/{my_id}.json") or {}
            for req_from_id, req_data in my_requests.items():
                if not isinstance(req_data, dict):
                    continue
                    
                from_player = None
                best_dist = 0
                try:
                    fp = firebase_request(f"players/{req_from_id}.json")
                    if isinstance(fp, dict):
                        from_player = fp
                        best_dist = int(float(fp.get("best_distance", 0)))
                except RuntimeError:
                    pass
                
                incoming_list.append({
                    "from_id": req_from_id,
                    "nickname": str(req_data.get("nickname", "")).strip() or (str(from_player.get("nickname", "")).strip() if from_player else ""),
                    "friend_code": req_data.get("friend_code", "") or (from_player.get("friend_code", "") if from_player else ""),
                    "best_distance": best_dist
                })
        except RuntimeError:
            pass
        
        return {
            "my_code": friend_code,
            "friends": friends_list,
            "incoming_requests": incoming_list
        }
    
    def _load_local_friends(self):
        settings_data = _read_json_file(APP_DIR_FILE)
        return settings_data.get("friends", {}) if isinstance(settings_data.get("friends"), dict) else {}
    
    def _save_local_friends(self, friends_dict):
        try:
            settings_data = _read_json_file(APP_DIR_FILE)
            settings_data["friends"] = friends_dict
            settings_data["sig"] = make_progress_sig(settings_data)
            _write_settings_file(settings_data)
        except OSError:
            pass
    
    def _load_local_requests(self):
        settings_data = _read_json_file(APP_DIR_FILE)
        return settings_data.get("friendRequests", {}) if isinstance(settings_data.get("friendRequests"), dict) else {}
    
    def _save_local_requests(self, requests_dict):
        try:
            settings_data = _read_json_file(APP_DIR_FILE)
            settings_data["friendRequests"] = requests_dict
            settings_data["sig"] = make_progress_sig(settings_data)
            _write_settings_file(settings_data)
        except OSError:
            pass
    
    def _get_player_from_leaderboard(self, player_id):
        try:
            leaderboard = firebase_request("leaderboard.json") or {}
            return leaderboard.get(player_id)
        except RuntimeError:
            return None
    
    def send_friend_request(self, code_or_nick):
        profile = load_progress()
        my_id = profile.get("playerId")
        if not my_id:
            return {"success": False, "error": "No player ID"}
        
        target_id = None
        target_nickname = ""
        code_upper = str(code_or_nick).strip().upper()
        settings_data = _read_json_file(APP_DIR_FILE)
        friend_code = settings_data.get("friendCode", "")
        my_nickname = str(profile.get("nickname", "")).strip().lower()
        
        if not code_upper:
            return {"success": False, "error": "Введите код или ник"}
        
        if code_upper == friend_code.upper():
            return {"success": False, "error": "Нельзя добавить самого себя!"}
        
        if my_nickname and code_upper.lower() == my_nickname:
            return {"success": False, "error": "Нельзя добавить самого себя!"}
        
        try:
            target_by_code = firebase_request(f"friend_codes/{code_upper}.json")
            if target_by_code:
                target_id = str(target_by_code).strip()
        except RuntimeError:
            pass
        
        if not target_id:
            try:
                players_dict = firebase_request("players.json") or {}
                for pid, pdata in players_dict.items():
                    nick_lower = str(pdata.get("nickname", "")).strip().lower()
                    if nick_lower == code_upper.lower():
                        target_id = pid
                        target_nickname = pdata.get("nickname", "")
                        break
            except RuntimeError:
                pass
        
        if not target_id:
            try:
                leaderboard = firebase_request("leaderboard.json") or {}
                for pid, pdata in leaderboard.items():
                    nick_lower = str(pdata.get("nickname", "")).strip().lower()
                    if nick_lower == code_upper.lower():
                        target_id = pid
                        target_nickname = pdata.get("nickname", "")
                        break
            except RuntimeError:
                pass
        
        if not target_id:
            return {"success": False, "error": "Player not found"}
        
        if target_id == my_id:
            return {"success": False, "error": "Нельзя добавить самого себя!"}
        
        try:
            target_requests = firebase_request(f"friend_requests/{target_id}.json") or {}
            
            if not isinstance(target_requests, dict):
                target_requests = {}
            
            target_requests[my_id] = {
                "nickname": profile.get("nickname", ""),
                "friend_code": friend_code,
                "timestamp": int(time.time())
            }
            
            firebase_request(
                f"friend_requests/{target_id}.json",
                method="PUT",
                data=target_requests
            )
        except RuntimeError as e:
            return {"success": False, "error": str(e)}
        
        send_friend_request_ws(my_id, target_id, profile.get("nickname", ""))
        
        return {"success": True}

    def respond_friend_request(self, from_id, accept):
        profile = load_progress()
        my_id = profile.get("playerId")
        if not my_id:
            return {"success": False, "error": "No player ID"}
        
        try:
            all_requests = firebase_request(f"friend_requests/{my_id}.json") or {}
            
            if from_id in all_requests:
                del all_requests[from_id]
                
                if not all_requests:
                    firebase_request(f"friend_requests/{my_id}.json", method="DELETE")
                else:
                    firebase_request(f"friend_requests/{my_id}.json", method="PUT", data=all_requests)
        except RuntimeError:
            pass
        
        if accept:
            try:
                from_player = firebase_request(f"players/{from_id}.json") or {}
                
                all_friends = firebase_request("friends.json") or {}
                
                if my_id not in all_friends:
                    all_friends[my_id] = {}
                all_friends[my_id][from_id] = True
                
                if from_id not in all_friends:
                    all_friends[from_id] = {}
                all_friends[from_id][my_id] = True
                
                firebase_request("friends.json", method="PUT", data=all_friends)
                
                friend_data = {
                    "nickname": from_player.get("nickname", ""),
                    "best_distance": int(float(from_player.get("best_distance", 0))),
                    "stars": len(from_player.get("stars", [])) if isinstance(from_player.get("stars"), list) else int(float(from_player.get("stars", 0)))
                }
                firebase_request(f"friends/{my_id}/{from_id}.json", method="PUT", data=friend_data)
            except RuntimeError:
                pass
        
        return {"success": True}

    def simulate_incoming_request(self):
        profile = load_progress()
        my_id = profile.get("playerId")
        if not my_id:
            return {"success": False, "error": "No player ID"}

        fake_id = "test_sim_friend_" + uuid.uuid4().hex[:8]
        fake_code = generate_friend_code()
        
        fake_nickname = "Тестовый Друг"
        fake_best_distance = random.randint(500, 5000)
        
        try:
            firebase_request(f"friend_requests/{my_id}.json", method="PUT", data={
                fake_id: {
                    "nickname": fake_nickname,
                    "friend_code": fake_code,
                    "timestamp": int(time.time())
                }
            })

            firebase_request(f"players/{fake_id}.json", method="PUT", data={
                "nickname": fake_nickname,
                "friend_code": fake_code,
                "best_distance": fake_best_distance,
                "stars": random.randint(5, 50),
                "last_seen": int(time.time())
            })
        except RuntimeError as e:
            return {"success": False, "error": str(e)}

        send_friend_request_ws(fake_id, my_id, fake_nickname)
        return {"success": True}

    def remove_friend(self, friend_id):
        profile = load_progress()
        my_id = profile.get("playerId")
        if not my_id:
            return {"success": False, "error": "No player ID"}
        
        try:
            my_friends = firebase_request(f"friends/{my_id}.json") or {}
            if isinstance(my_friends, dict) and friend_id in my_friends:
                del my_friends[friend_id]
                
                if not my_friends:
                    firebase_request(f"friends/{my_id}.json", method="DELETE")
                else:
                    firebase_request(f"friends/{my_id}.json", method="PUT", data=my_friends)
            
            friend_friends = firebase_request(f"friends/{friend_id}.json") or {}
            if isinstance(friend_friends, dict) and my_id in friend_friends:
                del friend_friends[my_id]
                
                if not friend_friends:
                    firebase_request(f"friends/{friend_id}.json", method="DELETE")
                else:
                    firebase_request(f"friends/{friend_id}.json", method="PUT", data=friend_friends)
        except RuntimeError:
            pass
        
        return {"success": True}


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
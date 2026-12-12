import { WebSocketServer } from 'ws';

const PORT = Number(process.env.MP_PORT) || 8090;
const MAX_PLAYERS_PER_ROOM = 2;

const wss = new WebSocketServer({ port: PORT });

wss.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[mp] порт ${PORT} занят. Укажите другой через переменную MP_PORT.`);
    process.exit(1);
  }
});

// roomId -> Set<WebSocket>
const rooms = new Map();
// WebSocket -> roomId
const socketRoom = new Map();
// WebSocket -> nickname
const socketNick = new Map();

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function peersIn(roomId, exceptWs) {
  const room = rooms.get(roomId);
  if (!room) return [];
  const list = [];
  for (const ws of room) {
    if (ws !== exceptWs) list.push(ws);
  }
  return list;
}

function broadcast(roomId, msg, exceptWs) {
  for (const peer of peersIn(roomId, exceptWs)) {
    send(peer, msg);
  }
}

function leaveRoom(ws) {
  const roomId = socketRoom.get(ws);
  if (!roomId) return;
  socketRoom.delete(ws);
  socketNick.delete(ws);
  const room = rooms.get(roomId);
  if (room) {
    room.delete(ws);
    broadcast(roomId, { type: 'peer_left' });
    if (room.size === 0) rooms.delete(roomId);
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'create': {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4}$/.test(roomId)) {
          send(ws, { type: 'error', message: 'Неверный код комнаты' });
          return;
        }
        leaveRoom(ws);
        if (rooms.has(roomId)) {
          send(ws, { type: 'error', message: 'Комната уже существует' });
          return;
        }
        rooms.set(roomId, new Set([ws]));
        socketRoom.set(ws, roomId);
        const nick = String(msg.nickname || '').trim();
        if (nick) socketNick.set(ws, nick);
        send(ws, { type: 'created', roomId });
        console.log(`[mp] room ${roomId} created`);
        break;
      }

      case 'join': {
        const roomId = String(msg.roomId || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4}$/.test(roomId)) {
          send(ws, { type: 'error', message: 'Неверный код комнаты' });
          return;
        }
        const room = rooms.get(roomId);
        if (!room) {
          send(ws, { type: 'error', message: 'Комната не найдена' });
          return;
        }
        if (room.size >= MAX_PLAYERS_PER_ROOM) {
          send(ws, { type: 'error', message: 'Комната заполнена' });
          return;
        }
        leaveRoom(ws);
        room.add(ws);
        socketRoom.set(ws, roomId);
        const nick = String(msg.nickname || '').trim();
        if (nick) socketNick.set(ws, nick);
        // Confirm entry to both players immediately.
        send(ws, { type: 'joined', roomId });
        broadcast(roomId, { type: 'peer_joined' }, ws);
        console.log(`[mp] ${roomId}: peer joined (${room.size}/${MAX_PLAYERS_PER_ROOM})`);
        break;
      }

      case 'list_rooms': {
        const list = [];
        for (const [roomId, room] of rooms) {
          if (room.size === 0) continue;
          let hostName = '';
          for (const peer of room) {
            if (socketNick.has(peer)) {
              hostName = socketNick.get(peer);
              break;
            }
          }
          list.push({ code: roomId, hostName, players: room.size, maxPlayers: MAX_PLAYERS_PER_ROOM });
        }
        send(ws, { type: 'rooms_list', rooms: list });
        break;
      }

      case 'state': {
        const roomId = socketRoom.get(ws);
        if (!roomId) return;
        broadcast(roomId, { type: 'state', state: msg.state ?? null }, ws);
        break;
      }

      default: {
        const roomId = socketRoom.get(ws);
        if (!roomId) return;
        broadcast(roomId, msg, ws);
        break;
      }
    }
  });

  ws.on('close', () => leaveRoom(ws));
  ws.on('error', () => {});
});

console.log(`[mp] WebSocket server listening on ws://localhost:${PORT}`);
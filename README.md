# Skribbl Arena — Multiplayer Drawing & Guessing Game

An end-to-end **skribbl.io clone** built with **React + TypeScript + Vite**, **HTML5 Canvas**, **Node.js + Express**, and **Socket.IO**, architected using clean Object-Oriented Programming (OOP) on the backend.

> **Live Deployment URL:** _Add your live Render/Railway URL here after deploying (e.g., `https://skribbl-arena.onrender.com`)_

---

## Features Implemented

### Core & Must-Have
- **Multiplayer Rooms:** Create public or private (invite-only) rooms with custom settings; join via **6-character room code**, **shareable invite link (`?room=CODE`)**, or the **Public Rooms browser**.
- **Lobby System:** Live player list with customizable avatars (color + emoji), ready-up toggle, host crown indicator, live chat, and host-only start button.
- **Turn-Based Drawing & Guessing:** Automatic turn rotation so every player gets a turn to draw each round.
- **Real-Time Canvas Sync:** Smooth HTML5 Canvas drawing synchronized across all connected clients over Socket.IO, using **normalized coordinates (`0..1`)** so drawings look identical on any screen size. Late joiners receive the full stroke history automatically.
- **Drawing Tools:** Brush with 15-color palette + custom color picker, 4 brush sizes, Eraser, **Undo last stroke** (server-synced), and **Clear Canvas** (drawer only).
- **Word System:** 170+ categorized words (`Animals`, `Objects`, `Actions`, `Food`, `Nature`, `Places`, `Sports`, or `Mixed`) plus **optional custom words** per room.
- **Room Settings (Host-Configurable):**
  - Max players: `2–20`
  - Rounds: `2–10`
  - Draw time: `15–240s`
  - Word choices per turn: `1–5`
  - Hints: `0–5` (or disabled)
  - Word modes: `Normal`, `Hidden`, `Combination`
  - Visibility: `Public` or `Private`
- **Smart Guessing & Chat:**
  - Case-insensitive, whitespace-trimmed word matching
  - **Close-guess detection** using Levenshtein edit distance (private *"is very close!"* hint sent only to the guesser)
  - Spoilers prevented (drawer cannot type the secret word; players who already guessed chat privately with each other)
  - Instant `"PlayerX guessed the word!"` notifications with points awarded
- **Scoring & End Screen:** Time-decay + guess-order bonus scoring for guessers, bonus points for the drawer, live sidebar leaderboard, round-end reveal overlay, and a final podium screen with **Play Again**.
- **Moderation:** Host kick & ban, plus community votekick during games.

---

## Architecture Overview

The backend is structured using **OOP classes** to cleanly separate transport, room management, game state, and word logic:

```mermaid
flowchart LR
  subgraph Client["React + Vite Client"]
    UI["Lobby / Game / Podium UI"]
    Canvas["HTML5 Canvas (0..1 coords)"]
    SocketClient["Socket.IO Client"]
  end

  subgraph Server["Node.js + Express + Socket.IO Server"]
    MH["MessageHandler"]
    RM["RoomManager"]
    Room["Room"]
    Game["Game"]
    Player["Player"]
    WS["WordService"]
  end

  UI --> SocketClient
  Canvas <--> SocketClient
  SocketClient <-->|"WebSockets"| MH
  MH --> RM
  RM --> Room
  Room --> Game
  Room --> Player
  Game --> WS
```

| Class / Module | Responsibility |
| :--- | :--- |
| `MessageHandler` | Registers Socket.IO event listeners and routes events to `RoomManager` / `Room`. |
| `RoomManager` | Generates unique room codes, tracks active rooms and socket-to-room mappings, lists public rooms. |
| `Room` | Owns participants (`Map<id, Player>`), host-configurable `RoomSettings`, moderation (`kick`/`ban`/`votekick`), chat/guess routing, and scoped state broadcasts. |
| `Game` | Manages game phases (`lobby → selecting_word → drawing → round_end → game_over`), turn order, countdown timer, progressive hint schedule, scoring math, and stroke history. |
| `Player` | Encapsulates player identity, avatar, host/ready/guessed flags, and score deltas. |
| `WordService` | Categorized word selection (avoiding repeats), normalization, Levenshtein close-guess check, and masked hint generation. |

---

## Project Structure

```text
├── package.json              # Root build/start/typecheck scripts
├── render.yaml               # One-click Render Blueprint deployment
├── server/
│   ├── src/
│   │   ├── index.ts          # Express + HTTP + Socket.IO entry (serves client/dist in prod)
│   │   ├── types.ts          # Shared interfaces & settings validation
│   │   ├── data/words.ts     # Categorized word bank
│   │   ├── services/WordService.ts
│   │   ├── models/Player.ts
│   │   ├── models/Game.ts
│   │   ├── models/Room.ts
│   │   ├── managers/RoomManager.ts
│   │   └── handlers/MessageHandler.ts
└── client/
    ├── src/
    │   ├── App.tsx           # Top-level state machine & Socket event wiring
    │   ├── index.css         # Responsive UI styling
    │   ├── services/socket.ts
    │   └── components/       # HomeScreen, LobbyScreen, DrawingCanvas, ChatPanel, etc.
```

---

## WebSocket Events

### Room & Lobby
| Event | Direction | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| `create_room` | Client → Server | `{ hostName, avatar, settings }` | Create a room and enter as host |
| `join_room` | Client → Server | `{ roomId, playerName, avatar }` | Join an existing room by code or link |
| `get_public_rooms` | Client → Server | `callback(rooms)` | Fetch open public rooms |
| `player_joined` | Server → Clients | `{ player, players }` | Broadcast new player |
| `player_left` | Server → Clients | `{ playerId, players }` | Broadcast player departure |
| `update_settings` | Client → Server | `Partial<RoomSettings>` | Host updates lobby settings |
| `player_ready` | Client → Server | `{}` | Toggle ready status in lobby |
| `start_game` | Client → Server | `{}` | Host starts the game (2+ players) |
| `kick_player` / `votekick` | Client → Server | `{ targetId, ban? }` | Moderation actions |

### Game State
| Event | Direction | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| `game_state` | Server → Clients | `GameStateSnapshot` | Scoped state sync (secret word hidden from guessers) |
| `round_start` | Server → Clients | `{ drawerId, wordOptions?, selectTime }` | New turn; `wordOptions` sent **only** to drawer |
| `word_chosen` | Client → Server | `{ word }` | Drawer selects a word; server starts draw timer |
| `timer_tick` | Server → Clients | `{ timeLeft, phase }` | Countdown sync |
| `hint_update` | Server → Clients | `{ hint }` | Progressive letter reveal for guessers |
| `round_end` | Server → Clients | `{ word, reason, scores, nextDrawerName }` | Round summary & word reveal |
| `game_over` | Server → Clients | `{ winner, leaderboard }` | Final standings & podium |

### Drawing
| Event | Direction | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| `draw_start` | Client → Server | `{ x, y, color, size, tool }` | Drawer begins a stroke |
| `draw_move` | Client → Server | `{ x, y }` | Drawer extends active stroke |
| `draw_end` | Client → Server | `{}` | Drawer ends stroke |
| `draw_data` | Server → Clients | `{ type, ...stroke }` | Broadcast stroke update to all clients (including drawer) |
| `draw_undo` | Bidirectional | `{ strokes }` | Undo last stroke & re-sync canvas |
| `canvas_clear` | Bidirectional | `{}` | Clear canvas for everyone |

### Chat & Guessing
| Event | Direction | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| `guess` | Client → Server | `{ text }` | Submit guess during drawing phase |
| `guess_result` | Server → Clients | `{ correct, playerId, playerName, points }` | Result of guess |
| `chat` | Client → Server | `{ text }` | Send chat message |
| `chat_message` | Server → Clients | `{ id, playerId, playerName, text, type }` | Broadcast chat or system/hint notification |

---

## Local Setup

1. **Install dependencies** for both `server` and `client`:
   ```bash
   npm run install:all
   ```
2. **Run in development mode** (two terminals):
   ```bash
   # Terminal 1 — Backend (http://localhost:3001)
   npm run dev:server

   # Terminal 2 — Frontend (http://localhost:5173, proxies /socket.io & /api)
   npm run dev:client
   ```
3. **Open two browser tabs** at `http://localhost:5173`, create a room in one tab, and join using the room code or invite link in the other tab!

4. **Production build locally:**
   ```bash
   npm run build
   npm start
   ```
   Open `http://localhost:3001` — the Express server serves the built React app and WebSockets on the same port.

---

## Deployment

### Option A: Render (Recommended — single full-stack service)
1. Push this repo to GitHub.
2. In [Render](https://render.com), click **New → Blueprint** and select this repository (it reads `render.yaml` automatically).
   - Or create a **Web Service** manually:
     - **Build Command:** `npm install --prefix server && npm install --prefix client && npm run build`
     - **Start Command:** `npm run start`
     - **Health Check Path:** `/api/health`
3. Copy the live URL (e.g. `https://skribbl-arena.onrender.com`) and paste it at the top of this README.

### Option B: Railway
- Deploy directly from GitHub. Railway auto-detects Node.js and runs `npm run build` / `npm run start` with native WebSocket support.

### Option C: Vercel / Netlify (Frontend) + Render / Railway (Backend)
- Vercel serverless functions do **not** support persistent WebSocket connections. Deploy `server/` to Render/Railway, then deploy `client/` to Vercel/Netlify with the environment variable `VITE_SERVER_URL=https://your-backend.onrender.com`.

---

## Code Walkthrough Talking Points

- **How drawing syncs accurately across viewports:** Pointer events are normalized to `(0..1, 0..1)` relative to the canvas bounding rect, sent to the server, stored in `Game.strokes`, and broadcast via `draw_data`. Clients scale back to the internal canvas resolution (`960×600`).
- **How undo stays consistent:** Every completed stroke is stored as a vector object (`id`, `color`, `size`, `tool`, `points[]`). On `draw_undo`, the server pops the last stroke and emits the updated list so every client clears and replays deterministically.
- **Preventing cheating / spoilers:** The server never sends `currentWord` or `wordOptions` to guessers during active turns. `Room.buildSnapshotFor(playerId)` builds a tailored snapshot per socket.
- **Word matching:** `WordService.checkGuess` trims whitespace, collapses multiple spaces, lowercases both strings, and uses Levenshtein distance (`<=1` for short words, `<=2` for longer words) to give private *"very close!"* feedback.
- **Scoring formula:** `150 + 300 * (timeLeft / drawTime) + orderBonus` (where 1st guesser gets `+100`, 2nd gets `+50`), and the drawer earns `+60` per correct guess.

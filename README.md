# Skribbl Arena

A multiplayer drawing and guessing game (skribbl.io clone) built with React, TypeScript, Vite, HTML5 Canvas, Express, and Socket.IO.

- **Live Demo:** https://skribbl-arena-q3h9.onrender.com
- **Repository:** https://github.com/chittapramodh05/Skribbl-Arena

> Note: Hosted on Render's free tier, so the first request after inactivity can take ~30–50 seconds to wake up.

---

## Features

- **Rooms & Lobby:** Create public or private rooms, join via 6-character code or invite link (`?room=CODE`), browse open public rooms, or jump into a random room with Quick Join. Lobby includes player avatars, ready toggle, host settings, chat, and host-only start.
- **Configurable Room Settings:** Max players (`2–20`), rounds (`2–10`), draw time (`15–240s`), word choices (`1–5`), hints (`0–5`), word mode (`Normal`, `Hidden`, `Combination`), category (`Mixed`, `Animals`, `Objects`, `Actions`, `Food`, `Nature`, `Places`, `Sports`), visibility (`Public` / `Private`), and optional custom words.
- **Real-Time Drawing Canvas:** HTML5 Canvas synced over Socket.IO with brush, 15-color palette + custom color picker, 4 brush sizes, eraser, undo last stroke, and clear canvas (drawer only).
- **Word Selection & Hints:** Drawer picks a word privately from `1–5` options (auto-picks if the 15s timer expires). Others see blanks with progressive letter reveals based on the configured hint count.
- **Guessing & Chat:** Case-insensitive, whitespace-trimmed matching with close-guess feedback (Levenshtein distance). Players who already guessed chat only with each other to avoid spoiling the word.
- **Scoring, Leaderboard & Replay:** Faster guesses and earlier guesses earn more points; the drawer also earns points per correct guess. Round end shows an animated replay of the drawing, score gains, and the revealed word. Game end shows the winner podium and final leaderboard with a Play Again option.
- **Moderation:** Host can kick or ban players (banned names cannot rejoin). Non-hosts can initiate a votekick.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, HTML5 Canvas, Socket.IO Client
- **Backend:** Node.js, Express, TypeScript, Socket.IO
- **Deployment:** Render (single service serving both the API/WebSocket server and built React frontend)

---

## Local Setup

### Prerequisites
- Node.js 18+ and npm

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Run in development
Open two terminals from the project root:

```bash
# Terminal 1 — backend (http://localhost:3001)
npm run dev:server
```

```bash
# Terminal 2 — frontend (http://localhost:5173, proxies /socket.io and /api)
npm run dev:client
```

Open `http://localhost:5173` in two or more browser tabs to play locally.

### 3. Production build
```bash
npm run build
npm start
```
The server serves both the built frontend and Socket.IO on `http://localhost:3001`.

### 4. Typecheck
```bash
npm run typecheck
```

---

## Architecture Overview

The backend separates Socket.IO transport from room and game logic using OOP classes:

```mermaid
flowchart LR
  subgraph Client["React + Vite Client"]
    UI["Home / Lobby / Game UI"]
    Canvas["HTML5 Canvas"]
    SC["Socket.IO Client"]
  end

  subgraph Server["Express + Socket.IO Server"]
    MH["MessageHandler"]
    RM["RoomManager"]
    Room["Room"]
    Game["Game"]
    Player["Player"]
    WS["WordService"]
  end

  UI --> SC
  Canvas <--> SC
  SC <-->|"WebSockets"| MH
  MH --> RM
  RM --> Room
  Room --> Game
  Room --> Player
  Game --> WS
```

- **`MessageHandler`** (`server/src/handlers/MessageHandler.ts`): Registers Socket.IO events and forwards them to `RoomManager` and `Room`.
- **`RoomManager`** (`server/src/managers/RoomManager.ts`): Generates room codes, tracks active rooms and socket-to-room mappings, removes empty rooms, and lists public rooms.
- **`Room`** (`server/src/models/Room.ts`): Holds participants, room settings, kick/ban/votekick logic, chat/guess routing, and per-player state snapshots (so guessers never receive the secret word or word options).
- **`Game`** (`server/src/models/Game.ts`): Manages phases (`lobby -> selecting_word -> drawing -> round_end -> game_over`), turn rotation, timers, progressive hints, scoring, and stroke history.
- **`Player`** (`server/src/models/Player.ts`): Stores player name, avatar, host/ready/guessed flags, and scores.
- **`WordService`** (`server/src/services/WordService.ts`): Picks non-repeating words from categories/custom lists, builds masked hints, and evaluates guesses with normalization + Levenshtein distance.

### Key Implementation Details

- **Canvas sync & undo:** Pointer coordinates are normalized to `0..1` relative to the canvas dimensions and scaled back on each client (`960×600`), so drawings line up on any screen size. Strokes are stored as vector objects in `Game.strokes`; on undo, the server pops the last stroke and broadcasts the updated list so every client redraws deterministically. Late joiners receive the full stroke history on join.
- **Word matching:** Input is trimmed, internal whitespace is collapsed, and both strings are lowercased. Exact matches award points; edits within distance `1` (word length ≤ 5) or `2` (longer words) send a private `"is very close!"` hint to that guesser.
- **Scoring:** Guessers earn `150 + 300 * (timeLeft / drawTime) + orderBonus` (`+100` for 1st, `+50` for 2nd). The drawer earns `+60` per correct guess.
- **Anti-spoiler:** `wordOptions` and the active `word` are only included in snapshots for the drawer (or players who have already guessed / during `round_end`).

---

## WebSocket Events

### Room & Lobby
| Event | Direction | Payload |
| :--- | :--- | :--- |
| `create_room` | Client → Server | `{ hostName, avatar, settings }` |
| `join_room` | Client → Server | `{ roomId, playerName, avatar }` |
| `get_public_rooms` | Client → Server | `callback(rooms)` |
| `player_joined` | Server → Clients | `{ player, players }` |
| `player_left` | Server → Clients | `{ playerId, playerName, players }` |
| `update_settings` | Client → Server | `Partial<RoomSettings>` |
| `player_ready` | Client → Server | `{}` |
| `start_game` | Client → Server | `{}` (host only) |
| `kick_player` | Client → Server | `{ targetId, ban? }` (host only) |
| `votekick` | Client → Server | `{ targetId }` |

### Game State
| Event | Direction | Payload |
| :--- | :--- | :--- |
| `game_state` | Server → Clients | Scoped `GameStateSnapshot` |
| `round_start` | Server → Clients | `{ drawerId, drawerName, round, totalRounds, selectTime, wordOptions? }` |
| `word_chosen` | Client → Server | `{ word }` |
| `timer_tick` | Server → Clients | `{ timeLeft, phase }` |
| `hint_update` | Server → Clients | `{ hint }` |
| `round_end` | Server → Clients | `{ word, reason, scores, nextDrawerId, nextDrawerName, lastRoundStrokes }` |
| `game_over` | Server → Clients | `{ winner, leaderboard }` |

### Drawing
| Event | Direction | Payload |
| :--- | :--- | :--- |
| `draw_start` | Client → Server | `{ x, y, color, size, tool }` |
| `draw_move` | Client → Server | `{ x, y }` |
| `draw_end` | Client → Server | `{}` |
| `draw_data` | Server → Clients | `{ type, strokeId?, x?, y?, color?, size?, tool? }` |
| `draw_undo` | Client → Server / Broadcast | `{}` / `{ strokes }` |
| `canvas_clear` | Client → Server / Broadcast | `{}` |

### Chat & Guessing
| Event | Direction | Payload |
| :--- | :--- | :--- |
| `guess` | Client → Server | `{ text }` |
| `guess_result` | Server → Clients | `{ correct, playerId, playerName, points }` |
| `chat` | Client → Server | `{ text }` |
| `chat_message` | Server → Clients | `{ id, playerId, playerName, text, type, timestamp }` |

---

## Project Structure

```text
├── package.json
├── render.yaml
├── server/
│   └── src/
│       ├── index.ts
│       ├── types.ts
│       ├── data/words.ts
│       ├── services/WordService.ts
│       ├── models/Player.ts
│       ├── models/Game.ts
│       ├── models/Room.ts
│       ├── managers/RoomManager.ts
│       └── handlers/MessageHandler.ts
└── client/
    └── src/
        ├── App.tsx
        ├── index.css
        ├── types.ts
        ├── services/socket.ts
        └── components/
```

---

## Deployment

Deployed on **Render** using `render.yaml`:
- **Build Command:** `npm install --include=dev --prefix server && npm install --include=dev --prefix client && npm run build`
- **Start Command:** `npm run start`
- **Health Check:** `/api/health`

`--include=dev` is used because `NODE_ENV=production` otherwise skips TypeScript and Vite during build.

For **Vercel / Netlify**, serverless functions do not maintain persistent WebSocket connections, so the backend (`server/`) must be hosted separately on Render/Railway and the frontend configured with `VITE_SERVER_URL`.

import { useState } from 'react';
import { Ban, Check, Copy, Crown, Globe, Lock, LogOut, Play, UserX } from 'lucide-react';
import {
  ChatMessage,
  GameStateSnapshot,
  RoomSettings,
  WordCategory,
  WordMode,
} from '../types';
import { AvatarBadge } from './AvatarBadge';
import { ChatPanel } from './ChatPanel';

interface LobbyScreenProps {
  state: GameStateSnapshot;
  myId: string;
  messages: ChatMessage[];
  error: string | null;
  onUpdateSettings: (partial: Partial<RoomSettings>) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  onSendChat: (text: string) => void;
  onKick: (playerId: string) => void;
  onBan: (playerId: string) => void;
  onLeave: () => void;
}

export function LobbyScreen({
  state,
  myId,
  messages,
  error,
  onUpdateSettings,
  onToggleReady,
  onStartGame,
  onSendChat,
  onKick,
  onBan,
  onLeave,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);
  const me = state.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);
  const inviteUrl = `${window.location.origin}/?room=${state.roomId}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this invite link:', inviteUrl);
    }
  };

  return (
    <div className="lobby-container">
      <div className="lobby-topbar">
        <div className="lobby-room-info">
          <span className="room-code-pill">
            {state.settings.isPublic ? <Globe size={15} /> : <Lock size={15} />}
            Room: <strong>{state.roomId}</strong>
          </span>
          <button type="button" className="btn btn-sm btn-secondary" onClick={copyInvite}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Link Copied!' : 'Copy Invite Link'}
          </button>
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onLeave}>
          <LogOut size={15} />
          Leave
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="lobby-grid">
        <section className="lobby-card">
          <h3>
            Players ({state.players.length}/{state.settings.maxPlayers})
          </h3>
          <div className="lobby-players-grid">
            {state.players.map((p) => (
              <div key={p.id} className="lobby-player-tile">
                <AvatarBadge avatar={p.avatar} size="md" />
                <div className="lp-info">
                  <div className="lp-name">
                    {p.name}
                    {p.id === myId && ' (You)'}
                    {p.isHost && <Crown size={14} className="icon-gold" />}
                  </div>
                  <span className={`lp-status ${p.isReady ? 'ready' : ''}`}>
                    {p.isHost ? 'Host' : p.isReady ? 'Ready ✓' : 'Waiting…'}
                  </span>
                </div>
                {isHost && p.id !== myId && (
                  <div className="mod-actions">
                    <button
                      type="button"
                      className="kick-btn"
                      title="Kick player"
                      onClick={() => onKick(p.id)}
                    >
                      <UserX size={15} />
                    </button>
                    <button
                      type="button"
                      className="kick-btn"
                      title="Ban player"
                      onClick={() => onBan(p.id)}
                    >
                      <Ban size={15} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="lobby-action-bar">
            {isHost ? (
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={onStartGame}
                disabled={state.players.length < 2}
              >
                <Play size={18} />
                {state.players.length < 2
                  ? 'Need at least 2 players to start'
                  : 'Start Game'}
              </button>
            ) : (
              <button
                type="button"
                className={`btn btn-block ${me?.isReady ? 'btn-secondary' : 'btn-accent'}`}
                onClick={onToggleReady}
              >
                <Check size={18} />
                {me?.isReady ? 'Ready! (Click to unready)' : 'Click when Ready'}
              </button>
            )}
          </div>
        </section>

        <section className="lobby-card">
          <h3>Room Settings {isHost ? '(Host)' : '(View Only)'}</h3>
          <div className="settings-grid-2">
            <label>
              Max Players
              <input
                type="number"
                min={2}
                max={20}
                disabled={!isHost}
                value={state.settings.maxPlayers}
                onChange={(e) =>
                  onUpdateSettings({ maxPlayers: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Rounds
              <input
                type="number"
                min={2}
                max={10}
                disabled={!isHost}
                value={state.settings.rounds}
                onChange={(e) =>
                  onUpdateSettings({ rounds: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Draw Time (s)
              <input
                type="number"
                min={15}
                max={240}
                step={5}
                disabled={!isHost}
                value={state.settings.drawTime}
                onChange={(e) =>
                  onUpdateSettings({ drawTime: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Word Choices
              <input
                type="number"
                min={1}
                max={5}
                disabled={!isHost}
                value={state.settings.wordCount}
                onChange={(e) =>
                  onUpdateSettings({ wordCount: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Hints
              <input
                type="number"
                min={0}
                max={5}
                disabled={!isHost}
                value={state.settings.hints}
                onChange={(e) =>
                  onUpdateSettings({ hints: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Word Mode
              <select
                disabled={!isHost}
                value={state.settings.wordMode}
                onChange={(e) =>
                  onUpdateSettings({ wordMode: e.target.value as WordMode })
                }
              >
                <option value="normal">Normal</option>
                <option value="hidden">Hidden</option>
                <option value="combination">Combination</option>
              </select>
            </label>
            <label>
              Category
              <select
                disabled={!isHost}
                value={state.settings.category}
                onChange={(e) =>
                  onUpdateSettings({ category: e.target.value as WordCategory })
                }
              >
                <option value="mixed">Mixed</option>
                <option value="animals">Animals</option>
                <option value="objects">Objects</option>
                <option value="actions">Actions</option>
                <option value="food">Food</option>
                <option value="nature">Nature</option>
                <option value="places">Places</option>
                <option value="sports">Sports</option>
              </select>
            </label>
            <label>
              Visibility
              <button
                type="button"
                disabled={!isHost}
                className={`visibility-toggle ${
                  state.settings.isPublic ? 'public' : 'private'
                }`}
                onClick={() =>
                  onUpdateSettings({ isPublic: !state.settings.isPublic })
                }
              >
                {state.settings.isPublic ? <Globe size={15} /> : <Lock size={15} />}
                {state.settings.isPublic ? 'Public' : 'Private'}
              </button>
            </label>
          </div>
        </section>

        <section className="lobby-card lobby-chat-card">
          <ChatPanel
            messages={messages}
            onSend={onSendChat}
            placeholder="Say hi in the lobby…"
          />
        </section>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Globe, Lock, Plus, RefreshCw, Sparkles, Users } from 'lucide-react';
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  DEFAULT_ROOM_SETTINGS,
  PlayerAvatar,
  PublicRoomSummary,
  RoomSettings,
  WordCategory,
  WordMode,
} from '../types';
import { AvatarBadge } from './AvatarBadge';
import { socket } from '../services/socket';

interface HomeScreenProps {
  initialRoomCode: string;
  error: string | null;
  onCreateRoom: (name: string, avatar: PlayerAvatar, settings: RoomSettings) => void;
  onJoinRoom: (roomId: string, name: string, avatar: PlayerAvatar) => void;
}

export function HomeScreen({
  initialRoomCode,
  error,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  const [name, setName] = useState(
    () => localStorage.getItem('skribbl_name') || ''
  );
  const [avatar, setAvatar] = useState<PlayerAvatar>(() => ({
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    emoji: AVATAR_EMOJIS[Math.floor(Math.random() * AVATAR_EMOJIS.length)],
  }));
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [showCreateOptions, setShowCreateOptions] = useState(false);
  const [settings, setSettings] = useState<RoomSettings>({ ...DEFAULT_ROOM_SETTINGS });
  const [customWordsText, setCustomWordsText] = useState('');
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const fetchPublicRooms = () => {
    setLoadingRooms(true);
    socket.emit('get_public_rooms', (rooms: PublicRoomSummary[]) => {
      setPublicRooms(Array.isArray(rooms) ? rooms : []);
      setLoadingRooms(false);
    });
  };

  useEffect(() => {
    fetchPublicRooms();
    const interval = setInterval(fetchPublicRooms, 8000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  const persistName = (val: string) => {
    setName(val);
    localStorage.setItem('skribbl_name', val);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onJoinRoom(roomCode, name, avatar);
  };

  const handleCreateSubmit = () => {
    const customWords = customWordsText
      .split(/[\n,]/)
      .map((w) => w.trim())
      .filter(Boolean);
    onCreateRoom(name, avatar, { ...settings, customWords });
  };

  return (
    <div className="home-container">
      <header className="brand-header">
        <div className="brand-logo">
          <Sparkles size={28} />
          <span>Skribbl Arena</span>
        </div>
        <p className="brand-tagline">
          Draw fast, guess smarter, play live with friends!
        </p>
      </header>

      <main className="home-grid">
        <section className="home-card">
          <h2>Your Profile</h2>

          <div className="profile-preview">
            <AvatarBadge avatar={avatar} size="lg" />
            <div className="name-input-wrap">
              <label htmlFor="player-name">Display Name</label>
              <input
                id="player-name"
                type="text"
                value={name}
                onChange={(e) => persistName(e.target.value)}
                placeholder="Enter your nickname…"
                maxLength={20}
              />
            </div>
          </div>

          <div className="avatar-picker">
            <div className="color-row">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`mini-swatch ${avatar.color === c ? 'active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setAvatar((a) => ({ ...a, color: c }))}
                />
              ))}
            </div>
            <div className="emoji-row">
              {AVATAR_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  className={`emoji-btn ${avatar.emoji === em ? 'active' : ''}`}
                  onClick={() => setAvatar((a) => ({ ...a, emoji: em }))}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <form className="join-row" onSubmit={handleJoinSubmit}>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Room code (e.g. AB12CD)"
              maxLength={8}
            />
            <button type="submit" className="btn btn-primary">
              Join Room
            </button>
          </form>

          <div className="home-divider">
            <span>OR</span>
          </div>

          <button
            type="button"
            className="btn btn-accent btn-block"
            onClick={() => setShowCreateOptions((v) => !v)}
          >
            <Plus size={18} />
            {showCreateOptions ? 'Hide Room Settings' : 'Create a New Room'}
          </button>

          {showCreateOptions && (
            <div className="create-settings-box">
              <div className="settings-grid-2">
                <label>
                  Max Players (2–20)
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={settings.maxPlayers}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        maxPlayers: Number(e.target.value),
                      }))
                    }
                  />
                </label>
                <label>
                  Rounds (2–10)
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={settings.rounds}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, rounds: Number(e.target.value) }))
                    }
                  />
                </label>
                <label>
                  Draw Time (15–240s)
                  <input
                    type="number"
                    min={15}
                    max={240}
                    step={5}
                    value={settings.drawTime}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        drawTime: Number(e.target.value),
                      }))
                    }
                  />
                </label>
                <label>
                  Word Choices (1–5)
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={settings.wordCount}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        wordCount: Number(e.target.value),
                      }))
                    }
                  />
                </label>
                <label>
                  Hints (0–5)
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={settings.hints}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, hints: Number(e.target.value) }))
                    }
                  />
                </label>
                <label>
                  Word Mode
                  <select
                    value={settings.wordMode}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        wordMode: e.target.value as WordMode,
                      }))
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
                    value={settings.category}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        category: e.target.value as WordCategory,
                      }))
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
                    className={`visibility-toggle ${
                      settings.isPublic ? 'public' : 'private'
                    }`}
                    onClick={() =>
                      setSettings((s) => ({ ...s, isPublic: !s.isPublic }))
                    }
                  >
                    {settings.isPublic ? <Globe size={15} /> : <Lock size={15} />}
                    {settings.isPublic ? 'Public Room' : 'Private (Invite)'}
                  </button>
                </label>
              </div>

              <label className="custom-words-label">
                Custom Words (optional, comma-separated)
                <textarea
                  rows={2}
                  value={customWordsText}
                  onChange={(e) => setCustomWordsText(e.target.value)}
                  placeholder="e.g. blockchain, spaceship, espresso"
                />
              </label>

              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={handleCreateSubmit}
              >
                Create &amp; Enter Lobby
              </button>
            </div>
          )}
        </section>

        <section className="home-card public-rooms-card">
          <div className="card-title-row">
            <h2>
              <Globe size={19} /> Public Rooms
            </h2>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {publicRooms.length > 0 && (
                <button
                  type="button"
                  className="btn btn-sm btn-accent"
                  onClick={() => {
                    const pick = publicRooms[Math.floor(Math.random() * publicRooms.length)];
                    onJoinRoom(pick.roomId, name, avatar);
                  }}
                >
                  Quick Join
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                onClick={fetchPublicRooms}
                title="Refresh rooms"
              >
                <RefreshCw size={16} className={loadingRooms ? 'spin' : ''} />
              </button>
            </div>
          </div>

          {publicRooms.length === 0 ? (
            <div className="empty-rooms">
              <Users size={34} />
              <p>No open public rooms right now.</p>
              <span>Create one and share the link with friends!</span>
            </div>
          ) : (
            <div className="public-rooms-list">
              {publicRooms.map((r) => (
                <div key={r.roomId} className="public-room-item">
                  <div>
                    <div className="pr-code">
                      {r.roomId}{' '}
                      <span className="pr-badge">{r.category}</span>
                    </div>
                    <div className="pr-meta">
                      Host: {r.hostName} • {r.rounds} rounds •{' '}
                      {r.phase === 'lobby' ? 'In Lobby' : 'Playing'}
                    </div>
                  </div>
                  <div className="pr-right">
                    <span className="pr-count">
                      {r.playerCount}/{r.maxPlayers}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onJoinRoom(r.roomId, name, avatar)}
                    >
                      Join
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

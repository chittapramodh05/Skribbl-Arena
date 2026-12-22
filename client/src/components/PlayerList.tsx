import { Ban, Check, Crown, Pencil, UserX } from 'lucide-react';
import { PlayerDTO } from '../types';
import { AvatarBadge } from './AvatarBadge';

interface PlayerListProps {
  players: PlayerDTO[];
  drawerId: string | null;
  myId: string;
  isHost: boolean;
  onKick: (playerId: string) => void;
  onBan: (playerId: string) => void;
  onVoteKick: (playerId: string) => void;
}

export function PlayerList({
  players,
  drawerId,
  myId,
  isHost,
  onKick,
  onBan,
  onVoteKick,
}: PlayerListProps) {
  const sorted = [...players].sort((a, b) => b.score - a.score);

  return (
    <div className="player-list-panel">
      <div className="panel-title">Players ({players.length})</div>
      <div className="player-list-items">
        {sorted.map((p, index) => {
          const isDrawer = p.id === drawerId;
          const isMe = p.id === myId;
          return (
            <div
              key={p.id}
              className={`player-row ${p.hasGuessed ? 'guessed' : ''} ${
                isMe ? 'is-me' : ''
              }`}
            >
              <span className="player-rank">#{index + 1}</span>
              <AvatarBadge avatar={p.avatar} size="sm" />
              <div className="player-info">
                <div className="player-name-row">
                  <span className="player-name">
                    {p.name}
                    {isMe && ' (You)'}
                  </span>
                  {p.isHost && (
                    <span title="Host" className="icon-gold">
                      <Crown size={13} />
                    </span>
                  )}
                </div>
                <div className="player-score">
                  {p.score} pts
                  {p.roundScore > 0 && (
                    <span className="round-delta"> +{p.roundScore}</span>
                  )}
                </div>
              </div>
              <div className="player-status">
                {isDrawer && (
                  <span className="status-badge drawing" title="Drawing">
                    <Pencil size={13} />
                  </span>
                )}
                {p.hasGuessed && (
                  <span className="status-badge correct" title="Guessed!">
                    <Check size={14} />
                  </span>
                )}
                {!isMe && !p.isHost && (
                  <>
                    <button
                      type="button"
                      className="kick-btn"
                      title={isHost ? 'Kick player' : 'Vote to kick'}
                      onClick={() => (isHost ? onKick(p.id) : onVoteKick(p.id))}
                    >
                      <UserX size={13} />
                    </button>
                    {isHost && (
                      <button
                        type="button"
                        className="kick-btn"
                        title="Ban player"
                        onClick={() => onBan(p.id)}
                      >
                        <Ban size={13} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

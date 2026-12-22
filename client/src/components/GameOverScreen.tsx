import { Home, RotateCcw, Trophy } from 'lucide-react';
import { GameOverPayload } from '../types';
import { AvatarBadge } from './AvatarBadge';

interface GameOverScreenProps {
  data: GameOverPayload;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeave: () => void;
}

export function GameOverScreen({
  data,
  isHost,
  onPlayAgain,
  onLeave,
}: GameOverScreenProps) {
  const top3 = data.leaderboard.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="game-over-container">
      <div className="game-over-card">
        <div className="trophy-banner">
          <Trophy size={38} />
          <h1>Game Over!</h1>
        </div>

        {data.winner && (
          <p className="winner-subtitle">
            🎉 <strong>{data.winner.name}</strong> wins with{' '}
            <strong>{data.winner.score}</strong> points!
          </p>
        )}

        <div className="podium-row">
          {podiumOrder.map((entry) => (
            <div
              key={entry.id}
              className={`podium-slot rank-${entry.rank}`}
            >
              <div className="podium-medal">
                {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : '🥉'}
              </div>
              <AvatarBadge avatar={entry.avatar} size={entry.rank === 1 ? 'lg' : 'md'} />
              <div className="podium-name">{entry.name}</div>
              <div className="podium-score">{entry.score} pts</div>
            </div>
          ))}
        </div>

        {data.leaderboard.length > 3 && (
          <div className="full-leaderboard">
            {data.leaderboard.slice(3).map((entry) => (
              <div key={entry.id} className="lb-row">
                <span className="lb-rank">#{entry.rank}</span>
                <AvatarBadge avatar={entry.avatar} size="sm" />
                <span className="lb-name">{entry.name}</span>
                <span className="lb-score">{entry.score} pts</span>
              </div>
            ))}
          </div>
        )}

        <div className="game-over-actions">
          {isHost ? (
            <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
              <RotateCcw size={18} />
              Play Again
            </button>
          ) : (
            <div className="waiting-host-note">
              Waiting for host to start a new game…
            </div>
          )}
          <button type="button" className="btn btn-secondary" onClick={onLeave}>
            <Home size={18} />
            Home
          </button>
        </div>
      </div>
    </div>
  );
}

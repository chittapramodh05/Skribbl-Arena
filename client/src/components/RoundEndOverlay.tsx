import { useEffect, useRef } from 'react';
import { DrawStroke, RoundEndPayload } from '../types';

interface RoundEndOverlayProps {
  data: RoundEndPayload;
  timeLeft: number;
}

const REPLAY_W = 280;
const REPLAY_H = 175;

function ReplayPreview({ strokes }: { strokes: DrawStroke[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || strokes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, REPLAY_W, REPLAY_H);

    // Flatten into draw commands for smooth progressive replay
    const segments: Array<{
      color: string;
      size: number;
      tool: 'brush' | 'eraser';
      from: { x: number; y: number };
      to: { x: number; y: number };
      dot: boolean;
    }> = [];

    for (const s of strokes) {
      if (s.points.length === 0) continue;
      if (s.points.length === 1) {
        segments.push({
          color: s.color,
          size: Math.max(1.5, s.size * (REPLAY_W / 960)),
          tool: s.tool,
          from: s.points[0],
          to: s.points[0],
          dot: true,
        });
      } else {
        for (let i = 1; i < s.points.length; i++) {
          segments.push({
            color: s.color,
            size: Math.max(1.5, s.size * (REPLAY_W / 960)),
            tool: s.tool,
            from: s.points[i - 1],
            to: s.points[i],
            dot: false,
          });
        }
      }
    }

    let idx = 0;
    let rafId = 0;
    const step = Math.max(1, Math.ceil(segments.length / 90));

    const drawNext = () => {
      const end = Math.min(segments.length, idx + step);
      for (; idx < end; idx++) {
        const seg = segments[idx];
        ctx.save();
        if (seg.dot) {
          ctx.fillStyle = seg.tool === 'eraser' ? '#FFFFFF' : seg.color;
          ctx.beginPath();
          ctx.arc(seg.from.x * REPLAY_W, seg.from.y * REPLAY_H, seg.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = seg.size;
          ctx.strokeStyle = seg.tool === 'eraser' ? '#FFFFFF' : seg.color;
          ctx.beginPath();
          ctx.moveTo(seg.from.x * REPLAY_W, seg.from.y * REPLAY_H);
          ctx.lineTo(seg.to.x * REPLAY_W, seg.to.y * REPLAY_H);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (idx < segments.length) {
        rafId = requestAnimationFrame(drawNext);
      }
    };

    rafId = requestAnimationFrame(drawNext);
    return () => cancelAnimationFrame(rafId);
  }, [strokes]);

  return (
    <canvas
      ref={canvasRef}
      width={REPLAY_W}
      height={REPLAY_H}
      className="replay-canvas"
      aria-label="Replay of last round drawing"
    />
  );
}

export function RoundEndOverlay({ data, timeLeft }: RoundEndOverlayProps) {
  const sorted = [...data.scores].sort((a, b) => b.roundScore - a.roundScore);

  return (
    <div className="canvas-overlay">
      <div className="overlay-card round-end-card">
        <div className="overlay-pill">
          {data.reason === 'all_guessed'
            ? 'Everyone guessed it!'
            : data.reason === 'drawer_left'
            ? 'Drawer disconnected'
            : "Time's up!"}
        </div>
        <p className="overlay-sub">The word was</p>
        <h2 className="revealed-word">{data.word}</h2>

        {data.lastRoundStrokes && data.lastRoundStrokes.length > 0 && (
          <div className="replay-wrap">
            <ReplayPreview strokes={data.lastRoundStrokes} />
          </div>
        )}

        <div className="round-scores-list">
          {sorted.slice(0, 6).map((p) => (
            <div key={p.id} className="round-score-row">
              <span className="round-score-name">{p.name}</span>
              <span className={`round-score-pts ${p.roundScore > 0 ? 'pos' : ''}`}>
                +{p.roundScore}
              </span>
            </div>
          ))}
        </div>

        <p className="overlay-footer">
          {data.nextDrawerName
            ? `Next: ${data.nextDrawerName} draws in ${timeLeft}s…`
            : `Calculating final results in ${timeLeft}s…`}
        </p>
      </div>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Paintbrush, Trash2, Undo2 } from 'lucide-react';
import { DrawDataEvent, DrawStroke } from '../types';
import { socket } from '../services/socket';

interface DrawingCanvasProps {
  isDrawer: boolean;
  canDraw: boolean;
  initialStrokes?: DrawStroke[];
}

const COLORS = [
  '#111827', '#6B7280', '#FFFFFF', '#EF4444', '#F97316',
  '#FACC15', '#22C55E', '#14B8A6', '#3B82F6', '#6366F1',
  '#A855F7', '#EC4899', '#92400E', '#FCA5A5', '#93C5FD',
];

const BRUSH_SIZES = [3, 6, 12, 22];

const CANVAS_WIDTH = 960;
const CANVAS_HEIGHT = 600;

export function DrawingCanvas({
  isDrawer,
  canDraw,
  initialStrokes,
}: DrawingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<DrawStroke[]>([]);
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const isDrawingRef = useRef(false);

  const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
  const [color, setColor] = useState('#111827');
  const [size, setSize] = useState(6);

  const drawSegment = (
    ctx: CanvasRenderingContext2D,
    stroke: { color: string; size: number; tool: 'brush' | 'eraser' },
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke.size;
    ctx.strokeStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
    ctx.beginPath();
    ctx.moveTo(from.x * CANVAS_WIDTH, from.y * CANVAS_HEIGHT);
    ctx.lineTo(to.x * CANVAS_WIDTH, to.y * CANVAS_HEIGHT);
    ctx.stroke();
    ctx.restore();
  };

  const drawDot = (
    ctx: CanvasRenderingContext2D,
    stroke: { color: string; size: number; tool: 'brush' | 'eraser' },
    pt: { x: number; y: number }
  ) => {
    ctx.save();
    ctx.fillStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
    ctx.beginPath();
    ctx.arc(
      pt.x * CANVAS_WIDTH,
      pt.y * CANVAS_HEIGHT,
      stroke.size / 2,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  };

  const redrawAll = (strokes: DrawStroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    for (const stroke of strokes) {
      if (stroke.points.length === 0) continue;
      if (stroke.points.length === 1) {
        drawDot(ctx, stroke, stroke.points[0]);
        continue;
      }
      for (let i = 1; i < stroke.points.length; i++) {
        drawSegment(ctx, stroke, stroke.points[i - 1], stroke.points[i]);
      }
    }
  };

  // Load initial stroke history (for late joiners / reconnects)
  useEffect(() => {
    if (initialStrokes) {
      strokesRef.current = [...initialStrokes];
      redrawAll(strokesRef.current);
    } else {
      redrawAll(strokesRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStrokes]);

  // Subscribe to real-time socket drawing events
  useEffect(() => {
    const handleDrawData = (data: DrawDataEvent) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx) return;

      if (data.type === 'start' && data.x !== undefined && data.y !== undefined) {
        const stroke: DrawStroke = {
          id: data.strokeId || String(Date.now()),
          color: data.color || '#111827',
          size: data.size || 6,
          tool: data.tool === 'eraser' ? 'eraser' : 'brush',
          points: [{ x: data.x, y: data.y }],
        };
        activeStrokeRef.current = stroke;
        strokesRef.current.push(stroke);
        drawDot(ctx, stroke, stroke.points[0]);
      } else if (
        data.type === 'move' &&
        data.x !== undefined &&
        data.y !== undefined &&
        activeStrokeRef.current
      ) {
        const pts = activeStrokeRef.current.points;
        const prev = pts[pts.length - 1];
        const next = { x: data.x, y: data.y };
        pts.push(next);
        drawSegment(ctx, activeStrokeRef.current, prev, next);
      } else if (data.type === 'end') {
        activeStrokeRef.current = null;
      }
    };

    const handleCanvasClear = () => {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      redrawAll([]);
    };

    const handleDrawUndo = (payload: { strokes: DrawStroke[] }) => {
      strokesRef.current = payload?.strokes || [];
      activeStrokeRef.current = null;
      redrawAll(strokesRef.current);
    };

    socket.on('draw_data', handleDrawData);
    socket.on('canvas_clear', handleCanvasClear);
    socket.on('draw_undo', handleDrawUndo);

    return () => {
      socket.off('draw_data', handleDrawData);
      socket.off('canvas_clear', handleCanvasClear);
      socket.off('draw_undo', handleDrawUndo);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !canDraw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getNormalizedCoords(e);
    socket.emit('draw_start', {
      x: pt.x,
      y: pt.y,
      color,
      size: tool === 'eraser' ? Math.max(12, size * 2) : size,
      tool,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !canDraw || !isDrawingRef.current) return;
    const pt = getNormalizedCoords(e);
    socket.emit('draw_move', { x: pt.x, y: pt.y });
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    socket.emit('draw_end');
  };

  return (
    <div className="canvas-wrapper">
      <div className="canvas-stage">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className={`drawing-canvas ${isDrawer && canDraw ? 'is-drawable' : ''}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      {isDrawer && canDraw && (
        <div className="drawing-toolbar">
          <div className="palette-grid" aria-label="Colors">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`color-swatch ${tool === 'brush' && color === c ? 'active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => {
                  setColor(c);
                  setTool('brush');
                }}
                title={c}
              />
            ))}
            <input
              type="color"
              className="color-picker-input"
              value={color}
              onChange={(e) => {
                setColor(e.target.value);
                setTool('brush');
              }}
              title="Custom color"
            />
          </div>

          <div className="toolbar-divider" />

          <div className="brush-sizes" aria-label="Brush sizes">
            {BRUSH_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                className={`size-btn ${size === s ? 'active' : ''}`}
                onClick={() => setSize(s)}
                title={`Size ${s}px`}
              >
                <span
                  style={{
                    width: Math.min(22, s + 4),
                    height: Math.min(22, s + 4),
                    backgroundColor: tool === 'eraser' ? '#94a3b8' : color,
                  }}
                />
              </button>
            ))}
          </div>

          <div className="toolbar-divider" />

          <div className="tool-actions">
            <button
              type="button"
              className={`tool-btn ${tool === 'brush' ? 'active' : ''}`}
              onClick={() => setTool('brush')}
              title="Brush"
            >
              <Paintbrush size={18} />
            </button>
            <button
              type="button"
              className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
              onClick={() => setTool('eraser')}
              title="Eraser"
            >
              <Eraser size={18} />
            </button>
            <button
              type="button"
              className="tool-btn"
              onClick={() => socket.emit('draw_undo')}
              title="Undo last stroke"
            >
              <Undo2 size={18} />
            </button>
            <button
              type="button"
              className="tool-btn danger"
              onClick={() => socket.emit('canvas_clear')}
              title="Clear canvas"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

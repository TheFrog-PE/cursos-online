import React, { useRef, useState, useEffect } from 'react';
import { Pencil, Minus, Eraser, Trash2, Grid, Check, ImagePlus } from 'lucide-react';
import { optimizeAvatarImage } from '../utils/imageOptimizer';

const MATH_SYMBOLS = [
  'x²', 'x³', '√(', 'π', 'θ', 'Δ', '±', '×', '÷', '≤', '≥', '≠', '∑', '∫', '∞', '°',
];

const CHEM_SYMBOLS = [
  '→', '⇌', 'H₂O', 'CO₂', 'O₂', 'H₂SO₄', 'NaOH', 'NaCl', 'CH₄', '⁺', '⁻', '₂', '₃', '₄',
];

interface FormulaKeyboardProps {
  onInsert: (symbol: string) => void;
}

export const FormulaKeyboard: React.FC<FormulaKeyboardProps> = ({ onInsert }) => {
  const [mode, setMode] = useState<'math' | 'chem'>('math');
  const symbols = mode === 'math' ? MATH_SYMBOLS : CHEM_SYMBOLS;

  return (
    <div style={{ padding: '10px 12px', borderRadius: '10px', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Teclado STEM (1 clic para insertar)
        </span>
        <div style={{ display: 'flex', gap: '4px' }}>
          <button
            type="button"
            onClick={() => setMode('math')}
            style={{
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1px solid var(--border-color)',
              backgroundColor: mode === 'math' ? 'var(--primary-tint)' : 'transparent',
              color: mode === 'math' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Matemática / Física
          </button>
          <button
            type="button"
            onClick={() => setMode('chem')}
            style={{
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1px solid var(--border-color)',
              backgroundColor: mode === 'chem' ? 'var(--primary-tint)' : 'transparent',
              color: mode === 'chem' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Química
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {symbols.map((sym) => (
          <button
            key={sym}
            type="button"
            onClick={() => onInsert(sym)}
            style={{
              padding: '5px 10px',
              borderRadius: '6px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--overlay-light)',
              color: 'var(--text-main)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {sym}
          </button>
        ))}
      </div>
    </div>
  );
};

interface StemWhiteboardProps {
  onExportImage: (dataUrl: string) => void;
  attachedImage?: string;
}

export const StemWhiteboard: React.FC<StemWhiteboardProps> = ({ onExportImage, attachedImage }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tool, setTool] = useState<'pen' | 'line' | 'eraser'>('pen');
  const [color, setColor] = useState('#38bdf8');
  const [showGrid, setShowGrid] = useState(true);
  const [drawing, setDrawing] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotRef = useRef<ImageData | null>(null);

  const drawBackground = (ctx: CanvasRenderingContext2D, w: number, h: number, grid: boolean) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    if (grid) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 20; x < w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 20; y < h; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawBackground(ctx, canvas.width, canvas.height, showGrid);
  }, [showGrid]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getCoords(e);
    setDrawing(true);
    startPosRef.current = pos;
    if (tool === 'line') {
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    } else {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getCoords(e);

    if (tool === 'line' && startPosRef.current && snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startPosRef.current.x, startPosRef.current.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else {
      ctx.strokeStyle = tool === 'eraser' ? '#0f172a' : color;
      ctx.lineWidth = tool === 'eraser' ? 14 : 2.5;
      ctx.lineCap = 'round';
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
  };

  const handlePointerUp = () => {
    setDrawing(false);
    startPosRef.current = null;
    snapshotRef.current = null;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawBackground(ctx, canvas.width, canvas.height, showGrid);
  };

  const handleAttachDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/webp', 0.8);
    onExportImage(dataUrl);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const optimized = await optimizeAvatarImage(file, 640, 0.8);
      onExportImage(optimized.dataUrl);
    } catch {
      // ignore
    }
  };

  return (
    <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <button type="button" onClick={() => setTool('pen')} title="Lápiz libre" style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: tool === 'pen' ? 'var(--primary-tint)' : 'transparent', color: tool === 'pen' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700 }}>
            <Pencil size={13} /> Lápiz
          </button>
          <button type="button" onClick={() => setTool('line')} title="Línea / Vector" style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: tool === 'line' ? 'var(--primary-tint)' : 'transparent', color: tool === 'line' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700 }}>
            <Minus size={13} /> Vector / Línea
          </button>
          <button type="button" onClick={() => setTool('eraser')} title="Borrador" style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: tool === 'eraser' ? 'var(--primary-tint)' : 'transparent', color: tool === 'eraser' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700 }}>
            <Eraser size={13} /> Borrador
          </button>
          <button type="button" onClick={() => setShowGrid((g) => !g)} title="Cuadrícula cartesiana" style={{ padding: '6px 8px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: showGrid ? 'var(--primary-tint)' : 'transparent', color: showGrid ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer' }}>
            <Grid size={13} />
          </button>
          <button type="button" onClick={handleClear} title="Limpiar pizarra" style={{ padding: '6px 8px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: '#ef4444', cursor: 'pointer' }}>
            <Trash2 size={13} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {['#38bdf8', '#22c55e', '#f59e0b', '#ef4444', '#ffffff'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => { setColor(c); if (tool === 'eraser') setTool('pen'); }}
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                backgroundColor: c,
                border: color === c ? '2px solid var(--primary)' : '1px solid rgba(255,255,255,0.25)',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={620}
        height={240}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{
          width: '100%',
          height: '220px',
          borderRadius: '8px',
          border: '1px solid var(--border-color)',
          touchAction: 'none',
          cursor: 'crosshair',
        }}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUploadPhoto} style={{ display: 'none' }} />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--overlay-light)',
              color: 'var(--text-main)',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <ImagePlus size={13} /> O subir foto de cuaderno (WebP)
          </button>
        </div>
        <button
          type="button"
          onClick={handleAttachDrawing}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 14px',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: savedFlag ? '#22c55e' : 'var(--primary)',
            color: '#ffffff',
            fontSize: '11px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <Check size={13} /> {savedFlag ? 'Dibujo adjuntado' : 'Adjuntar dibujo de pizarra'}
        </button>
      </div>

      {attachedImage && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', borderRadius: '8px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
          <img src={attachedImage} alt="Adjunto STEM" style={{ width: '72px', height: '42px', objectFit: 'cover', borderRadius: '6px' }} />
          <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: 600 }}>Gráfico/Imagen optimizada lista para enviar</span>
        </div>
      )}
    </div>
  );
};

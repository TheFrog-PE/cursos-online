import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Pencil, Minus, Eraser, Trash2, Grid, Check, ImagePlus } from 'lucide-react';
import { compressImageFileToDataUrl } from '../utils/media';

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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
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

const CANVAS_W = 620;
const CANVAS_H = 240;

export const StemWhiteboard: React.FC<StemWhiteboardProps> = ({ onExportImage, attachedImage }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tool, setTool] = useState<'pen' | 'line' | 'eraser'>('pen');
  const [color, setColor] = useState('#38bdf8');
  const [showGrid, setShowGrid] = useState(true);
  const [drawing, setDrawing] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const hasInkRef = useRef<boolean>(false);

  const ensureInkCanvas = useCallback((): HTMLCanvasElement => {
    if (!inkCanvasRef.current) {
      const offscreen = document.createElement('canvas');
      offscreen.width = CANVAS_W;
      offscreen.height = CANVAS_H;
      inkCanvasRef.current = offscreen;
    }
    return inkCanvasRef.current;
  }, []);

  const renderComposite = useCallback(
    (gridEnabled: boolean, previewLine?: { from: { x: number; y: number }; to: { x: number; y: number }; strokeColor: string }) => {
      const display = canvasRef.current;
      if (!display) return;
      const ctx = display.getContext('2d');
      if (!ctx) return;

      // 1. Background + optional cartesian grid
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, display.width, display.height);

      if (gridEnabled) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        for (let x = 20; x < display.width; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, display.height);
          ctx.stroke();
        }
        for (let y = 20; y < display.height; y += 20) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(display.width, y);
          ctx.stroke();
        }
      }

      // 2. Persistent transparent ink layer (never erased when toggling grid!)
      const ink = ensureInkCanvas();
      ctx.drawImage(ink, 0, 0);

      // 3. Optional live vector/line preview while dragging
      if (previewLine) {
        ctx.strokeStyle = previewLine.strokeColor;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(previewLine.from.x, previewLine.from.y);
        ctx.lineTo(previewLine.to.x, previewLine.to.y);
        ctx.stroke();
      }
    },
    [ensureInkCanvas]
  );

  // Re-composite when grid visibility changes WITHOUT wiping inkCanvasRef
  useEffect(() => {
    renderComposite(showGrid);
  }, [showGrid, renderComposite]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / (rect.width || 1)) * canvas.width,
      y: ((e.clientY - rect.top) / (rect.height || 1)) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ink = ensureInkCanvas();
    const inkCtx = ink.getContext('2d');
    if (!inkCtx) return;

    const pos = getCoords(e);
    setDrawing(true);
    startPosRef.current = pos;

    if (tool !== 'line') {
      inkCtx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
      inkCtx.strokeStyle = tool === 'eraser' ? 'rgba(0,0,0,1)' : color;
      inkCtx.lineWidth = tool === 'eraser' ? 16 : 2.5;
      inkCtx.lineCap = 'round';
      inkCtx.lineJoin = 'round';
      inkCtx.beginPath();
      inkCtx.moveTo(pos.x, pos.y);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ink = ensureInkCanvas();
    const inkCtx = ink.getContext('2d');
    if (!inkCtx) return;
    const pos = getCoords(e);

    if (tool === 'line' && startPosRef.current) {
      renderComposite(showGrid, {
        from: startPosRef.current,
        to: pos,
        strokeColor: color,
      });
    } else {
      inkCtx.lineTo(pos.x, pos.y);
      inkCtx.stroke();
      if (tool !== 'eraser') hasInkRef.current = true;
      renderComposite(showGrid);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ink = ensureInkCanvas();
    const inkCtx = ink.getContext('2d');
    if (inkCtx && tool === 'line' && startPosRef.current) {
      const pos = getCoords(e);
      inkCtx.globalCompositeOperation = 'source-over';
      inkCtx.strokeStyle = color;
      inkCtx.lineWidth = 2.5;
      inkCtx.lineCap = 'round';
      inkCtx.beginPath();
      inkCtx.moveTo(startPosRef.current.x, startPosRef.current.y);
      inkCtx.lineTo(pos.x, pos.y);
      inkCtx.stroke();
      hasInkRef.current = true;
    }
    setDrawing(false);
    startPosRef.current = null;
    renderComposite(showGrid);

    // Auto-sync drawing to parent if the student drew strokes so they never submit empty by accident
    if (hasInkRef.current && canvasRef.current) {
      try {
        const dataUrl = canvasRef.current.toDataURL('image/webp', 0.82);
        onExportImage(dataUrl);
      } catch {
        // ignore in non-canvas test environments
      }
    }
  };

  const handleClear = () => {
    const ink = ensureInkCanvas();
    const inkCtx = ink.getContext('2d');
    if (inkCtx) {
      inkCtx.clearRect(0, 0, ink.width, ink.height);
    }
    hasInkRef.current = false;
    renderComposite(showGrid);
    onExportImage('');
  };

  const handleAttachDrawing = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderComposite(showGrid);
    const dataUrl = canvas.toDataURL('image/webp', 0.84);
    onExportImage(dataUrl);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  // Preserve original aspect ratio & high legibility for vertical/horizontal notebook pages (NO 1:1 square avatar crop!)
  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('La foto supera los 5 MB. Toma una captura más ligera.');
      return;
    }
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 1280, 1600, 0.84);
      onExportImage(dataUrl);
    } catch {
      setUploadError('No se pudo procesar la foto del cuaderno.');
    }
  };

  return (
    <div style={{ padding: '12px', borderRadius: '12px', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setTool('pen')} title="Lápiz libre" style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: tool === 'pen' ? 'var(--primary-tint)' : 'transparent', color: tool === 'pen' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700 }}>
            <Pencil size={13} /> Lápiz
          </button>
          <button type="button" onClick={() => setTool('line')} title="Línea / Vector" style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: tool === 'line' ? 'var(--primary-tint)' : 'transparent', color: tool === 'line' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700 }}>
            <Minus size={13} /> Vector / Línea
          </button>
          <button type="button" onClick={() => setTool('eraser')} title="Borrador" style={{ padding: '6px 10px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: tool === 'eraser' ? 'var(--primary-tint)' : 'transparent', color: tool === 'eraser' ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700 }}>
            <Eraser size={13} /> Borrador
          </button>
          <button type="button" onClick={() => setShowGrid((g) => !g)} title="Alternar cuadrícula sin borrar dibujo" aria-label="Cuadrícula cartesiana" style={{ padding: '6px 8px', borderRadius: '7px', border: '1px solid var(--border-color)', backgroundColor: showGrid ? 'var(--primary-tint)' : 'transparent', color: showGrid ? 'var(--primary-text, var(--primary))' : 'var(--text-muted)', cursor: 'pointer' }}>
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
        width={CANVAS_W}
        height={CANVAS_H}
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
            <ImagePlus size={13} /> Subir foto de cuaderno (proporción completa)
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
          <Check size={13} /> {savedFlag ? 'Dibujo actualizado' : 'Confirmar dibujo de pizarra'}
        </button>
      </div>

      {uploadError && (
        <div style={{ fontSize: '11px', color: '#ef4444', fontWeight: 600 }}>{uploadError}</div>
      )}

      {attachedImage && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', borderRadius: '8px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)' }}>
          <img src={attachedImage} alt="Adjunto STEM" style={{ maxWidth: '88px', maxHeight: '56px', objectFit: 'contain', borderRadius: '6px', backgroundColor: '#0f172a' }} />
          <span style={{ fontSize: '11px', color: '#22c55e', fontWeight: 600 }}>Resolución gráfica / foto de cuaderno lista para enviar</span>
        </div>
      )}
    </div>
  );
};

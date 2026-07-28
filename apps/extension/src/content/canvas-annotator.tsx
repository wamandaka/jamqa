import React, { useRef, useState, useEffect } from 'react';

interface CanvasAnnotatorProps {
  imageSrc: string;
  onSave: (annotatedDataUrl: string) => void;
  onClose: () => void;
}

type ToolMode = 'RECTANGLE' | 'ARROW' | 'TEXT' | 'BLUR';

export const CanvasAnnotator: React.FC<CanvasAnnotatorProps> = ({ imageSrc, onSave, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeTool, setActiveTool] = useState<ToolMode>('RECTANGLE');
  const [color, setColor] = useState<string>('#ef4444');
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [startPos, setStartPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [textInput, setTextInput] = useState<string>('');
  const [textPos, setTextPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const image = new Image();
    image.src = imageSrc;
    image.onload = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(image, 0, 0);
      }
    };
  }, [imageSrc]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    if (activeTool === 'TEXT') {
      setTextPos({ x, y });
      return;
    }

    setStartPos({ x, y });
    setIsDrawing(true);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const endX = (e.clientX - rect.left) * (canvas.width / rect.width);
    const endY = (e.clientY - rect.top) * (canvas.height / rect.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4;

    if (activeTool === 'RECTANGLE') {
      ctx.strokeRect(startPos.x, startPos.y, endX - startPos.x, endY - startPos.y);
    } else if (activeTool === 'ARROW') {
      drawArrow(ctx, startPos.x, startPos.y, endX, endY);
    } else if (activeTool === 'BLUR') {
      applyBlur(ctx, Math.min(startPos.x, endX), Math.min(startPos.y, endY), Math.abs(endX - startPos.x), Math.abs(endY - startPos.y));
    }
  };

  const drawArrow = (ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number) => {
    const headLength = 15;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const angle = Math.atan2(dy, dx);

    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - headLength * Math.cos(angle - Math.PI / 6), toY - headLength * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX - headLength * Math.cos(angle + Math.PI / 6), toY - headLength * Math.sin(angle + Math.PI / 6));
    ctx.lineTo(toX, toY);
    ctx.fill();
  };

  const applyBlur = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    const imgData = ctx.getImageData(x, y, w, h);
    // Simple pixelate effect
    const sampleSize = 10;
    for (let py = 0; py < h; py += sampleSize) {
      for (let px = 0; px < w; px += sampleSize) {
        const pixelIndex = (py * w + px) * 4;
        const r = imgData.data[pixelIndex];
        const g = imgData.data[pixelIndex + 1];
        const b = imgData.data[pixelIndex + 2];

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x + px, y + py, sampleSize, sampleSize);
      }
    }
  };

  const handleAddText = () => {
    if (!textPos || !textInput) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.font = '24px Inter, sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(textInput, textPos.x, textPos.y);
    }
    setTextPos(null);
    setTextInput('');
  };

  const handleFinish = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      onSave(canvas.toDataURL('image/png'));
    }
  };

  return (
    <div className="fixed inset-0 z-[999999] bg-black/80 flex flex-col justify-between items-center p-4">
      {/* Toolbar */}
      <div className="flex items-center space-x-3 bg-slate-900 border border-slate-700 px-4 py-2 rounded-full shadow-2xl backdrop-blur-md">
        <button
          onClick={() => setActiveTool('RECTANGLE')}
          className={`px-3 py-1 rounded-md text-xs font-semibold ${activeTool === 'RECTANGLE' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Rectangle
        </button>
        <button
          onClick={() => setActiveTool('ARROW')}
          className={`px-3 py-1 rounded-md text-xs font-semibold ${activeTool === 'ARROW' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Arrow
        </button>
        <button
          onClick={() => setActiveTool('TEXT')}
          className={`px-3 py-1 rounded-md text-xs font-semibold ${activeTool === 'TEXT' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Text
        </button>
        <button
          onClick={() => setActiveTool('BLUR')}
          className={`px-3 py-1 rounded-md text-xs font-semibold ${activeTool === 'BLUR' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          Blur
        </button>

        <div className="h-4 w-[1px] bg-slate-700 mx-2" />

        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-6 h-6 rounded border-0 cursor-pointer bg-transparent" />

        <div className="h-4 w-[1px] bg-slate-700 mx-2" />

        <button onClick={handleFinish} className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-bold shadow">
          Done & Save
        </button>
        <button onClick={onClose} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md text-xs">
          Cancel
        </button>
      </div>

      {/* Canvas Area */}
      <div className="relative max-h-[85vh] max-w-[90vw] overflow-auto border border-slate-800 rounded-lg shadow-2xl">
        <canvas ref={canvasRef} onMouseDown={handleMouseDown} onMouseUp={handleMouseUp} className="cursor-crosshair block max-w-full" />
      </div>

      {/* Text Modal Input */}
      {textPos && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-900 border border-slate-700 p-4 rounded-xl shadow-2xl space-y-3">
          <p className="text-sm font-semibold text-white">Enter Text Annotation</p>
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="w-64 px-3 py-1.5 bg-slate-800 border border-slate-700 text-white text-sm rounded-lg focus:outline-none focus:border-indigo-500"
            placeholder="Type note..."
            autoFocus
          />
          <div className="flex justify-end space-x-2">
            <button onClick={() => setTextPos(null)} className="px-3 py-1 text-xs text-slate-400">
              Cancel
            </button>
            <button onClick={handleAddText} className="px-3 py-1 bg-indigo-600 text-white text-xs font-semibold rounded-md">
              Add Text
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

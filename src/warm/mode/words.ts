const FACE = '"Cormorant Garamond", "Palatino Linotype", Palatino, Georgia, serif';

export interface WordPainter {
  canvas: HTMLCanvasElement;
  setText: (text: string, hint?: string) => void;
  resize: (width: number, height: number) => void;
}

export function createWordPainter(): WordPainter {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let text = "";
  let hint = "";
  let width = 1;
  let height = 1;

  const draw = () => {
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = Math.max(280, Math.min(width * 0.92, 980));
    const cssH = Math.max(88, Math.min(168, height * 0.16));
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const shown = text || hint;
    if (!shown) return;
    const narrow = width < 600;
    let size = narrow ? 30 : 44;
    ctx.font = `italic ${size}px ${FACE}`;
    while (size > 16 && ctx.measureText(shown).width > cssW * 0.92) {
      size -= 1;
      ctx.font = `italic ${size}px ${FACE}`;
    }
    ctx.fillStyle = text ? "rgba(255, 248, 236, 0.96)" : "rgba(255, 248, 236, 0.42)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(20, 40, 48, 0.35)";
    ctx.shadowBlur = 8;
    ctx.fillText(shown, cssW / 2, cssH * 0.58, cssW * 0.92);
  };

  return {
    canvas,
    setText(next, nextHint = "") {
      text = next;
      hint = nextHint;
      draw();
    },
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      draw();
    },
  };
}

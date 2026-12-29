export async function downloadPostcard(shot: HTMLCanvasElement, sentence: string): Promise<HTMLCanvasElement> {
  const width = 1600;
  const height = 1180;
  const pad = 56;
  const photoH = 860;
  const photoW = width - pad * 2;
  const card = document.createElement("canvas");
  card.width = width;
  card.height = height;
  const ctx = card.getContext("2d");
  if (!ctx) return card;

  ctx.fillStyle = "#f6ead4";
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 1800; i += 1) {
    ctx.fillStyle = `rgba(120, 80, 60, ${0.03 + Math.random() * 0.04})`;
    ctx.fillRect(Math.random() * width, Math.random() * height, 1 + Math.random() * 10, 1);
  }
  ctx.drawImage(shot, pad, pad, photoW, photoH);

  const say = sentence.trim() || "a small warm island";
  ctx.fillStyle = "#4a3040";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 48;
  ctx.font = `italic ${size}px "Cormorant Garamond", Palatino, Georgia, serif`;
  while (size > 22 && ctx.measureText(say).width > photoW * 0.92) {
    size -= 2;
    ctx.font = `italic ${size}px "Cormorant Garamond", Palatino, Georgia, serif`;
  }
  ctx.fillText(say, width / 2, pad + photoH + (height - pad - photoH) / 2, photoW * 0.92);

  const blob = await new Promise<Blob | null>((resolve) => card.toBlob(resolve, "image/png"));
  if (blob) {
    const name =
      (say
        .normalize("NFKD")
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || "warm-island") + ".png";
    const file = new File([blob], name.toLowerCase(), { type: "image/png" });
    const coarse = window.matchMedia("(pointer:coarse)").matches;
    if (coarse && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return card;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return card;
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 20000);
  }
  return card;
}

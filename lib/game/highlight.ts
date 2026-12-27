import type { Card } from "../scoring/types";
import { STATS, STAT_LABELS } from "../scoring/constants";
// Render from the same locally composited artwork. No portraits leave the device.
export async function highlight(c: Card, src: string, tone: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;
  const g = canvas.getContext("2d")!;
  function draw(t: number) {
    const progress = Math.min(1, t / 1.6),
      fade = 1 - (1 - progress) ** 3;
    const bg = g.createRadialGradient(360, 500, 0, 360, 600, 800);
    bg.addColorStop(0, tone);
    bg.addColorStop(1, "#070a18");
    g.fillStyle = bg;
    g.fillRect(0, 0, 720, 1280);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = i % 3 ? "#ffffff60" : "#ffe14a";
      g.fillRect((i * 133) % 720, (i * 73 + t * 90) % 1280, 4, 8);
    }
    g.textAlign = "center";
    g.fillStyle = "#fff";
    g.font = "900 38px Arial";
    g.fillText("COMMIT XI   /   PLAYER REVEAL", 360, 99, 624);
    g.save();
    g.translate(360, 550);
    g.scale(0.03 + 0.97 * fade, 0.7 + 0.3 * fade);
    g.rotate((1 - fade) * 0.6 + 0.022 * Math.sin(t * 3));
    const w = (756 * img.width) / img.height;
    g.drawImage(img, -w / 2, -378, w, 756);
    g.restore();
    g.font = "bold 42px Arial";
    g.fillText("@" + c.login, 360, 991, 620);
    STATS.forEach((k, i) => {
      const x = 85 + i * 110;
      g.font = "bold 17px Arial";
      g.fillText(STAT_LABELS[k], x, 1070, 100);
      g.font = "900 46px Arial";
      g.fillText(String(Math.round(c.stats[k] * fade)), x, 1128);
    });
    g.font = "bold 25px Arial";
    g.fillText("commitxi.vercel.app", 360, 1225);
  }
  function save(url: string, ext: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = c.login + "-highlight." + ext;
    a.click();
  }
  const type =
    typeof MediaRecorder !== "undefined" &&
    ["video/mp4", "video/webm;codecs=vp8", "video/webm"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );
  if (!type || !canvas.captureStream) {
    draw(2);
    save(canvas.toDataURL(), "png");
    return "Video unavailable. Saved a vertical PNG.";
  }
  const stream = canvas.captureStream(30);
  try {
    const rec = new MediaRecorder(stream, {
      mimeType: type,
      videoBitsPerSecond: 4500000,
    });
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    await new Promise<void>((resolve, reject) => {
      rec.onstop = () => resolve();
      rec.onerror = () => reject(Error("Recording failed"));
      const start = performance.now();
      rec.start();
      function render() {
        const t = (performance.now() - start) / 1000;
        draw(t);
        if (t < 5) requestAnimationFrame(render);
        else if (rec.state !== "inactive") rec.stop();
      }
      render();
    });
    const url = URL.createObjectURL(new Blob(parts, { type }));
    save(url, type.includes("mp4") ? "mp4" : "webm");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return "Highlight saved.";
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
}

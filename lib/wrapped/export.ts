import { paint, type Art } from "./art";
import { chapters, seconds, type Season } from "./season";
export type Format = "video" | "slides" | "poster" | "slide";
export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function download(
  format: Format,
  index: number,
  s: Season,
  art: Art,
  signal: AbortSignal,
  update: (p: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = format === "video" ? 720 : 1080;
  canvas.height = format === "video" ? 1280 : 1920;
  const g = canvas.getContext("2d", { alpha: false })!;
  const base =
    "commit-xi-" +
    s.card.login +
    "-" +
    s.title.replaceAll(" ", "-").toLowerCase();
  const image = (i: number) => {
    paint(g, s, art, i, 2.5);
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) =>
        b ? resolve(b) : reject(Error("Image export failed.")),
      ),
    );
  };
  if (format === "slides") {
    const { zipSync } = await import("fflate");
    const files: Record<string, Uint8Array> = {};
    for (let i = 0; i < chapters.length; i++) {
      signal.throwIfAborted();
      files[i + 1 + "-" + chapters[i] + ".png"] = new Uint8Array(
        await (await image(i)).arrayBuffer(),
      );
      update(Math.round(((i + 1) * 100) / chapters.length));
    }
    signal.throwIfAborted();
    const bytes = zipSync(files, { level: 0 });
    return save(
      new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
      base + ".zip",
    );
  }
  if (format !== "video") {
    const i = format === "poster" ? chapters.length - 1 : index;
    const png = await image(i);
    signal.throwIfAborted();
    return save(png, base + "-" + chapters[i] + ".png");
  }
  const mime =
    typeof MediaRecorder !== "undefined" &&
    [
      "video/mp4;codecs=avc1.42E01F",
      "video/mp4",
      "video/webm;codecs=vp8",
      "video/webm",
    ].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime || !canvas.captureStream)
    throw Error(
      "This browser cannot record video. Try Chrome or Safari, or download the slides.",
    );
  const stream = canvas.captureStream(30),
    parts: Blob[] = [];
  let raf = 0;
  const hidden = () => {
    if (document.hidden) cancel();
  };
  let cancel = () => {};
  try {
    const rec = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 4900000,
    });
    await new Promise<void>((resolve, reject) => {
      cancel = () => {
        reject(Error("Video stopped. Keep this tab visible while recording."));
        if (rec.state !== "inactive") rec.stop();
      };
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      rec.onstop = () => resolve();
      rec.onerror = () =>
        reject(Error("Video recording failed. Try a different browser."));
      signal.addEventListener("abort", cancel, { once: true });
      document.addEventListener("visibilitychange", hidden);
      const duration = seconds * chapters.length;
      paint(g, s, art, 0, 0);
      rec.start();
      const start = performance.now();
      function frame() {
        const t = (performance.now() - start) / 1000;
        if (t >= duration) {
          if (rec.state !== "inactive") rec.stop();
          return;
        }
        paint(g, s, art, Math.floor(t / seconds), t % seconds);
        update(Math.floor((100 * t) / duration));
        raf = requestAnimationFrame(frame);
      }
      frame();
    });
    signal.throwIfAborted();
    if (!parts.length)
      throw Error("No video recorded. Try downloading the slides.");
    save(
      new Blob(parts, { type: mime }),
      base + (mime.startsWith("video/mp4") ? ".mp4" : ".webm"),
    );
  } finally {
    cancelAnimationFrame(raf);
    document.removeEventListener("visibilitychange", hidden);
    signal.removeEventListener("abort", cancel);
    stream.getTracks().forEach((t) => t.stop());
  }
}

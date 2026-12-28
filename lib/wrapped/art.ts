import { type Season, chapters, pretty, seconds } from "./season";
const night = "#0b0b28",
  lime = "#cdff39",
  pink = "#ff91db",
  cream = "#fffbe9",
  blue = "#4023e6",
  orange = "#ff5c33";
const themes = [
  [lime, night, blue],
  [blue, cream, lime],
  [pink, night, blue],
  [night, lime, pink],
  [orange, night, cream],
  [blue, cream, pink],
  ["#17102e", "#ffda69", cream],
  [lime, night, blue],
];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => 1 - (1 - clamp(n)) ** 4;
export async function artwork(s: Season) {
  const load = async (url: string) => {
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
      return img;
    } catch {
      return null;
    }
  };
  const style = getComputedStyle(document.documentElement);
  const face = style.getPropertyValue("--font-bebas").trim() || "Impact";
  const sans = style.getPropertyValue("--font-inter").trim() || "Arial";
  const award = s.awards[0]?.id;
  const [ball, cup] = await Promise.all([
    load("/awards/ball.webp"),
    award === "golden_boot" || award === "ballon_dor"
      ? load("/awards/still/" + award + ".png")
      : null,
    document.fonts.load("128px " + face),
    document.fonts.load("800 32px " + sans),
  ]);
  return { ball, cup, face, sans };
}
export type Art = Awaited<ReturnType<typeof artwork>>;

// The viewer, all PNGs and video frames use the same 720 × 1280 artboard.
export function paint(
  g: CanvasRenderingContext2D,
  s: Season,
  art: Art,
  i: number,
  time: number,
) {
  const { card, stats } = s;
  const [bg, ink, accent] = themes[i];
  const t = ease(time / 0.85),
    rise = ease((time - 0.15) / 0.95);
  const n = (v: number) => pretty(Math.round(v * rise));
  g.save();
  g.scale(g.canvas.width / 720, g.canvas.height / 1280);
  function box(x: number, y: number, w: number, h: number, c: string, r = 0) {
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function words(
    label: string,
    y: number,
    size: number,
    c = ink,
    x = 360,
    max = 620,
    bold = false,
  ) {
    g.fillStyle = c;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font =
      (bold ? "800 " : "") +
      size +
      "px " +
      (bold ? art.sans : art.face) +
      ", sans-serif";
    g.fillText(label, x, y, max);
  }
  function ring(x: number, y: number, r: number, col: string, w: number) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  }
  function football(x: number, y: number, d: number) {
    g.save();
    g.translate(x, y);
    g.rotate(time * 0.34);
    if (art.ball) {
      const f = Math.floor(time * 23) % 126;
      g.drawImage(
        art.ball,
        (f % 12) * 160,
        Math.floor(f / 12) * 160,
        160,
        160,
        -d / 2,
        -d / 2,
        d,
        d,
      );
    } else {
      ring(0, 0, d * 0.25, cream, d * 0.45);
      ring(0, 0, d * 0.14, night, d * 0.26);
    }
    g.restore();
  }
  function pill(label: string, y: number, color = ink) {
    box(73, y - 36, 574, 72, color, 36);
    words(label, y, 30, bg, 360, 528, true);
  }
  function rays(x: number, y: number, r: number, spokes = 24) {
    g.save();
    g.translate(x, y);
    g.rotate(time * 0.22);
    g.fillStyle = accent;
    for (let j = 0; j < spokes; j++) {
      g.rotate((2 * Math.PI) / spokes);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo((-r / spokes) * 1.6, r);
      g.lineTo((r / spokes) * 1.6, r);
      g.fill();
    }
    g.restore();
  }
  function wheel(x: number, y: number, d: number) {
    for (let j = 0; j < 10; j++)
      ring(x, y, d * (0.5 + j * 0.065), accent, 5 + j * 1.5);
    football(x, y, d);
  }
  box(0, 0, 720, 1280, bg);
  g.save();
  g.translate(0, 74 * (1 - t));
  if (i === 0) {
    words("YOUR SEASON", 227, 125);
    words("WRAPPED", 375, 201);
    g.save();
    g.beginPath();
    g.rect(0, 476, 720, 521);
    g.clip();
    g.translate(360, 737);
    g.rotate(-0.32);
    for (let j = -5; j <= 5; j++) box(-590, j * 44 - 12, 1180, 22, accent);
    g.restore();
    rays(360, 740, 261 * t, 22);
    football(360, 735 + Math.sin(time * 3) * 14, 493 * t);
    pill("@" + card.login, 1063);
    words(s.range, 1149, 28, ink, 360, 648, true);
  } else if (i === 1) {
    words("You showed up.", 221, 91);
    words(n(stats.total), 436, 282, accent);
    words(stats.total === 1 ? "CONTRIBUTION" : "CONTRIBUTIONS", 604, 75);
    // The cells follow the selected calendar from left to right.
    const cols = 23;
    const rows = Math.ceil(s.calendar.length / cols);
    const side = Math.min(26, 354 / rows);
    s.calendar.forEach(([, v], j) => {
      const x = 360 + ((j % cols) - cols / 2) * side,
        y = 831 + (Math.floor(j / cols) - rows / 2) * side;
      const h = clamp(time * 2 - (j / s.calendar.length) * 1.45);
      box(
        x,
        y,
        (side - 3) * h,
        (side - 3) * h,
        v === 0
          ? "#ffffff33"
          : v >= stats.peak.count * 0.6
            ? lime
            : v >= stats.peak.count * 0.2
              ? "#9ee5ff"
              : pink,
        3,
      );
    });
    pill(s.activeDays, 1095, accent);
  } else if (i === 2) {
    words("YOUR MATCHDAY", 219, 85);
    words(
      s.tied ? "Level scores" : stats.total ? stats.day : "Off season",
      376,
      186,
      accent,
    );
    for (let j = 0; j < 7; j++) {
      const idx = (j + 1) % 7,
        v = stats.weekday[idx],
        h =
          ((334 * v) / Math.max(1, s.matchCount)) *
          ease((time - j * 0.09) / 0.88);
      const x = 98 + j * 87,
        col = v === s.matchCount && v > 0 ? accent : ink;
      box(x - 34, 906 - h, 68, h + 8, col, 18);
      words(stats.labels[idx].slice(0, 3), 961, 34, col, x, 75);
      if (v === s.matchCount && v > 0) football(x, 848 - h, 84);
    }
    pill(stats.total ? s.matchLabel : "Kick off your next season", 1098);
  } else if (i === 3) {
    words("UNBEATEN RUN", 223, 99);
    g.save();
    g.translate(360, 617);
    g.rotate(-0.24);
    g.scale(1, 0.72);
    for (let j = 0; j < 11; j++)
      ring(0, 0, 210 + j * 21 + Math.sin(time * 2 + j * 0.4) * 12, accent, 7);
    g.restore();
    box(103, 454, 514, 335, night, 145);
    words(n(stats.longest), 626, 299);
    const a = time * 1.82;
    football(360 + 285 * Math.cos(a), 617 + 238 * Math.sin(a - 0.35), 123);
    words(stats.longest === 1 ? "DAY" : "DAYS", 981, 125, cream);
    words("Your longest daily streak", 1107, 36, ink, 360, 604, true);
  } else if (i === 4) {
    words("YOUR BIGGEST GAME", 236, 94);
    g.save();
    g.beginPath();
    g.rect(0, 322, 720, 657);
    g.clip();
    g.translate(360, 647);
    g.rotate(time * 0.065 - 0.19);
    for (let j = -12; j <= 12; j++) {
      box(j * 48, -296, 4, 592, cream + "99");
      box(-740, j * 48, 1480, 4, cream + "99");
    }
    g.restore();
    rays(360, 637, 362 * t, 16);
    ring(360, 637, 144, ink, 280);
    words(n(stats.peak.count), 602, 205, cream, 360, 439);
    words(
      stats.peak.count === 1 ? "CONTRIBUTION" : "CONTRIBUTIONS",
      758,
      50,
      cream,
    );
    football(575, 817 + Math.sin(time * 3) * 14, 161);
    pill(stats.total ? s.peak : "Still warming up", 1086);
  } else if (i === 5) {
    words("SCOUT REPORT", 211, 101);
    words("Current rating", 310, 32, accent, 360, 595, true);
    g.save();
    g.translate(360, 598);
    g.rotate(-0.07 + 0.057 * Math.sin(time * 2));
    g.fillStyle = accent;
    g.beginPath();
    g.moveTo(-101, -217);
    g.lineTo(-195, -170);
    g.lineTo(-310, -32);
    g.lineTo(-203, 45);
    g.lineTo(-177, 15);
    g.lineTo(-177, 208);
    g.lineTo(177, 208);
    g.lineTo(177, 15);
    g.lineTo(203, 45);
    g.lineTo(310, -32);
    g.lineTo(195, -170);
    g.lineTo(101, -217);
    g.quadraticCurveTo(0, -121, -101, -217);
    g.fill();
    words(card.position, -98, 64, night, 0);
    words(n(card.overall), 65, 230, night, 0);
    g.restore();
    Object.entries(card.stats).forEach(([k, v], j) => {
      words(k.toUpperCase(), 902, 35, accent, 90 + j * 108, 92);
      words(n(v), 966, 78, cream, 90 + j * 108, 92);
    });
    pill(card.topLanguage || card.archetype, 1100);
  } else if (i === 6) {
    words(s.awards.length ? "TROPHY NIGHT" : "NEXT TARGET", 223, 102);
    g.save();
    g.globalAlpha = 0.18;
    rays(360, 626, 550, 36);
    g.restore();
    if (art.cup) {
      const d = 556 * t;
      g.drawImage(
        art.cup,
        360 - d / 2,
        623 - d / 2 + Math.sin(time * 2) * 13,
        d,
        d,
      );
    } else if (s.awards.length) {
      g.save();
      g.translate(360, 611 + Math.cos(time * 2.5) * 15);
      g.scale(t, t);
      const metal = g.createLinearGradient(-240, 0, 240, 0);
      [
        "#a35818",
        "#fffaa3",
        "#f4ac34",
        "#fff8c3",
        "#c17612",
        "#ffdc6e",
      ].forEach((c, j) => metal.addColorStop(j / 5, c));
      g.fillStyle = metal;
      g.fill(
        new Path2D(
          "M-178 -220H178Q167 59 33 83L30 158L116 190V220H-116V190L-30 158L-33 83Q-167 59-178-220M-158 -174H-260Q-260 7-99 27V0Q-220-20-224-138H-158ZM158-174H260Q260 7 99 27V0Q220-20 224-138H158Z",
        ),
      );
      box(-140, 218, 280, 40, cream, 5);
      words("XI", -75, 139, night, 0);
      g.restore();
    } else wheel(360, 616, 272 * t);
    words(
      s.awards.length
        ? pretty(s.awards.length) +
            " CAREER " +
            (s.awards.length === 1 ? "TROPHY" : "TROPHIES")
        : "YOUR FIRST TROPHY",
      987,
      82,
    );
    words(
      s.awards.length
        ? s.awards
            .slice(0, 2)
            .map((a) => a.title)
            .join(" · ")
        : "Keep building. The season is yours.",
      1090,
      32,
      cream,
      360,
      635,
      true,
    );
  } else {
    words("@" + card.login, 199, 46, ink, 360, 623, true);
    words("SEASON XI", 318, 146);
    box(48, 439, 624, 540, night, 36);
    words(n(stats.total), 595, 194, lime, 360, 550);
    words(stats.total === 1 ? "CONTRIBUTION" : "CONTRIBUTIONS", 716, 56, cream);
    [stats.active, stats.longest, stats.peak.count].forEach((v, j) => {
      words(pretty(v), 835, 92, pink, 163 + j * 197, 180);
      words(
        [
          stats.active === 1 ? "ACTIVE DAY" : "ACTIVE DAYS",
          "DAY STREAK",
          "BEST DAY",
        ][j],
        922,
        34,
        cream,
        163 + j * 197,
        183,
      );
    });
    football(609, 450, 154 * t);
    words(
      s.tied
        ? "A tie for top matchday."
        : stats.total
          ? stats.day + " was matchday."
          : "Ready for kickoff.",
      1056,
      42,
      ink,
      360,
      639,
      true,
    );
    words(s.range, 1141, 28, ink, 360, 639, true);
  }
  g.restore();
  box(48, 62, 128, 45, ink, 6);
  words("COMMIT XI", 87, 31, bg, 112, 113);
  words(chapters[i].toUpperCase(), 87, 29, ink, 367, 326);
  words(
    (i + 1).toString().padStart(2, "0") + " / 08",
    87,
    26,
    ink,
    609,
    130,
    true,
  );
  box(48, 1190, 624, 2, ink);
  words(
    i === 0 || i === 7 ? "commitxi.vercel.app" : "@" + card.login,
    1232,
    23,
    ink,
    215,
    333,
    true,
  );
  words(s.title, 1232, 24, ink, 551, 245, true);
  if (time > seconds - 0.23 && i < chapters.length - 1) {
    g.translate(360, 640);
    g.rotate(-0.25);
    box(
      -650,
      825 - 1800 * clamp((time - seconds + 0.23) / 0.23),
      1300,
      1860,
      themes[i + 1][0],
    );
  }
  g.restore();
}

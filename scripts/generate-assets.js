/**
 * PakiGPA asset generator v3 — "Rising Crescent" mark.
 *
 * Design: bold white crescent cradling a glowing mint star over the
 * brand's indigo→violet diagonal gradient with radial highlight, deep
 * anchor and soft mint corner glow. The crescent+star reads instantly as
 * Pakistan; the star's upward glow carries the "rising GPA" story.
 * Rendered with 3x supersampling for clean anti-aliased edges.
 *
 * Run: node scripts/generate-assets.js
 * Outputs: icon.png, adaptive-icon.png, splash-icon.png, favicon.png
 */
const { deflateSync } = require('zlib');
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'assets', 'images');
fs.mkdirSync(OUT_DIR, { recursive: true });

/* ------------------------------------------------------------------ */
/* Minimal PNG encoder (RGBA, 8-bit)                                   */
/* ------------------------------------------------------------------ */

function encodePng(width, height, rgba) {
  // PNG Sub filter (type 1): each byte is the bytewise difference from the
  // byte 4 positions earlier in the same row (first pixel of row = raw).
  // The decoder reverses this — writing raw data under a filter-1 tag
  // produces garbage, which is exactly what the earlier build did.
  const bpp = 4;
  const stride = width * bpp;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 1; // filter type: Sub
    const rowStart = y * stride;
    const outStart = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bpp ? rgba[rowStart + x - bpp] : 0;
      raw[outStart + x] = (rgba[rowStart + x] - left) & 0xff;
    }
  }
  const idat = deflateSync(raw, { level: 9 });
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/* ------------------------------------------------------------------ */
/* Colors                                                              */
/* ------------------------------------------------------------------ */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const mix = (c1, c2, t) => [
  Math.round(lerp(c1[0], c2[0], t)),
  Math.round(lerp(c1[1], c2[1], t)),
  Math.round(lerp(c1[2], c2[2], t)),
];

const INDIGO = [0x4f, 0x46, 0xe5];
const VIOLET = [0x6d, 0x28, 0xd9];
const MINT = [0x2d, 0xd4, 0xbf];
const WHITE = [0xff, 0xff, 0xff];
const DEEP = [0x30, 0x28, 0xa8];
const SHADOW = [0x1c, 0x18, 0x4e];

/* ------------------------------------------------------------------ */
/* Mark geometry (normalized 0..1, y down)                             */
/* ------------------------------------------------------------------ */

// Crescent = inside outer circle, outside subtracted circle.
const C1 = { x: 0.5, y: 0.5, r: 0.32 };
const C2 = { x: 0.62, y: 0.42, r: 0.28 };

// Five-pointed star floating in the crescent's hollow.
const STAR = { x: 0.645, y: 0.4, rOuter: 0.12, rInner: 0.052, pointUp: true };

const STAR_VERTICES = (() => {
  const pts = [];
  const rot = STAR.pointUp ? -Math.PI / 2 : 0;
  for (let k = 0; k < 10; k += 1) {
    const angle = rot + (k * Math.PI) / 5;
    const r = k % 2 === 0 ? STAR.rOuter : STAR.rInner;
    pts.push({ x: STAR.x + r * Math.cos(angle), y: STAR.y + r * Math.sin(angle) });
  }
  return pts;
})();

function inCircle(x, y, c) {
  return (x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r;
}

/** Even-odd ray-casting point-in-star. */
function inStar(x, y) {
  let inside = false;
  for (let i = 0, j = 9; i < 10; j = i, i += 1) {
    const xi = STAR_VERTICES[i].x;
    const yi = STAR_VERTICES[i].y;
    const xj = STAR_VERTICES[j].x;
    const yj = STAR_VERTICES[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Bounding-box pre-check for the star. */
const STAR_BBOX = (() => {
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const p of STAR_VERTICES) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY };
})();

/**
 * Coverage of the mark (crescent + star) at a normalized point, with the
 * optional coordinate transform used by the foreground variants.
 * Returns 0 (background), or 1..3 where >1 means "mark core".
 */
function markAt(xf, yf) {
  const x = (xf - 0.5) / 1 + 0.5; // transform hook (kept explicit)
  const y = (yf - 0.5) / 1 + 0.5;
  // drop shadow layer handled by caller via offsets
  if (inCircle(x, y, C1) && !inCircle(x, y, C2)) return 2; // crescent
  if (
    x >= STAR_BBOX.minX &&
    x <= STAR_BBOX.maxX &&
    y >= STAR_BBOX.minY &&
    y <= STAR_BBOX.maxY &&
    inStar(x, y)
  ) {
    return 3; // star
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/* Renderers                                                           */
/* ------------------------------------------------------------------ */

const SUB = 3; // 3x3 supersampling

function backgroundColorAt(nx, ny) {
  // Diagonal brand gradient indigo → violet
  let c = mix(INDIGO, VIOLET, clamp01((nx + ny) / 2));
  // Radial highlight upper-left for depth
  const dHL = Math.sqrt((nx - 0.22) ** 2 + (ny - 0.18) ** 2);
  c = mix(c, WHITE, clamp01(1 - dHL / 0.85) * 0.13);
  // Deep anchor lower-right
  const dDR = Math.sqrt((nx - 0.92) ** 2 + (ny - 0.95) ** 2);
  c = mix(c, DEEP, clamp01(1 - dDR / 0.7) * 0.28);
  // Mint corner glow lower-left (echoes the star)
  const dMint = Math.sqrt((nx - 0.08) ** 2 + (ny - 0.95) ** 2);
  c = mix(c, MINT, clamp01(1 - dMint / 0.42) * 0.16);
  return c;
}

function renderSquare(size, { roundedCorners, scale }) {
  const rgba = Buffer.alloc(size * size * 4);
  const corner = roundedCorners ? size * 0.18 : 0;

  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const idx = (py * size + px) * 4;
      const nx = px / size;
      const ny = py / size;

      // Rounded-corner alpha mask
      if (corner > 0) {
        const cx = Math.min(Math.max(px, corner), size - corner);
        const cy = Math.min(Math.max(py, corner), size - corner);
        const inside =
          (px >= corner && px < size - corner) ||
          (py >= corner && py < size - corner) ||
          (px - cx) ** 2 + (py - cy) ** 2 <= corner * corner;
        if (!inside) {
          rgba[idx + 3] = 0;
          continue;
        }
      }

      let c = backgroundColorAt(nx, ny);

      // Supersampled mark coverage
      let crescentHits = 0;
      let starHits = 0;
      let shadowHits = 0;
      for (let sy = 0; sy < SUB; sy += 1) {
        for (let sx = 0; sx < SUB; sx += 1) {
          const fx = (px + (sx + 0.5) / SUB) / size;
          const fy = (py + (sy + 0.5) / SUB) / size;
          // Transform into the (optionally scaled) mark space
          const mx = (fx - 0.5) / scale + 0.5;
          const my = (fy - 0.5) / scale + 0.5;
          const layer = markAt(mx, my);
          if (layer === 2) crescentHits += 1;
          else if (layer === 3) starHits += 1;
          // Drop shadow sample (mark offset down-right)
          const sl = markAt((fx - 0.008 - 0.5) / scale + 0.5, (fy - 0.012 - 0.5) / scale + 0.5);
          if (sl !== 0) shadowHits += 1;
        }
      }
      const total = SUB * SUB;

      // Soft drop shadow under the mark
      if (shadowHits > 0 && crescentHits + starHits < total) {
        c = mix(c, SHADOW, 0.22 * (shadowHits / total));
      }

      if (crescentHits > 0) {
        const cov = crescentHits / total;
        // Crescent body: white with a subtle inner-edge shading for depth.
        // Sample the shading at the pixel center.
        const mx = (nx - 0.5) / scale + 0.5;
        const my = (ny - 0.5) / scale + 0.5;
        const dInner = Math.sqrt((mx - C2.x) ** 2 + (my - C2.y) ** 2) - C2.r;
        const innerShade = clamp01(1 - dInner / 0.07) * 0.14; // darker near hole edge
        const dOuter = C1.r - Math.sqrt((mx - C1.x) ** 2 + (my - C1.y) ** 2);
        const edgeLight = clamp01(1 - dOuter / 0.05) * 0.06; // faint rim light
        let body = mix(WHITE, SHADOW, innerShade);
        body = mix(body, WHITE, edgeLight);
        c = mix(c, body, cov);
      }

      if (starHits > 0) {
        const cov = starHits / total;
        c = mix(c, WHITE, cov * 0.15); // warm white core
        c = mix(c, MINT, cov * 0.9); // mint star body
      } else {
        // Star halo: radial mint glow around the star (outside the star)
        const mx = (nx - 0.5) / scale + 0.5;
        const my = (ny - 0.5) / scale + 0.5;
        const dStar = Math.sqrt((mx - STAR.x) ** 2 + (my - STAR.y) ** 2);
        const halo = clamp01(1 - (dStar - STAR.rOuter) / 0.09) * 0.3;
        if (halo > 0.01) {
          c = mix(c, MINT, halo * 0.5);
        }
      }

      rgba[idx] = c[0];
      rgba[idx + 1] = c[1];
      rgba[idx + 2] = c[2];
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

function renderForeground(size, { safeScale }) {
  // Transparent background, crescent + star + halo only (adaptive/splash)
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const idx = (py * size + px) * 4;
      let crescentHits = 0;
      let starHits = 0;
      for (let sy = 0; sy < SUB; sy += 1) {
        for (let sx = 0; sx < SUB; sx += 1) {
          const fx = (px + (sx + 0.5) / SUB) / size;
          const fy = (py + (sy + 0.5) / SUB) / size;
          const mx = (fx - 0.5) / safeScale + 0.5;
          const my = (fy - 0.5) / safeScale + 0.5;
          const layer = markAt(mx, my);
          if (layer === 2) crescentHits += 1;
          else if (layer === 3) starHits += 1;
        }
      }
      const total = SUB * SUB;
      const cov = Math.min(1, (crescentHits + starHits) / total);
      if (cov <= 0) continue;
      // White crescent, mint star: blend by dominant layer
      const starDominant = starHits >= crescentHits;
      const c = starDominant ? mix(WHITE, MINT, 0.85) : WHITE;
      rgba[idx] = c[0];
      rgba[idx + 1] = c[1];
      rgba[idx + 2] = c[2];
      rgba[idx + 3] = Math.round(cov * 255);
    }
  }
  return rgba;
}

/* ------------------------------------------------------------------ */
/* Outputs                                                             */
/* ------------------------------------------------------------------ */

// 1. Store icon: full-bleed gradient + mark (no transparency).
fs.writeFileSync(
  path.join(OUT_DIR, 'icon.png'),
  encodePng(1024, 1024, renderSquare(1024, { roundedCorners: false, scale: 1 })),
);

// 2. Android adaptive foreground: mark on transparent, scaled into the
//    safe zone (Android masks to a circle — keep mark within ~72%).
fs.writeFileSync(
  path.join(OUT_DIR, 'adaptive-icon.png'),
  encodePng(1024, 1024, renderForeground(1024, { safeScale: 0.78 })),
);

// 3. Splash icon: same foreground treatment.
fs.writeFileSync(
  path.join(OUT_DIR, 'splash-icon.png'),
  encodePng(512, 512, renderForeground(512, { safeScale: 0.8 })),
);

// 4. Favicon: rounded-corner mini version.
fs.writeFileSync(
  path.join(OUT_DIR, 'favicon.png'),
  encodePng(48, 48, renderSquare(48, { roundedCorners: true, scale: 1 })),
);

// 5. Play Store listing icon: exactly 512x512 (Console requirement).
fs.writeFileSync(
  path.join(OUT_DIR, '..', '..', 'store', 'store-icon-512.png'),
  encodePng(512, 512, renderSquare(512, { roundedCorners: false, scale: 1 })),
);

for (const f of ['icon.png', 'adaptive-icon.png', 'splash-icon.png', 'favicon.png']) {
  const p = path.join(OUT_DIR, f);
  console.log(f, fs.statSync(p).size, 'bytes');
}
console.log('Assets v3 "Rising Crescent" written to', OUT_DIR);

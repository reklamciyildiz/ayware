// The Android brand icon (docs/selim/logo-taslak/README.md): puts the square picture (BMP) in the middle of a canvas and
// continues its sides and top outward (edge clamp + blur that grows with distance); at the bottom the picture fades into the
// blue sky, nothing of the body is carried under it. A launcher mask of any size shows no frame. Usage: node store/icon-bleed.mjs in.bmp out.bmp canvas inner
import fs from "node:fs";

const [inPath, outPath, canvasArg, innerArg] = process.argv.slice(2);
const N = Number(canvasArg), P = Number(innerArg), off = (N - P) / 2;

function readBmp(buf) {
  const o = buf.readUInt32LE(10), w = buf.readInt32LE(18), hRaw = buf.readInt32LE(22), bpp = buf.readUInt16LE(28) / 8;
  const h = Math.abs(hRaw), stride = Math.ceil((w * bpp) / 4) * 4, px = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const row = hRaw > 0 ? h - 1 - y : y;
    for (let x = 0; x < w; x++) {
      const i = o + row * stride + x * bpp, j = (y * w + x) * 3;
      px[j] = buf[i + 2]; px[j + 1] = buf[i + 1]; px[j + 2] = buf[i];
    }
  }
  return { w, h, px };
}

const src = readBmp(fs.readFileSync(inPath));
if (src.w !== P || src.h !== P) throw new Error(`picture must be ${P}x${P}, is ${src.w}x${src.h}`);

// Edge clamp: every canvas pixel takes the nearest picture pixel
const clamp = (v) => Math.min(P - 1, Math.max(0, v));
const out = new Float32Array(N * N * 3);
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const s = (clamp(y - off) * P + clamp(x - off)) * 3, d = (y * N + x) * 3;
    out[d] = src.px[s]; out[d + 1] = src.px[s + 1]; out[d + 2] = src.px[s + 2];
  }

// Blur the clamped stripes (box blur, a few passes), then blend: sharp inside, more blurred the further out
function boxBlur(a, r) {
  const t = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < N; y++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let x = -r; x <= r; x++) sum += a[(y * N + Math.min(N - 1, Math.max(0, x))) * 3 + c];
        for (let x = 0; x < N; x++) {
          t[(y * N + x) * 3 + c] = sum / (2 * r + 1);
          sum += a[(y * N + Math.min(N - 1, x + r + 1)) * 3 + c] - a[(y * N + Math.max(0, x - r)) * 3 + c];
        }
      }
    for (let x = 0; x < N; x++)
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let y = -r; y <= r; y++) sum += t[(Math.min(N - 1, Math.max(0, y)) * N + x) * 3 + c];
        for (let y = 0; y < N; y++) {
          a[(y * N + x) * 3 + c] = sum / (2 * r + 1);
          sum += t[(Math.min(N - 1, y + r + 1) * N + x) * 3 + c] - t[(Math.max(0, y - r) * N + x) * 3 + c];
        }
      }
  }
  return a;
}
const blurred = boxBlur(Float32Array.from(out), Math.round(N / 60));

const res = Buffer.alloc(N * N * 3);
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const dx = Math.max(0, off - x, x - (off + P - 1)), dy = Math.max(0, off - y, y - (off + P - 1));
    const k = Math.min(1, Math.hypot(dx, dy) / (off * 0.5)); // 0 at the picture's edge, 1 halfway out
    const d = (y * N + x) * 3;
    for (let c = 0; c < 3; c++) res[d + c] = Math.round(out[d + c] * (1 - k) + blurred[d + c] * k);
  }

// The bottom (Selim, 9 December 2026: the body is not stretched downward, no hard cut, and none of its colours run
// under it either): the picture's last rows fade into the blue sky of its own bottom corners (a gradient from the left
// corner's colour to the right's), and below the picture there is only that sky.
const corner = (x0, x1) => {
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = P - Math.round(P / 8); y < P; y++)
    for (let x = x0; x < x1; x++, n++) for (let c = 0; c < 3; c++) sum[c] += src.px[(y * P + x) * 3 + c];
  return sum.map((v) => v / n);
};
const edge = Math.round(P / 30), left = corner(0, edge), right = corner(P - edge, P);
const smooth = (t) => t * t * (3 - 2 * t);
const bottom = off + P, F = Math.round(P / 10);
for (let y = bottom - F; y < N; y++)
  for (let x = 0; x < N; x++) {
    const d = (y * N + x) * 3, h = x / (N - 1);
    const s = y < bottom ? smooth((y - (bottom - F)) / F) : 1;
    for (let c = 0; c < 3; c++) res[d + c] = Math.round(res[d + c] * (1 - s) + (left[c] * (1 - h) + right[c] * h) * s);
  }

// 24-bit bottom-up BMP
const stride = Math.ceil((N * 3) / 4) * 4, size = 54 + stride * N, b = Buffer.alloc(size);
b.write("BM", 0); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14);
b.writeInt32LE(N, 18); b.writeInt32LE(N, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(stride * N, 34);
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const s = (y * N + x) * 3, d = 54 + (N - 1 - y) * stride + x * 3;
    b[d] = res[s + 2]; b[d + 1] = res[s + 1]; b[d + 2] = res[s];
  }
fs.writeFileSync(outPath, b);

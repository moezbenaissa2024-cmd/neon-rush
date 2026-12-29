// Erosion noise: water runs downhill and cuts gullies, small ones branch off big ones. Baked once into two repeating pictures: open ground, and walls where the rain runs straight down.
import { THREE } from './core.js';
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
export function erosion(size, wall) {
  const N = size, H = new Float32Array(N * N), S = new Float32Array(N * N);
  // smooth hills with their slope
  const hill = (u, v, P, s, o) => { const x = u * P, y = v * P, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10), da = 30 * f * f * (f * (f - 2) + 1), db = 30 * g * g * (g * (g - 2) + 1), h = (X, Y) => hash(mod(X, P), mod(Y, P), s), A = h(i, j), B = h(i + 1, j), C = h(i, j + 1), D = h(i + 1, j + 1), k = A - B - C + D; o[0] = A + (B - A) * a + (C - A) * b + k * a * b; o[1] = da * (B - A + k * b) * P; o[2] = db * (C - A + k * a) * P; };
  // stripes that follow the slope, blended between cells
  const gully = (u, v, P, dx, dy, s, o) => { const x = u * P, y = v * P, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; let w = 0, h = 0, e = 0; for (let m = -1; m < 2; m++) for (let n = -1; n < 2; n++) { const X = mod(i + m, P), Y = mod(j + n, P), px = f - m - hash(X, Y, s), py = g - n - hash(X, Y, s + 9), d = px * px + py * py, k = Math.exp(-d * 2.2), p = (px * -dy + py * dx) * 5.2; w += k; h += Math.cos(p) * k; e -= Math.sin(p) * k; } o[0] = h / w; o[1] = e / w; };
  const o = [0, 0, 0], q = [0, 0]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let h = 0, gx = 0, gy = 0, a = 1; for (let k = 0, P = 3; k < 4; k++, P *= 2, a *= .5) { hill(u, v, P, 11 + k, o); h += o[0] * a * .53; gx += o[1] * a * .53; gy += o[2] * a * .53; }
    let sx = gx * (wall ? .10 : .45), sy = wall ? -3 + gy * .10 : gy * .45, e = 0, amp = .5; const st = wall ? 1 : Math.min(1, Math.hypot(gx, gy) * .35); for (let k = 0, P = wall ? 10 : 7; k < 4; k++, P *= 2, amp *= .55) { const l = Math.hypot(sx, sy) + 1e-4, dx = sx / l, dy = sy / l; gully(u, v, P, dx, dy, 31 + k * 5, q); e += q[0] * amp * st; sx += -dy * q[1] * amp * l * 1.1; sy += dx * q[1] * amp * l * 1.1; }
    H[y * N + x] = h * (wall ? .25 : .75) + e * .32; S[y * N + x] = e; }
  const px = new Uint8Array(N * N * 4), c = (v) => Math.max(0, Math.min(255, Math.round(v * 255))); let lo = 1e9, hi = -1e9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); } const at = (x, y) => H[mod(y, N) * N + mod(x, N)], b = N / 26;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; px[i * 4] = c((H[i] - lo) / (hi - lo)); px[i * 4 + 1] = c(.5 - (at(x + 1, y) - at(x - 1, y)) * b * .5); px[i * 4 + 2] = c(.5 - (at(x, y + 1) - at(x, y - 1)) * b * .5); px[i * 4 + 3] = c(.5 - S[i] * .55); } // height, slope x, slope y, how much water runs here
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

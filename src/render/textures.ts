import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType, type Texture } from 'three';

/** Small seeded generator so every load looks the same. */
export function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Px = (x: number, y: number) => [number, number, number, number?];

const put = (a: Uint8Array, i: number, c: ReturnType<Px>) => { a[i] = c[0] * 255; a[i + 1] = c[1] * 255; a[i + 2] = c[2] * 255; a[i + 3] = (c[3] ?? 1) * 255; };
function data(w: number, h: number, f: Px, srgb = false): DataTexture {
  const a = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(a, (y * w + x) * 4, f(x, y));
  return texture(a, w, h, srgb);
}
/** Two maps of one surface: what they share, `at`, is worked out once for each point. */
function twin<T>(size: number, at: (x: number, y: number) => T, f: (p: T) => ReturnType<Px>, g: (p: T) => ReturnType<Px>): [DataTexture, DataTexture] {
  const a = new Uint8Array(size * size * 4), b = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, p = at(x, y); put(a, i, f(p)); put(b, i, g(p)); }
  return [texture(a, size, size), texture(b, size, size)];
}
function texture(a: Uint8Array<ArrayBuffer>, w: number, h: number, srgb = false): DataTexture {
  const t = new DataTexture(a, w, h, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}
const encode = (nx: number, ny: number): [number, number, number] => {
  const l = 1 / Math.sqrt(nx * nx + ny * ny + 1);
  return [nx * l * 0.5 + 0.5, ny * l * 0.5 + 0.5, l * 0.5 + 0.5];
};

/** Repeats a texture so that one tile covers `w`×`h` mm (UVs of our solids are in mm). */
export function tile<T extends Texture>(t: T, w: number, h = w, angle = 0): T {
  const c = t.clone() as T;
  c.repeat.set(1 / w, 1 / h); c.rotation = angle; c.needsUpdate = true;
  return c;
}
/** Maps a texture once over the square [-r, r]². */
export function centred<T extends Texture>(t: T, r: number): T {
  const c = t.clone() as T;
  c.repeat.set(0.5 / r, 0.5 / r); c.offset.set(0.5, 0.5); c.needsUpdate = true;
  return c;
}

/** Côtes de Genève: each stripe is a shallow curved cut, so it catches light from one side to the other. */
export function genevaNormal() {
  const W = 128, H = 256, r = rng(4);
  const line = Array.from({ length: H }, () => r() - 0.5);
  return data(W, H, (x, y) => {
    const u = (x + 0.5) / W;
    const bow = Math.round(y + 26 * Math.sin(u * Math.PI)); // arcs left by the turning tool
    const g = line[((bow % H) + H) % H]! + 0.5 * line[(((bow * 3) % H) + H) % H]!;
    const edge = u < 0.03 ? -0.35 : u > 0.97 ? 0.35 : 0;
    return encode((u - 0.5) * 0.34 + edge, g * 0.09);
  });
}

/** Perlage: overlapping rows of small circular grained spots. */
export function perlageMaps() {
  const S = 384, cells = 4, cell = S / cells, R = cell * 0.66, r = rng(9);
  const spots: [number, number, number][] = [];
  for (let j = -2; j < cells + 2; j++) for (let i = -2; i < cells + 2; i++) spots.push([(i + (j & 1 ? 0.5 : 0)) * cell, j * cell, 0]);
  const rings = Array.from({ length: 64 }, () => r() - 0.5);
  const at = (x: number, y: number) => {
    for (let k = spots.length - 1; k >= 0; k--) {
      const [sx, sy] = spots[k]!; const dx = x - sx, dy = y - sy; if (dx > R || dx < -R || dy > R || dy < -R) continue;
      const d = Math.sqrt(dx * dx + dy * dy); if (d < R) return { dx: dx / (d || 1), dy: dy / (d || 1), q: d / R };
    }
    return { dx: 1, dy: 0, q: 0 };
  };
  const [normal, aniso] = twin(S, at, (a) => {
    const g = rings[Math.floor(a.q * 40)]! * 0.22 + (a.q > 0.93 ? 0.3 : 0) + (a.q - 0.5) * 0.1;
    return encode(a.dx * g, a.dy * g);
  }, (a) => [-a.dy * 0.5 + 0.5, a.dx * 0.5 + 0.5, 0.35 + 0.65 * Math.min(1, a.q * 3)]);
  return { normal, aniso };
}

/** Circular graining around the part centre (wheels, ratchet, barrel). */
export function circularMaps() {
  const S = 512, r = rng(21);
  const rings = Array.from({ length: S }, () => r() - 0.5);
  const polar = (x: number, y: number) => { const dx = (x + 0.5) / S - 0.5, dy = (y + 0.5) / S - 0.5; const d = Math.sqrt(dx * dx + dy * dy) || 1e-6; return { cx: dx / d, cy: dy / d, d: d * 2 }; };
  const [normal, aniso] = twin(S, polar, (p) => { const g = rings[Math.floor(p.d * 230)]! * 0.1; return encode(p.cx * g, p.cy * g); }, (p) => [-p.cy * 0.5 + 0.5, p.cx * 0.5 + 0.5, Math.min(1, p.d * 6)]);
  return { normal, aniso };
}

/** Sunray brushing for the dial. */
export function sunrayMaps() {
  const S = 1024, r = rng(33);
  const rays = Array.from({ length: 2048 }, () => r() - 0.5);
  const polar = (x: number, y: number) => { const dx = (x + 0.5) / S - 0.5, dy = (y + 0.5) / S - 0.5; const d = Math.sqrt(dx * dx + dy * dy) || 1e-6; return { cx: dx / d, cy: dy / d, d, a: Math.atan2(dy, dx) }; };
  const [normal, aniso] = twin(S, polar, (p) => { const g = rays[Math.floor(((p.a / Math.PI + 1) / 2) * 2047)]! * 0.12; return encode(-p.cy * g, p.cx * g); }, (p) => [p.cx * 0.5 + 0.5, p.cy * 0.5 + 0.5, Math.min(1, p.d * 12)]);
  return { normal, aniso };
}

/** Straight brushing along u. */
export function brushedNormal() {
  const W = 256, H = 256, r = rng(7);
  const rows = Array.from({ length: H }, () => r() - 0.5);
  const seg = Array.from({ length: H * 8 }, () => r() - 0.5);
  return data(W, H, (x, y) => encode(0, (rows[y]! + 0.6 * seg[y * 8 + Math.floor(x / 32)]!) * 0.14));
}

/** Oiled oak for the bench top. */
export function woodMaps() {
  const W = 1024, H = 1024;
  const n = valueNoise(15);
  // The grain at every point, and one row more: the relief is the step from each row to the next.
  const T = new Float64Array(W * (H + 1)), F = new Float64Array(W * (H + 1)), seams = new Uint8Array(H + 1);
  for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    const plank = Math.floor(v * 4), pv = v * 4 - plank;
    const o = plank * 7.3;
    const warp = n(u * 2.2 + o, v * 7) * 1.6;
    const ring = Math.sin((v * 26 + warp * 3.2 + o * 3) * 2.2) * 0.5 + 0.5;
    const fine = n(u * 9 + o, v * 420) * 0.6 + n(u * 26, v * 900) * 0.4;
    seams[y] = pv < 0.006 || pv > 0.994 ? 1 : 0; F[y * W + x] = fine; T[y * W + x] = 0.5 * ring + 0.5 * fine + (n(plank * 9.1, 3.3) - 0.5) * 0.35;
  }
  const color = data(W, H, (x, y) => {
    const t = Math.min(1, Math.max(0, T[y * W + x]!)), k = seams[y] ? 0.3 : 1;
    return [(0.36 + 0.2 * t) * k, (0.225 + 0.145 * t) * k, (0.135 + 0.095 * t) * k];
  }, true);
  const normal = data(W, H, (x, y) => { const i = y * W + x; return encode(0, (F[i]! - F[i + W]!) * 0.5 + (seams[y]! - seams[y + 1]!) * 0.8); });
  return { color, normal };
}

/** Fine pebble of the rubber bench mat. */
export function matNormal() {
  const n = valueNoise(40), S = 256;
  const h = (x: number, y: number) => n(((x + S) % S) / 5, ((y + S) % S) / 5) + 0.5 * n(((x + S) % S) / 2.1, ((y + S) % S) / 2.1);
  return data(S, S, (x, y) => encode((h(x, y) - h(x + 1, y)) * 0.5, (h(x, y) - h(x, y + 1)) * 0.5));
}

function valueNoise(seed: number) {
  const r = rng(seed), P = Float64Array.from({ length: 4096 }, () => r());
  const at = (i: number, j: number) => P[((i * 73 + j * 1031) % 4096 + 4096) % 4096]!;
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
  };
}

/** Draws on a canvas and returns it as a colour texture. */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

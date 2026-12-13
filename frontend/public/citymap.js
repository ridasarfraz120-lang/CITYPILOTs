/* citymap.js v2 – realistic dynamic city map creator (NO search/game algorithms inside).
   API (unchanged):
     const G  = CityMap.generate({size:32, seed:"CMS-IDs", blk:5, water:22, dens:70, stops:5});
     const bg = CityMap.renderBase(G, cs, {night:false});
     CityMap.draw(ctx, G, bg, cs, timeMs, {path, trail, agent, prevAgent, frac, rival, delivered, heat, explored, cars:true});
     CityMap.stamp(ctx, G, cs, "Name (CMS) · ...", "extra line");
   Data for your algorithms: G.N, G.T[i] terrain, G.cost[i] (Infinity = blocked), G.start, G.stops[], G.stopAt[i],
     CityMap.neighbors(G,i), CityMap.setTerrain(G,i,type), CityMap.toJSON / fromJSON.  Cell index i = y*N + x.
   Extra layers for drawing only: G.Z (0 residential,1 downtown,2 park,3 forest), G.RC (0 none,1 street,2 avenue). */
(function (root) {
  // roundRect polyfill (Chrome < 99, Safari < 16, Firefox < 112)
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const a = Array.isArray(r) ? r : [r || 0]; const tl = a[0] || 0, tr = a.length > 1 ? a[1] || 0 : tl, br = a.length > 2 ? a[2] || 0 : tl, bl = a.length > 3 ? a[3] || 0 : tr;
      this.moveTo(x + tl, y); this.lineTo(x + w - tr, y); this.arcTo(x + w, y, x + w, y + tr, tr); this.lineTo(x + w, y + h - br); this.arcTo(x + w, y + h, x + w - br, y + h, br);
      this.lineTo(x + bl, y + h); this.arcTo(x, y + h, x, y + h - bl, bl); this.lineTo(x, y + tl); this.arcTo(x, y, x + tl, y, tl); this.closePath();
    };
  }
  const TYPES = ["Road", "Bridge", "Grass", "Sand", "Mud", "Water", "House", "Ford"];
  const COST  = [1, 1, 2, 3, 5, Infinity, Infinity, 8];   // edit to match your instance cost table
  const DIRS  = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hv = (a, c) => (Math.imul(a + 7, 73856093) ^ Math.imul(c + 3, 19349663)) >>> 0;
  function noise(R, N, sc) {
    const n = sc + 2, g = Array.from({ length: n * n }, R), o = new Float32Array(N * N), sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / N * sc, fy = y / N * sc, x0 = fx | 0, y0 = fy | 0, tx = sm(fx - x0), ty = sm(fy - y0);
      const a = g[y0 * n + x0], b = g[y0 * n + x0 + 1], c = g[(y0 + 1) * n + x0], d = g[(y0 + 1) * n + x0 + 1];
      o[y * N + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    } return o;
  }
  function fbm(R, N, sc) { const a = noise(R, N, sc), b = noise(R, N, sc * 2), c = noise(R, N, sc * 4), o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = a[i] * .55 + b[i] * .3 + c[i] * .15; return o; }

  function generate(o = {}) {
    const N = o.size || 32, seed = o.seed ?? "seed", blk = o.blk || 5, wl = (o.water ?? 22) / 100, dens = (o.dens ?? 70) / 100, K = o.stops || 5;
    const R = rng(hash(seed));
    const el = fbm(R, N, 2 + (N / 16 | 0)), zn = fbm(R, N, 3), pk = fbm(R, N, 5), fo = fbm(R, N, 4), mu = noise(R, N, 7);
    const T = new Uint8Array(N * N), Z = new Uint8Array(N * N), RC = new Uint8Array(N * N), wm = new Uint8Array(N * N);
    // --- irregular road grid: avenues every 3rd line, streets in between, random gaps for cul-de-sacs
    const vx = new Uint8Array(N), hy = new Uint8Array(N);
    const lay = a => { let p = 2 + (R() * blk | 0), k = 0; while (p < N - 2) { a[p] = k % 3 == 0 ? 2 : 1; p += Math.max(4, blk + (R() * 3 | 0) - 1); k++; } a[0] = a[N - 1] = 2; };
    lay(vx); lay(hy);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = vx[x], h = hy[y];
      if (v == 1 && hv(x, y / blk | 0) % 100 < 12) v = 0;
      if (h == 1 && hv(y, x / blk | 0) % 100 < 12) h = 0;
      RC[y * N + x] = Math.max(v, h);
    }
    // --- water: lakes from elevation noise + one meandering river
    if (wl > 0) {
      const thr = .26 + wl * .45; for (let i = 0; i < N * N; i++) if (el[i] < thr) wm[i] = 1;
      if (wl > .05) {
        const vert = R() < .5, c0 = N * (.25 + .5 * R()), amp = N * .13, f = .12 + R() * .1, ph = R() * 6, hw = wl > .3 ? 1.6 : .9;
        for (let t = 0; t < N; t++) { const cc = c0 + amp * Math.sin(t * f + ph) + (el[t * N + (c0 | 0)] - .5) * 6; for (let k = -2; k <= 2; k++) { const q = Math.round(cc) + k; if (Math.abs(q - cc) <= hw && q >= 0 && q < N) wm[vert ? t * N + q : q * N + t] = 1; } }
      }
    }
    const near = (x, y, A, r) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && A[Y * N + X] && (dx || dy)) return true; } return false; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, isR = RC[i] > 0;
      if (wm[i]) { T[i] = isR ? (RC[i] == 2 || hv(x, y) % 3 == 0 ? 1 : 5) : 5; continue; }
      if (isR) { T[i] = 0; continue; }
      const nw = near(x, y, wm, 1), nr = near(x, y, RC, 1), dz = Math.hypot(x - N / 2, y - N / 2) / (N / 2);
      let z = 0; if (zn[i] > .53 && dz < .75) z = 1; else if (pk[i] > .6) z = 2; else if (fo[i] > .57) z = 3;
      Z[i] = z;
      if (nw && hv(x, y) % 10 < 8) T[i] = 3;
      else if (z == 1) T[i] = R() < (nr ? .6 + .38 * dens : .5 + .3 * dens) ? 6 : 2;
      else if (z == 0) T[i] = (nr && R() < dens * .92) || (!nr && R() < dens * .22) ? 6 : (mu[i] > .66 ? 4 : 2);
      else T[i] = mu[i] > .8 ? 4 : 2;
    }
    const cost = Float32Array.from(T, t => COST[t]);
    const G = { N, T, Z, RC, cost, blk, seed, start: 0, stops: [], stopAt: new Int8Array(N * N).fill(-1) };
    // keep largest connected passable region so everything is reachable
    const comp = new Int32Array(N * N).fill(-1); let best = -1, bs = 0, cid = 0;
    for (let s = 0; s < N * N; s++) {
      if (comp[s] >= 0 || cost[s] === Infinity) continue;
      const q = [s]; comp[s] = cid; let h = 0;
      while (h < q.length) { const c = q[h++]; for (const n of neighbors(G, c)) if (comp[n] < 0) { comp[n] = cid; q.push(n); } }
      if (q.length > bs) { bs = q.length; best = cid; } cid++;
    }
    const pool = []; for (let i = 0; i < N * N; i++) if (comp[i] === best) pool.push(i);
    const roads = pool.filter(i => T[i] == 0), md = (a, b) => Math.abs(a % N - b % N) + Math.abs((a / N | 0) - (b / N | 0));
    G.start = roads.length ? roads[R() * roads.length | 0] : pool[0];
    for (let t = 0; G.stops.length < K && t < 5000; t++) {
      const c = pool[R() * pool.length | 0];
      if (md(c, G.start) < Math.max(3, N / 4 | 0) || !G.stops.every(s => md(s, c) >= 3)) continue;
      G.stops.push(c);
    }
    G.stops.forEach((s, j) => G.stopAt[s] = j);
    return G;
  }

  function neighbors(G, i) {
    const N = G.N, x = i % N, y = i / N | 0, out = [];
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const n = ny * N + nx; if (G.cost[n] !== Infinity) out.push(n); }
    return out;
  }
  function setTerrain(G, i, type) { G.T[i] = type; G.cost[i] = COST[type]; }
  function toJSON(G) { return { N: G.N, seed: G.seed, blk: G.blk, T: Array.from(G.T), Z: Array.from(G.Z || []), RC: Array.from(G.RC || []), start: G.start, stops: G.stops, cost: Array.from(G.cost, c => c === Infinity ? null : c) }; }
  function fromJSON(j) {
    const n = j.N * j.N, G = { N: j.N, seed: j.seed, blk: j.blk, T: Uint8Array.from(j.T), Z: j.Z && j.Z.length ? Uint8Array.from(j.Z) : new Uint8Array(n), RC: j.RC && j.RC.length ? Uint8Array.from(j.RC) : new Uint8Array(n),
      cost: Float32Array.from(j.cost, c => c === null ? Infinity : c), start: j.start, stops: j.stops, stopAt: new Int8Array(n).fill(-1) };
    G.stops.forEach((s, k) => G.stopAt[s] = k); return G;
  }

  // ================= rendering =================
  function renderBase(G, cs, opt = {}) {
    const N = G.N, night = !!opt.night, b = document.createElement("canvas"); b.width = b.height = N * cs; const x = b.getContext("2d");
    const T = G.T, Z = G.Z || new Uint8Array(N * N), RC = G.RC || new Uint8Array(N * N), W = [], wins = [];
    const at = (X, Y) => X < 0 || Y < 0 || X >= N || Y >= N ? -1 : T[Y * N + X];
    const isW = (X, Y) => { const t = at(X, Y); return t == 5 || t == 1; }, isR = (X, Y) => { const t = at(X, Y); return t == 0 || t == 1; };
    const rr = Math.round;
    // P1 – ground
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const i = Y * N + X, t = T[i], z = Z[i], v = (hv(X, Y) % 100) / 100, px = X * cs, py = Y * cs; let c = null;
      if (t == 2) c = z == 2 ? `hsl(106,44%,${45 + v * 7}%)` : z == 3 ? `hsl(126,34%,${31 + v * 6}%)` : z == 1 ? `hsl(100,8%,${55 + v * 6}%)` : `hsl(98,36%,${42 + v * 8}%)`;
      else if (t == 3) c = `hsl(44,52%,${72 + v * 8}%)`;
      else if (t == 4) c = `hsl(28,35%,${30 + v * 7}%)`;
      else if (t == 7) c = `hsl(192,62%,${60 + v * 8}%)`;                                  // FORD: shallow river crossing (passable, expensive)
      else if (t == 6) c = z == 1 ? `hsl(210,6%,${56 + v * 5}%)` : `hsl(98,34%,${42 + v * 7}%)`;
      if (c) { x.fillStyle = c; x.fillRect(px, py, cs + .6, cs + .6); }
      else if (t != 0) { x.fillStyle = "#cdbb8a"; x.fillRect(px, py, cs + .6, cs + .6); }
      if (t == 7) {                                                                          // ford: ripples + stepping stones
        x.strokeStyle = "rgba(255,255,255,.65)"; x.lineWidth = Math.max(1, cs * .06);
        for (let k = 0; k < 2; k++) { const yy = py + cs * (.3 + k * .38); x.beginPath(); x.moveTo(px + cs * .1, yy); x.quadraticCurveTo(px + cs * .3, yy - cs * .1, px + cs * .5, yy); x.quadraticCurveTo(px + cs * .7, yy + cs * .1, px + cs * .9, yy); x.stroke(); }
        x.fillStyle = "rgba(120,110,95,.85)"; for (let k = 0; k < 3; k++) { x.beginPath(); x.ellipse(px + cs * (.2 + .3 * k), py + cs * (.5 + .12 * ((v * (k + 5) * 13) % 1)), cs * .09, cs * .06, 0, 0, 7); x.fill(); }
      }
      if (t == 4) { x.fillStyle = "rgba(90,120,140,.55)"; for (let k = 0; k < 2; k++) { x.beginPath(); x.ellipse(px + cs * (.25 + .45 * ((v * (k + 3) * 7) % 1)), py + cs * (.3 + .4 * ((v * (k + 2) * 11) % 1)), cs * .17, cs * .08, 0, 0, 7); x.fill(); } }
    }
    // P2 – soft colour blotches so land does not look tiled
    const BR = rng(hash(G.seed + "b"));
    for (let k = 0; k < N * N / 4; k++) { const bx = BR() * N * cs, by = BR() * N * cs, r = cs * (1.2 + BR() * 2.2), g = x.createRadialGradient(bx, by, 0, bx, by, r), l = BR() < .5;
      g.addColorStop(0, l ? "rgba(255,255,200,.09)" : "rgba(10,40,10,.09)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(bx - r, by - r, r * 2, r * 2); }
    // P3 – roads
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const i = Y * N + X, t = T[i]; if (t != 0) continue; const px = X * cs, py = Y * cs, av = RC[i] == 2, v = (hv(X, Y) % 100) / 100;
      x.fillStyle = `hsl(220,8%,${(av ? 21 : 27) + v * 3}%)`; x.fillRect(px, py, cs + .6, cs + .6);
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => isR(X + dx, Y + dy)), rn = nb.filter(Boolean).length, sw = Math.max(1.5, cs * .13);
      x.fillStyle = "#b8bcc4"; if (!nb[0]) x.fillRect(px + cs - sw, py, sw, cs); if (!nb[1]) x.fillRect(px, py, sw, cs); if (!nb[2]) x.fillRect(px, py + cs - sw, cs, sw); if (!nb[3]) x.fillRect(px, py, cs, sw);
      const hz = nb[0] && nb[1] && !nb[2] && !nb[3] || rn == 2 && nb[0] && nb[1], vt = nb[2] && nb[3] && !nb[0] && !nb[1] || rn == 2 && nb[2] && nb[3];
      const lw = Math.max(1, cs * .07);
      if (av) { x.fillStyle = "#f2c94c"; if (hz) { x.fillRect(px, py + cs * .5 - lw * 1.3, cs, lw * .8); x.fillRect(px, py + cs * .5 + lw * .5, cs, lw * .8); } if (vt) { x.fillRect(px + cs * .5 - lw * 1.3, py, lw * .8, cs); x.fillRect(px + cs * .5 + lw * .5, py, lw * .8, cs); } }
      else { x.fillStyle = "rgba(255,255,255,.6)"; if (hz) x.fillRect(px + cs * .25, py + cs * .5 - lw / 2, cs * .5, lw); if (vt) x.fillRect(px + cs * .5 - lw / 2, py + cs * .25, lw, cs * .5); }
      // zebra crossings next to intersections
      x.fillStyle = "rgba(255,255,255,.8)";
      const isX = (a, c) => isR(a, c) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isR(a + dx, c + dy)).length >= 3;
      if (hz) { if (isX(X + 1, Y)) for (let k = 0; k < 4; k++) x.fillRect(px + cs * .8, py + cs * (.14 + k * .2), cs * .12, cs * .1); if (isX(X - 1, Y)) for (let k = 0; k < 4; k++) x.fillRect(px + cs * .08, py + cs * (.14 + k * .2), cs * .12, cs * .1); }
      if (vt) { if (isX(X, Y + 1)) for (let k = 0; k < 4; k++) x.fillRect(px + cs * (.14 + k * .2), py + cs * .8, cs * .1, cs * .12); if (isX(X, Y - 1)) for (let k = 0; k < 4; k++) x.fillRect(px + cs * (.14 + k * .2), py + cs * .08, cs * .1, cs * .12); }
    }
    // P4 – water with depth, shallow band, foam and rounded shore corners
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      if (!isW(X, Y)) continue; const px = X * cs, py = Y * cs; let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isW(X + dx, Y + dy)) n++;
      const d = n / 9, r = cs * .38, L = !isW(X - 1, Y), Rr = !isW(X + 1, Y), U = !isW(X, Y - 1), D = !isW(X, Y + 1);
      x.fillStyle = `hsl(207,${66 - 8 * d}%,${52 - 20 * d}%)`; x.beginPath(); x.roundRect(px, py, cs + (Rr ? 0 : .6), cs + (D ? 0 : .6), [L && U ? r : 0, Rr && U ? r : 0, Rr && D ? r : 0, L && D ? r : 0]); x.fill();
      x.fillStyle = "rgba(170,225,240,.45)"; const s = cs * .2; if (L) x.fillRect(px, py, s, cs); if (Rr) x.fillRect(px + cs - s, py, s, cs); if (U) x.fillRect(px, py, cs, s); if (D) x.fillRect(px, py + cs - s, cs, s);
      x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = Math.max(1, cs * .06); x.beginPath(); if (L) { x.moveTo(px, py); x.lineTo(px, py + cs); } if (Rr) { x.moveTo(px + cs, py); x.lineTo(px + cs, py + cs); } if (U) { x.moveTo(px, py); x.lineTo(px + cs, py); } if (D) { x.moveTo(px, py + cs); x.lineTo(px + cs, py + cs); } x.stroke();
      if (T[Y * N + X] == 5) W.push([px, py, (hv(X, Y) % 100) / 100]);
    }
    // P5 – bridges
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      if (T[Y * N + X] != 1) continue; const px = X * cs, py = Y * cs, h = isR(X - 1, Y) || isR(X + 1, Y), vv = isR(X, Y - 1) || isR(X, Y + 1), horiz = h && !(vv && !isW(X - 1, Y) && !isW(X + 1, Y));
      x.fillStyle = "rgba(0,30,60,.35)"; x.fillRect(px + cs * .1, py + cs * .18, cs * .9, cs * .9);
      const bw = cs * .78, o = (cs - bw) / 2;
      x.fillStyle = "#8d929c"; horiz ? x.fillRect(px, py + o, cs + .6, bw) : x.fillRect(px + o, py, bw, cs + .6);
      x.fillStyle = "#2c3038"; horiz ? x.fillRect(px, py + o + cs * .08, cs + .6, bw - cs * .16) : x.fillRect(px + o + cs * .08, py, bw - cs * .16, cs + .6);
      x.fillStyle = "#e5e7eb"; horiz ? (x.fillRect(px, py + o - 1, cs + .6, 2), x.fillRect(px, py + o + bw - 1, cs + .6, 2)) : (x.fillRect(px + o - 1, py, 2, cs + .6), x.fillRect(px + o + bw - 1, py, 2, cs + .6));
      x.fillStyle = "rgba(255,255,255,.55)"; horiz ? x.fillRect(px + cs * .25, py + cs * .5 - 1, cs * .5, 2) : x.fillRect(px + cs * .5 - 1, py + cs * .25, 2, cs * .5);
    }
    // P6 – structures in row order (trees and buildings, with oblique 3D look)
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const i = Y * N + X, t = T[i], z = Z[i], h = hv(X * 13, Y * 7), px = X * cs, py = Y * cs;
      if (t == 2 || t == 4 && z == 3) {
        const p = z == 3 ? .85 : z == 2 ? .5 : z == 1 ? .06 : .16, nT = z == 3 ? 2 : 1;
        for (let k = 0; k < nT; k++) { if ((hv(X + k * 5, Y * 3) % 100) / 100 > p) continue; const r = cs * (.2 + ((h >> (k * 3)) % 10) / 10 * .13), tx = px + cs * (.28 + ((h >> (2 + k)) % 5) * .11), ty = py + cs * (.4 + ((h >> (4 + k)) % 4) * .1);
          x.fillStyle = "rgba(0,0,0,.22)"; x.beginPath(); x.ellipse(tx + r * .5, ty + r * .9, r * 1.05, r * .5, 0, 0, 7); x.fill(); x.fillStyle = "#5b3d22"; x.fillRect(tx - r * .12, ty, r * .24, r * .9);
          const hue = 112 + (h % 24); for (const [dx, dy, s, l] of [[0, 0, 1, 27], [-.3, .15, .75, 31], [.3, .1, .75, 33], [0, -.3, .7, 38]]) { x.fillStyle = `hsl(${hue},42%,${l}%)`; x.beginPath(); x.arc(tx + dx * r, ty + dy * r - r * .3, r * s, 0, 7); x.fill(); } }
      } else if (t == 6) {
        const ins = cs * (.05 + (h % 3) * .035), fx = px + ins, fy = py + ins + cs * .08, fw = cs - 2 * ins, fh = cs - 2 * ins - cs * .08, dt = z == 1,
          hg = dt ? cs * (.22 + ((h >> 3) % 5) * .05) : cs * (.1 + ((h >> 3) % 3) * .04);
        x.fillStyle = "rgba(0,0,0,.28)"; x.beginPath(); x.moveTo(fx + fw, fy - hg + fh * .2); x.lineTo(fx + fw + hg * .9, fy + fh * .1 + hg * .35); x.lineTo(fx + fw + hg * .9, fy + fh + hg * .35); x.lineTo(fx + fw, fy + fh); x.closePath(); x.fill();
        x.fillRect(fx, fy + fh, fw + hg * .9, hg * .35);
        const hue = dt ? 205 + (h % 30) : [12, 35, 200, 350, 48, 160][h % 6], sat = dt ? 18 + (h % 14) : 38, lig = dt ? 46 + (h % 14) : 62;
        x.fillStyle = `hsl(${hue},${sat}%,${lig - 14}%)`; x.fillRect(fx, fy + fh - hg, fw, hg);
        if (cs >= 11 && hg > cs * .14) { const rows = Math.max(1, Math.floor(hg / (cs * .11))), cols = Math.max(1, Math.floor(fw / (cs * .2))); for (let a = 0; a < rows; a++) for (let c = 0; c < cols; c++) { const wx = fx + fw * (c + .3) / cols, wy = fy + fh - hg + hg * (a + .25) / rows, ww = fw / cols * .4, wh = hg / rows * .5, lit = (h >> (a + c)) % 3 != 0;
          if (night) { if (lit) wins.push([wx, wy, ww, wh]); } else { x.fillStyle = "rgba(200,230,255,.75)"; x.fillRect(wx, wy, ww, wh); } } }
        const ry = fy - hg; x.fillStyle = dt ? `hsl(${hue},${sat}%,${lig}%)` : `hsl(${h % 2 ? 12 : 215},${h % 2 ? 42 : 12}%,${h % 2 ? 42 : 36}%)`; x.fillRect(fx, ry, fw, fh);
        if (dt) { x.fillStyle = `hsl(${hue},${sat}%,${lig + 8}%)`; x.fillRect(fx + fw * .12, ry + fh * .12, fw * .76, fh * .76); x.fillStyle = "#555c66"; x.fillRect(fx + fw * .55, ry + fh * .5, fw * .22, fh * .2); }
        else { x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(fx, ry, fw, fh * .5); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(fx, ry + fh * .5 - 1, fw, 1.5); }
        x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = 1; x.strokeRect(fx + .5, ry + .5, fw - 1, fh - 1);
      }
    }
    // P7 – night: darken, then lit windows and street lamps
    if (night) {
      x.fillStyle = "rgba(8,14,46,.6)"; x.fillRect(0, 0, N * cs, N * cs); x.globalCompositeOperation = "lighter"; x.fillStyle = "#ffcf6e"; for (const w of wins) x.fillRect(w[0], w[1], w[2], w[3]);
      for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) { if (T[Y * N + X] != 0 || hv(X, Y) % 4) continue; const cx = (X + .5) * cs, cy = (Y + .5) * cs, g = x.createRadialGradient(cx, cy, 0, cx, cy, cs * 1.8); g.addColorStop(0, "rgba(255,200,110,.5)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx - cs * 2, cy - cs * 2, cs * 4, cs * 4); }
      x.globalCompositeOperation = "source-over";
    }
    b.water = W; b.night = night; return b;
  }

  // ---------- traffic: congestion that raises road cost + cars that queue behind each other ----------
  /* CityMap.setTraffic(G, level 0..1, phase=0): fills G.traffic[i] (0..1) on roads/bridges and sets
     G.cost[i] = base cost + round(3*traffic). level 0 restores base costs. Call again with a new level/phase
     (e.g. rush hour) and re-run your planner to replan. */
  function setTraffic(G, level, phase = 0) {
    const N = G.N, n = N * N;
    if (!G.baseCost) G.baseCost = Float32Array.from(G.T, t => COST[t]);
    if (!G._tn) { const R = rng(hash(G.seed + "traffic")); G._tn = fbm(R, N, 4); G._tn2 = fbm(R, N, 6); }
    G.traffic = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const base = G.baseCost[i]; if (G.T[i] > 1) { G.cost[i] = G.T[i] === 5 || G.T[i] === 6 ? Infinity : G.cost[i]; continue; }
      const w = .5 * G._tn[i] + .5 * (Math.sin(phase * 6.283 + G._tn2[i] * 6.283) * .5 + .5);
      const dz = Math.hypot(i % N - N / 2, (i / N | 0) - N / 2) / (N / 2), core = 1.25 - dz * .6, cls = (G.RC && G.RC[i] == 2) ? 1.15 : .8;
      G.traffic[i] = Math.max(0, Math.min(1, level * (.2 + w) * core * cls));
      G.cost[i] = base + Math.round(3 * G.traffic[i]);
    }
    G._c = null; G._level = level;
  }
  /* Set of cells currently occupied by (or about to be entered by) ambient cars – use it in your simulator for delays/collisions. */
  function carCells(G) { const s = new Set(); if (G._c) for (const c of G._c) { s.add(c.f); if (c.p > .5) s.add(c.t); } return s; }

  function stepCars(G, cs, now) {
    const N = G.N, lvl = G._level ?? .3;
    if (!G._c) {
      const rs = []; for (let i = 0; i < N * N; i++) if (G.T[i] <= 1) rs.push(i);
      const R = rng(hash(G.seed + "c")); G._R = R; G._lt = now; const cnt = Math.min(110, Math.max(8, Math.round(rs.length / 16 * (.5 + lvl * 2.5)))), used = new Set(), cars = [];
      for (let k = 0; cars.length < cnt && k < cnt * 30; k++) { const f = rs[R() * rs.length | 0]; if (used.has(f) || R() > .3 + (G.traffic ? G.traffic[f] : .3)) continue; used.add(f);
        cars.push({ f, t: f, pv: f, p: 1, col: ["#ef4444", "#f59e0b", "#e5e7eb", "#3b82f6", "#10b981", "#a855f7"][R() * 6 | 0], wait: 0 }); }
      G._c = cars;
    }
    const dt = Math.min(.1, (now - G._lt) / 1000); G._lt = now;
    const res = new Map(); for (const c of G._c) { res.set(c.f, c); res.set(c.t, c); }
    for (const c of G._c) {
      const tr = G.traffic ? G.traffic[c.t] : 0; c.slow = c.wait > 0;
      if (c.p < 1) { c.p = Math.min(1, c.p + dt * 2.4 * (1 - .65 * tr)); continue; }
      // arrived at c.t – choose next cell that no other car occupies/reserves (queue if blocked)
      const here = c.t, nb = neighbors(G, here).filter(n => G.T[n] <= 1), free = nb.filter(n => { const o = res.get(n); return !o || o === c; }), op = free.filter(n => n !== c.f), pool = op.length ? op : free;
      if (pool.length) { const nx = pool[G._R() * pool.length | 0]; if (res.get(c.t) === c) res.delete(c.f); c.pv = c.f; c.f = here; c.t = nx; c.p = 0; c.wait = 0; res.set(nx, c); res.set(here, c); }
      else { c.wait += dt; c.f = here; c.t = here; c.p = 1; }
    }
  }

  /* opts: path[], trail[], agent, prevAgent, frac(0..1), rival, delivered(bitmask), heat, explored(Set), cars, traffic(bool overlay) */
  function draw(ctx, G, bg, cs, now, o = {}) {
    const N = G.N, tm = now / 1000, C = i => [(i % N + .5) * cs, ((i / N | 0) + .5) * cs];
    ctx.drawImage(bg, 0, 0);
    ctx.fillStyle = "rgba(255,255,255,.28)";
    for (const [px, py, v] of bg.water) if (Math.sin(tm * 1.6 + px * .09 + py * .07 + v * 6) > .55) ctx.fillRect(px + cs * .15, py + cs * (.3 + .4 * v), cs * .5, Math.max(1, cs * .06));
    if (o.cars !== false) {
      stepCars(G, cs, now);
      for (const c of G._c) { const [a0, b0] = C(c.f), [a1, b1] = C(c.t), dx = a1 - a0, dy = b1 - b0, L = Math.hypot(dx, dy) || 1, a = a0 + dx * c.p - dy / L * cs * .15, b = b0 + dy * c.p + dx / L * cs * .15;
        ctx.save(); ctx.translate(a, b); ctx.rotate(Math.atan2(dy, dx)); ctx.fillStyle = c.col; ctx.beginPath(); ctx.roundRect(-cs * .18, -cs * .1, cs * .36, cs * .2, cs * .05); ctx.fill(); ctx.fillStyle = "rgba(20,30,50,.75)"; ctx.fillRect(-cs * .02, -cs * .07, cs * .1, cs * .14);
        if (c.slow) { ctx.fillStyle = "#ff2d2d"; ctx.fillRect(-cs * .2, -cs * .08, cs * .04, cs * .04); ctx.fillRect(-cs * .2, cs * .04, cs * .04, cs * .04); }
        if (bg.night) { ctx.fillStyle = "#fff3b0"; ctx.fillRect(cs * .16, -cs * .08, cs * .05, cs * .04); ctx.fillRect(cs * .16, cs * .04, cs * .05, cs * .04); } ctx.restore(); }
    }
    if (o.traffic && G.traffic) for (let i = 0; i < N * N; i++) { const t = G.traffic[i]; if (G.T[i] > 1 || t <= .02) continue; ctx.fillStyle = `hsla(${120 - 120 * t},90%,50%,.45)`; ctx.fillRect(i % N * cs + 1, (i / N | 0) * cs + 1, cs - 2, cs - 2); }
    if (o.heat) for (let i = 0; i < N * N; i++) { const c = G.cost[i]; if (c === Infinity) continue; ctx.fillStyle = `rgba(${c >= 4 ? 220 : c >= 3 ? 240 : c >= 2 ? 250 : 40},${c >= 4 ? 40 : c >= 3 ? 150 : c >= 2 ? 200 : 200},40,.38)`; ctx.fillRect(i % N * cs, (i / N | 0) * cs, cs, cs); }
    if (o.explored) { ctx.fillStyle = "rgba(120,90,255,.22)"; for (const i of o.explored) ctx.fillRect(i % N * cs + 1, (i / N | 0) * cs + 1, cs - 2, cs - 2); }
    ctx.lineJoin = ctx.lineCap = "round";
    if (o.trail && o.trail.length > 1) { ctx.strokeStyle = "rgba(34,211,238,.85)"; ctx.lineWidth = Math.max(2, cs * .22); ctx.beginPath(); o.trail.forEach((c, i) => { const [a, b] = C(c); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.stroke(); }
    if (o.path && o.path.length) { ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = Math.max(2, cs * .18); ctx.setLineDash([cs * .5, cs * .35]); ctx.lineDashOffset = -tm * 30; ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 6; ctx.beginPath(); o.path.forEach((c, i) => { const [a, b] = C(c); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0; }
    { const [a, b] = C(G.start); ctx.fillStyle = "#fff"; ctx.strokeStyle = "#111"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a, b, cs * .46, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#111"; ctx.font = `bold ${cs * .55}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("D", a, b + 1); }
    G.stops.forEach((s, j) => {
      const [a, b] = C(s), dn = (o.delivered || 0) >> j & 1, bob = dn ? 0 : Math.sin(tm * 3 + j) * cs * .08;
      ctx.fillStyle = dn ? "#16a34a" : "#ef4444"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(a, b - cs * .25 + bob, cs * .42, Math.PI * .85, Math.PI * .15); ctx.lineTo(a, b + cs * .5 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = `bold ${cs * .5}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(dn ? "✓" : j + 1, a, b - cs * .25 + bob + 1);
    });
    if (o.rival != null) { const [a, b] = C(o.rival), p = 1 + Math.sin(tm * 6) * .12; ctx.fillStyle = "rgba(239,68,68,.25)"; ctx.beginPath(); ctx.arc(a, b, cs * .75 * p, 0, 7); ctx.fill(); ctx.fillStyle = "#b91c1c"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a, b - cs * .45); ctx.lineTo(a + cs * .42, b + cs * .38); ctx.lineTo(a - cs * .42, b + cs * .38); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (o.agent != null) {
      const f = o.frac ?? 1, [a0, b0] = C(o.prevAgent ?? o.agent), [a1, b1] = C(o.agent), a = a0 + (a1 - a0) * f, b = b0 + (b1 - b0) * f, ang = Math.atan2(b1 - b0, a1 - a0 || 1e-6);
      ctx.save(); ctx.translate(a, b); ctx.rotate(a1 === a0 && b1 === b0 ? 0 : ang); ctx.shadowColor = "#22d3ee"; ctx.shadowBlur = 10; ctx.fillStyle = "#2563eb"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(-cs * .42, -cs * .28, cs * .84, cs * .56, cs * .12); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0; ctx.fillStyle = "#bae6fd"; ctx.fillRect(cs * .1, -cs * .2, cs * .22, cs * .4); ctx.restore();
    }
  }
  /* Required stamp strip (full names + CMS IDs). Canvas must be N*cs + 40 px tall. */
  function stamp(ctx, G, cs, text, extra = "") {
    const y = G.N * cs, w = G.N * cs; ctx.fillStyle = "#0b1220"; ctx.fillRect(0, y, w, 40); ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#e6ebf2"; ctx.font = "bold 12px system-ui"; ctx.fillText(text, 8, y + 13); ctx.fillStyle = "#93a1b5"; ctx.font = "11px system-ui"; ctx.fillText(extra, 8, y + 29);
  }

  root.CityMap = { TYPES, COST, DIRS, generate, neighbors, setTerrain, setTraffic, carCells, toJSON, fromJSON, renderBase, draw, stamp };
})(typeof window !== "undefined" ? window : globalThis);

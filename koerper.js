// Die 3D-Figur: Skelett, Körperform und Darstellung mit WebGL2.
// Der Körper besteht aus weich verschmolzenen Kapseln. Daraus entsteht beim Start ein Netz,
// das der Grafikchip in jeder Haltung wieder exakt an die verschmolzene Form anlegt.
// Maße in Metern. Körperachsen: x = links, y = oben, z = vorn.
(function (root) {
  'use strict';

  // ---------- Rechnen ----------
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    mix: (a, b, n) => [a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n, a[2] + (b[2] - a[2]) * n],
  };
  const Q = {
    mul: (a, b) => [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
    konj: (q) => [-q[0], -q[1], -q[2], q[3]],
    dreh: (q, v) => {
      const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]);
      return [v[0] + q[3] * tx + q[1] * tz - q[2] * ty, v[1] + q[3] * ty + q[2] * tx - q[0] * tz, v[2] + q[3] * tz + q[0] * ty - q[1] * tx];
    },
    achse: (a, grad) => { const h = grad * Math.PI / 360, s = Math.sin(h); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(h)]; },
    norm: (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
    mix: (a, b, n) => {
      const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
      return Q.norm([0, 1, 2, 3].map((i) => a[i] * (1 - n) + b[i] * s * n));
    },
    slerp: (a, b, n) => {
      let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1;
      if (c < 0) { c = -c; s = -1; }
      if (c > 0.9995) return Q.mix(a, b, n);
      const w = Math.acos(c), k = 1 / Math.sin(w), u = Math.sin((1 - n) * w) * k, v = Math.sin(n * w) * k * s;
      return [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v];
    },
    achsen: (x, y, z) => { // aus drei senkrechten Achsen
      const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2], t = m00 + m11 + m22;
      let q;
      if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
      else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
      else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
      else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]; }
      return Q.norm(q);
    },
    yz: (y, z) => { // y genau, z so nah wie möglich
      y = V.norm(y); z = V.sub(z, V.mul(y, V.dot(z, y)));
      if (V.len(z) < 1e-4) { z = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]; z = V.sub(z, V.mul(y, V.dot(z, y))); }
      z = V.norm(z);
      return Q.achsen(V.cross(y, z), y, z);
    },
  };

  // ---------- Skelett ----------
  const K = { BECKEN: 0, BAUCH: 1, BRUST: 2, HALS: 3, KOPF: 4, OA: 5, UA: 6, HA: 7, OB: 11, UB: 12, FU: 13 }; // rechts: Arm +3, Bein +3
  const ELTERN = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
  const MASS = { huefte: 0.092, bauch: 0.09, brust: 0.15, hals: 0.235, kopf: 0.08, schulter: [0.168, 0.176, -0.008], oberarm: 0.285, unterarm: 0.255, oberschenkel: 0.43, unterschenkel: 0.42 };

  function schulter(brustP, brustQ, seite, richtungWelt) {
    // Das Schulterblatt geht mit: beim Heben nach oben, beim Greifen nach vorn
    const d = Q.dreh(Q.konj(brustQ), V.norm(richtungWelt));
    const h = Math.max(0, d[1] + 0.25) / 1.25, v = Math.max(0, d[2]);
    const s = MASS.schulter;
    return V.add(brustP, Q.dreh(brustQ, [seite * (s[0] - 0.03 * h * h), s[1] + 0.05 * h * h, s[2] + 0.03 * v]));
  }

  // Zwei Knochen zu einem Ziel, mit Beugerichtung für Knie oder Ellbogen
  function zweiKnochen(a, ziel, l1, l2, pol) {
    let d = V.sub(ziel, a), l = V.len(d);
    const max = (l1 + l2) * 0.9985, min = Math.abs(l1 - l2) + 0.03;
    const n = V.norm(d); l = Math.min(max, Math.max(min, l));
    let p = V.sub(pol, V.mul(n, V.dot(pol, n)));
    if (V.len(p) < 1e-4) p = V.cross(n, [0.3, 0.5, 0.8]);
    p = V.norm(p);
    const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    return { mitte: V.add(a, V.add(V.mul(n, x), V.mul(p, h))), ende: V.add(a, V.mul(n, l)), pol: p };
  }

  const GLIEDER = [
    { arm: true, seite: 1, k: K.OA }, { arm: true, seite: -1, k: K.OA + 3 },
    { arm: false, seite: 1, k: K.OB }, { arm: false, seite: -1, k: K.OB + 3 }];

  function rumpf(s, kn) {
    kn[0] = { p: s.p, q: s.q };
    const ab = [[0, MASS.bauch, 0], [0, MASS.brust, 0], [0, MASS.hals, 0], [0, MASS.kopf, 0.006]];
    for (let i = 0; i < 4; i++) {
      const e = kn[i];
      kn[i + 1] = { p: V.add(e.p, Q.dreh(e.q, ab[i])), q: Q.mul(e.q, s.w[i]) };
    }
  }

  // Zustand (weltweite Ziele + Gelenkwinkel) -> Knochen
  function loese(s) {
    const kn = new Array(17);
    rumpf(s, kn);
    GLIEDER.forEach((g, i) => {
      const l = s.g[i], e = kn[g.arm ? 2 : 0];
      const l1 = g.arm ? MASS.oberarm : MASS.oberschenkel, l2 = g.arm ? MASS.unterarm : MASS.unterschenkel;
      // zuerst aus den Gelenkwinkeln
      const q1 = Q.mul(e.q, l.o), q2 = Q.mul(q1, l.u), q3 = Q.mul(q2, l.e);
      const r1 = Q.dreh(q1, [0, -l1, 0]), r2 = Q.dreh(q2, [0, -l2, 0]), r = V.add(r1, r2);
      const basis = g.arm ? schulter(e.p, e.q, g.seite, r) : V.add(e.p, Q.dreh(e.q, [g.seite * MASS.huefte, 0, 0]));
      let ziel = V.add(basis, r), qe = q3;
      // dann zum festen Punkt ziehen, wenn Hand oder Fuß aufliegt
      if (l.f > 0.001) { ziel = V.mix(ziel, l.p, l.f); qe = Q.mix(q3, l.q, l.f); }
      const a = g.arm ? schulter(e.p, e.q, g.seite, V.sub(ziel, basis)) : basis;
      const vorn = Q.dreh(q1, [0, 0, g.arm ? -1 : 1]);
      const ik = zweiKnochen(a, ziel, l1, l2, vorn);
      const z = g.arm ? V.mul(ik.pol, -1) : ik.pol;
      const o = Q.yz(V.sub(a, ik.mitte), z);
      const x = Q.dreh(o, [1, 0, 0]), yu = V.norm(V.sub(ik.mitte, ik.ende));
      const u = Q.yz(yu, V.cross(x, yu));
      kn[g.k] = { p: a, q: o }; kn[g.k + 1] = { p: ik.mitte, q: u }; kn[g.k + 2] = { p: ik.ende, q: qe };
    });
    return kn;
  }

  // ---------- Körperform ----------
  const KOPFGR = 1.08;
  // [Knochen, a, b, ra, rb, Weichheit, Schattenwurf]
  function bauForm() {
    const f = [];
    const g = (k, x) => (k === 4 ? (Array.isArray(x) ? x.map((v) => v * KOPFGR) : x * KOPFGR) : x);
    const r = (k, a, b, ra, rb, w = 0.02, s = 1) => f.push({ k, a: g(k, a), b: g(k, b), ra: g(k, ra), rb: g(k, rb), w, s });
    const paar = (k, a, b, ra, rb, w, s) => {
      const m = (v) => [-v[0], v[1], v[2]];
      r(k, a, b, ra, rb, w, s); r(k >= 5 ? k + 3 : k, m(a), m(b), ra, rb, w, s);
    };
    // Rumpf
    r(0, [-0.062, 0.035, 0.002], [0.062, 0.035, 0.002], 0.094, 0.094);
    paar(0, [0.066, -0.028, -0.042], [0.07, 0.01, -0.04], 0.074, 0.074);
    r(1, [-0.05, 0.035, 0.006], [0.05, 0.035, 0.006], 0.093, 0.093);
    r(1, [0, 0.0, 0.034], [0, 0.07, 0.034], 0.08, 0.078);
    r(2, [-0.06, 0.02, 0.0], [0.06, 0.02, 0.0], 0.092, 0.092);
    r(2, [-0.078, 0.105, -0.004], [0.076, 0.1, -0.004], 0.09, 0.09);
    paar(2, [0.07, 0.105, 0.052], [0.1, 0.13, 0.04], 0.05, 0.044);
    paar(2, [0.03, 0.172, -0.014], [0.138, 0.168, -0.01], 0.05, 0.038);
    paar(2, [0.02, 0.245, -0.018], [0.115, 0.186, -0.014], 0.04, 0.031);
    // Hals und Kopf
    r(3, [0, -0.03, -0.006], [0, 0.1, 0.004], 0.05, 0.046, 0.014);
    r(4, [0, 0.128, -0.022], [0, 0.132, 0.014], 0.083, 0.081, 0.014);
    r(4, [0, 0.082, 0.028], [0, 0.026, 0.052], 0.057, 0.034, 0.01);
    paar(4, [0.026, 0.06, 0.026], [0.03, 0.085, 0.045], 0.036, 0.034, 0.012, 0);
    r(4, [0, 0.107, 0.093], [0, 0.073, 0.106], 0.0075, 0.0125, 0.005, 0);
    paar(4, [0.083, 0.108, -0.01], [0.081, 0.078, -0.003], 0.0165, 0.0095, 0.004, 0);
    // Arme
    paar(5, [-0.004, -0.004, 0], [0, -0.1, 0], 0.045, 0.043);
    paar(5, [0, -0.1, 0.002], [0, -0.275, 0], 0.042, 0.033);
    paar(6, [0, -0.01, 0], [0, -0.085, 0.002], 0.033, 0.0345);
    paar(6, [0, -0.085, 0.002], [0, -0.245, 0], 0.0335, 0.0235);
    // Hände: Finger nach unten, Handfläche nach hinten (-z), Daumen zur Körpermitte
    paar(7, [-0.017, -0.018, 0], [-0.024, -0.082, 0], 0.0165, 0.0135, 0.008);
    paar(7, [0.015, -0.018, 0], [0.022, -0.078, 0], 0.016, 0.0125, 0.008);
    paar(7, [0, -0.02, 0.001], [0, -0.08, 0.001], 0.0165, 0.013, 0.008, 0);
    [[-0.03, -0.088, 0.068, 0.0095], [-0.0095, -0.092, 0.077, 0.0098], [0.011, -0.09, 0.07, 0.0095], [0.0295, -0.083, 0.054, 0.0085]].forEach(([x, y, l, d]) => {
      paar(7, [x, y, 0], [x * 1.12, y - l * 0.55, -0.005], d, d * 0.94, 0.0035, 0);
      paar(7, [x * 1.12, y - l * 0.55, -0.005], [x * 1.13, y - l, -0.018], d * 0.94, d * 0.78, 0.0035, 0);
    });
    paar(7, [-0.022, -0.022, -0.006], [-0.046, -0.058, -0.014], 0.0155, 0.0115, 0.006, 0);
    paar(7, [-0.046, -0.058, -0.014], [-0.057, -0.092, -0.017], 0.0115, 0.0085, 0.004, 0);
    // Beine
    paar(11, [0, -0.02, 0.002], [0, -0.21, 0.006], 0.08, 0.066);
    paar(11, [0, -0.21, 0.006], [0, -0.41, 0.004], 0.066, 0.047);
    paar(12, [0, 0.0, 0.008], [0, -0.05, 0.006], 0.047, 0.044);
    paar(12, [0, -0.06, -0.01], [0, -0.17, -0.014], 0.045, 0.045);
    paar(12, [0, -0.17, -0.012], [0, -0.4, 0], 0.043, 0.029);
    // Füße: Zehen nach vorn (+z)
    paar(13, [0, 0.01, -0.004], [0, -0.02, -0.004], 0.031, 0.033, 0.014);
    paar(13, [0, -0.042, -0.038], [0, -0.046, -0.03], 0.031, 0.03, 0.012);
    paar(13, [0, -0.03, 0.005], [-0.006, -0.05, 0.095], 0.034, 0.023, 0.012);
    paar(13, [0.012, -0.05, -0.02], [0.022, -0.058, 0.09], 0.024, 0.018, 0.012);
    paar(13, [-0.022, -0.056, 0.105], [0.026, -0.06, 0.086], 0.02, 0.016, 0.01);
    [[-0.026, 0.12, 0.044, 0.0125], [-0.0065, 0.124, 0.038, 0.0092], [0.008, 0.118, 0.034, 0.0086], [0.0215, 0.108, 0.03, 0.0082], [0.034, 0.096, 0.026, 0.008]].forEach(([x, z, l, d]) =>
      paar(13, [x, -0.062, z], [x * 1.06, -0.0655, z + l], d, d * 0.92, 0.0035, 0));
    return f;
  }
  const FORM = bauForm();

  // Ruhehaltung für das Netz: stehend, Arme und Beine leicht abgespreizt
  const RUHE = loese({
    p: [0, 0.93, 0], q: [0, 0, 0, 1], w: [0, 1, 2, 3].map(() => [0, 0, 0, 1]),
    g: GLIEDER.map((g) => ({ o: Q.achse([0, 0, 1], g.seite * (g.arm ? 42 : 7)), u: [0, 0, 0, 1], e: [0, 0, 0, 1], p: [0, 0, 0], q: [0, 0, 0, 1], f: 0 })),
  });

  const kapsel = (p, A, B, ra, rb) => {
    const bx = B[0] - A[0], by = B[1] - A[1], bz = B[2] - A[2], px = p[0] - A[0], py = p[1] - A[1], pz = p[2] - A[2];
    const l = bx * bx + by * by + bz * bz;
    let h = l > 1e-9 ? (px * bx + py * by + pz * bz) / l : 0; h = h < 0 ? 0 : h > 1 ? 1 : h;
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
  };
  const lage = (kn, v) => V.add(kn.p, Q.dreh(kn.q, v));
  const lokal = (kn, v) => Q.dreh(Q.konj(kn.q), V.sub(v, kn.p));
  const stufe = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function bauNetz() {
    const teile = FORM.map((f) => ({ ...f, A: lage(RUHE[f.k], f.a), B: lage(RUHE[f.k], f.b) }));

    // Kleidung und Haare als Felder: positiv = innerhalb
    const stoff = (p, k) => {
      const becken = RUHE[0].p, l = lokal(RUHE[k], p);
      let hemd = -1, hose = -1, haar = -1;
      if (k <= 4) {
        hemd = p[1] - becken[1] - 0.068;
      } else if (k === 5 || k === 8) hemd = l[1] + 0.185;
      if (k <= 3 || k === 5 || k === 8) { // runder Kragen: Kugelschnitt um den Halsansatz
        const m = RUHE[3].p, dx = p[0] * 0.94, dy = p[1] - m[1] - 0.026, dz = p[2] - m[2] - 0.012;
        hemd = Math.min(hemd, Math.hypot(dx, dy, dz) - 0.083, k === 3 ? 0.03 - dy : 1);
      }
      if (k === 0 || k >= 11) hose = 1;
      if (k === 1) hose = 0.115 - (p[1] - becken[1]);
      if (k === 12 || k === 15) hose = l[1] + 0.332;
      if (k === 13 || k === 16) hose = -1;
      if (k === 11 || k === 14) hemd = p[1] - becken[1] - 0.068;
      if (k === 6 || k === 9 || k === 7 || k === 10) { hose = -1; hemd = -1; }
      if (k === 4) hemd = -1;
      if (k === 4 || k === 3) {
        const h = V.mul(lokal(RUHE[4], p), 1 / KOPFGR), x = Math.abs(h[0]);
        // Haaransatz: vorn hoch mit Geheimratsecken, seitlich bis zum Ohr, hinten bis in den Nacken
        const vorn = h[1] - (0.166 + 0.012 * stufe(0.02, 0.045, x) - 0.03 * stufe(0.05, 0.075, x));
        const seit = h[1] - (0.1 - 0.075 * stufe(0.015, -0.05, h[2]));
        haar = vorn + (seit - vorn) * stufe(0.052, 0.012, h[2]);
        if (k === 4 && x > 0.079 && h[1] < 0.125 && h[2] > -0.022) haar = -0.02; // Ohren frei
      }
      return [hemd, hose, haar];
    };

    const nachbar = (a, b) => a === b || ELTERN[a] === b || ELTERN[b] === a;
    const feld = (p, liste) => {
      let m = 1e9, sw = 0, k = 0;
      const n = liste.length, d = feld.d;
      for (let i = 0; i < n; i++) { const t = teile[liste[i]]; d[i] = kapsel(p, t.A, t.B, t.ra, t.rb); if (d[i] < m) m = d[i]; }
      for (let i = 0; i < n; i++) { const w = Math.exp(-(d[i] - m) / 0.012); sw += w; k += w * teile[liste[i]].w; }
      k /= sw; let s = 0;
      for (let i = 0; i < n; i++) s += Math.exp(-(d[i] - m) / k);
      return m - k * Math.log(s);
    };
    feld.d = new Float64Array(80);

    const alle = teile.map((_, i) => i);
    const ecken = [], dreiecke = [];

    // "Surface Nets" in einem Quader; gilt nur, wo bereich(p) > 0
    function netz(min, max, h, bereich) {
      const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / h) + 1), [nx, ny, nz] = n;
      const w = new Float32Array(nx * ny * nz).fill(1), B = 6;
      for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
        const c = [min[0] + (bx + B / 2) * h, min[1] + (by + B / 2) * h, min[2] + (bz + B / 2) * h], rad = B * h * 0.87;
        const nah = alle.filter((i) => kapsel(c, teile[i].A, teile[i].B, teile[i].ra, teile[i].rb) < rad + 0.09);
        if (!nah.length || !nah.some((i) => kapsel(c, teile[i].A, teile[i].B, teile[i].ra, teile[i].rb) < rad + 0.03)) continue;
        for (let z = bz; z < Math.min(nz, bz + B); z++) for (let y = by; y < Math.min(ny, by + B); y++) for (let x = bx; x < Math.min(nx, bx + B); x++)
          w[x + nx * (y + ny * z)] = feld([min[0] + x * h, min[1] + y * h, min[2] + z * h], nah);
      }
      const id = new Int32Array(nx * ny * nz).fill(-1), ix = (x, y, z) => x + nx * (y + ny * z);
      for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
        let maske = 0, c = 0, sx = 0, sy = 0, sz = 0;
        for (let i = 0; i < 8; i++) if (w[ix(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))] < 0) maske |= 1 << i;
        if (maske === 0 || maske === 255) continue;
        for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) {
          const j = i | b; if (j === i || ((maske >> i) & 1) === ((maske >> j) & 1)) continue;
          const a0 = w[ix(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))], a1 = w[ix(x + (j & 1), y + ((j >> 1) & 1), z + (j >> 2))], t = a0 / (a0 - a1);
          sx += (i & 1) + (b === 1 ? t : 0); sy += ((i >> 1) & 1) + (b === 2 ? t : 0); sz += (i >> 2) + (b === 4 ? t : 0); c++;
        }
        const p = [min[0] + (x + sx / c) * h, min[1] + (y + sy / c) * h, min[2] + (z + sz / c) * h];
        if (bereich(p) < -2.2 * h) continue;
        id[ix(x, y, z)] = ecken.length; ecken.push(p);
      }
      const viereck = (a, b, c, d, um) => {
        if (a < 0 || b < 0 || c < 0 || d < 0) return;
        um ? dreiecke.push(a, c, b, a, d, c) : dreiecke.push(a, b, c, a, c, d);
      };
      for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const s = w[ix(x, y, z)] < 0;
        if (s !== w[ix(x + 1, y, z)] < 0) viereck(id[ix(x, y - 1, z - 1)], id[ix(x, y, z - 1)], id[ix(x, y, z)], id[ix(x, y - 1, z)], !s);
        if (s !== w[ix(x, y + 1, z)] < 0) viereck(id[ix(x - 1, y, z - 1)], id[ix(x - 1, y, z)], id[ix(x, y, z)], id[ix(x, y, z - 1)], !s);
        if (s !== w[ix(x, y, z + 1)] < 0) viereck(id[ix(x - 1, y - 1, z)], id[ix(x, y - 1, z)], id[ix(x, y, z)], id[ix(x - 1, y, z)], !s);
      }
    }

    // Trennebenen: Hände, Füße und Kopf bekommen ein feineres Netz
    const hand = [7, 10].map((k) => ({ p: lage(RUHE[k - 1], [0, -0.225, 0]), n: Q.dreh(RUHE[k].q, [0, -1, 0]) }));
    const imHand = (p) => Math.max(...hand.map((e) => (V.len(V.sub(p, e.p)) < 0.35 ? V.dot(V.sub(p, e.p), e.n) : -1)));
    const imKopf = (p) => p[1] - (RUHE[3].p[1] + 0.035);
    const imFuss = (p) => 0.125 - p[1];
    hand.forEach((e) => {
      const m = V.add(e.p, V.mul(e.n, 0.12));
      netz(V.sub(m, [0.15, 0.15, 0.09]), V.add(m, [0.15, 0.15, 0.09]), 0.0046, (p) => V.dot(V.sub(p, e.p), e.n));
    });
    netz([-0.13, RUHE[3].p[1] - 0.01, -0.15], [0.13, 1.82, 0.16], 0.005, imKopf);
    [K.FU, K.FU + 3].forEach((k) => { const m = RUHE[k].p; netz([m[0] - 0.09, -0.02, m[2] - 0.11], [m[0] + 0.09, 0.16, m[2] + 0.2], 0.0056, imFuss); });
    netz([-0.62, 0.08, -0.17], [0.62, 1.52, 0.17], 0.0125, (p) => Math.min(-imHand(p), -imKopf(p), -imFuss(p)));

    // Eigenschaften je Ecke
    const n = ecken.length, ort = new Float32Array(n * 3), form = new Uint8Array(n * 8).fill(255), kn = new Uint8Array(n * 4), gew = new Uint8Array(n * 4), mat = new Float32Array(n * 4), sonst = new Float32Array(n * 2);
    const da = new Float64Array(teile.length);
    for (let v = 0; v < n; v++) {
      let p = ecken[v], h = 0;
      let dom = 0, liste = [], m = 1e9;
      for (let i = 0; i < teile.length; i++) { const t = teile[i]; da[i] = kapsel(p, t.A, t.B, t.ra, t.rb); if (da[i] < m) { m = da[i]; dom = i; } }
      const dk = teile[dom].k;
      liste = alle.filter((i) => da[i] < m + 0.13 && nachbar(teile[i].k, dk)).sort((a, b) => da[a] - da[b]).slice(0, 8);
      const [hemd, hose, haar] = stoff(p, dk);
      // Das Hemd hängt am Rumpf und wird nicht von den Beinen mitgezogen
      if (hemd > -0.035 && dk <= 2) { const l = liste.filter((i) => teile[i].k < 11); if (l.length) liste = l; }
      let sw = 0, kk = 0; const bw = {};
      for (const i of liste) {
        const e = Math.exp(-(da[i] - m) / 0.012); sw += e; kk += e * teile[i].w;
        bw[teile[i].k] = (bw[teile[i].k] || 0) + Math.exp(-(da[i] - m) / 0.017);
      }
      if (hemd > -0.012) { // weiter Schnitt: lockerer am Saum und am Ärmel
        const arm = dk === 5 || dk === 8, saum = dk <= 1 || dk >= 11 ? stufe(0.2, 0, hemd) : 0;
        h = Math.max(h, stufe(-0.004, 0.006, hemd) * (arm ? 0.0065 + 0.004 * stufe(0.1, 0, hemd) : 0.007 + 0.007 * saum));
      }
      if (hose > -0.012) { const l = dk >= 11 ? lokal(RUHE[dk], p)[1] : 0; h = Math.max(h, stufe(-0.004, 0.005, hose) * (dk === 12 || dk === 15 ? 0.012 + 0.009 * stufe(-0.12, -0.33, l) : 0.011)); }
      if (haar > -0.01) h = Math.max(h, stufe(-0.004, 0.012, haar) * 0.0105);
      ort.set(p, v * 3); liste.forEach((i, j) => { form[v * 8 + j] = i; });
      const bs = Object.entries(bw).sort((a, b) => b[1] - a[1]).slice(0, 4), su = bs.reduce((s, b) => s + b[1], 0);
      bs.forEach(([b, g], j) => { kn[v * 4 + j] = +b; gew[v * 4 + j] = Math.round(g / su * 255); });
      mat.set([hemd, hose, haar, dk >= 3 && dk <= 4 ? 1 : 0], v * 4); sonst.set([h, kk / sw * (1 + 0.6 * Math.max(stufe(0.0, 0.07, hemd) * (dk === 5 || dk === 8 ? 0.4 : 1), stufe(0.0, 0.07, hose)))], v * 2);
    }
    return { n, ort, form, kn, gew, mat, sonst, dreiecke: new Uint32Array(dreiecke) };
  }

  // ---------- Darstellung ----------
  const N = FORM.length, NS = FORM.filter((f) => f.s).length;
  const KOPFTEIL = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;`;

  const VS = KOPFTEIL + `
  layout(location=0) in vec3 ort; layout(location=1) in uvec4 f0; layout(location=2) in uvec4 f1;
  layout(location=3) in uvec4 kn; layout(location=4) in vec4 gew; layout(location=5) in vec4 mat; layout(location=6) in vec2 sonst;
  uniform vec4 uA[${N}]; uniform vec4 uB[${N}]; uniform vec4 uKq[17]; uniform vec3 uKp[17];
  uniform mat4 uVP;
  out vec3 vP; out vec3 vN; out vec3 vR; out vec4 vM;
  vec3 dreh(vec4 q, vec3 v){ vec3 t=2.*cross(q.xyz,v); return v+q.w*t+cross(q.xyz,t); }
  float feld(vec3 p, float k, out vec3 g){
    float d[8]; vec3 r[8]; float m=1e9;
    for(int i=0;i<8;i++){ uint j = i<4 ? f0[i] : f1[i-4];
      if(j==255u){ d[i]=1e9; continue; }
      vec4 A=uA[j], B=uB[j]; vec3 ba=B.xyz-A.xyz, pa=p-A.xyz;
      float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.); vec3 c=pa-ba*h; float l=length(c);
      d[i]=l-mix(A.w,B.w,h); r[i]=c/max(l,1e-5); m=min(m,d[i]); }
    float s=0.; g=vec3(0);
    for(int i=0;i<8;i++){ if(d[i]>1e8) continue; float w=exp(-(d[i]-m)/k); s+=w; g+=w*r[i]; }
    g=g/s; return m-k*log(s);
  }
  void main(){
    vec3 p=vec3(0); float sw=0.;
    for(int i=0;i<4;i++){ float w=gew[i]; if(w<=0.) continue; uint b=kn[i]; p+=w*(dreh(uKq[b],ort)+uKp[b]); sw+=w; }
    p/=sw; vec3 g;
    for(int i=0;i<4;i++){ float d=feld(p,sonst.y,g)-sonst.x; float l=max(dot(g,g),.12); p-=g/l*clamp(d,-.05,.05)*.95; }
    feld(p,sonst.y,g);
    vP=p; vN=normalize(g); vR=ort; vM=mat; gl_Position=uVP*vec4(p,1);
  }`;

  const GEMEINSAM = `
  uniform sampler2D uSch; uniform mat4 uLVP; uniform vec3 uL;
  uniform vec4 uSA[${NS}]; uniform vec4 uSB[${NS}];
  // Tiefe steckt gepackt in einer Farbtextur: Echte Tiefentexturen vergleicht Safari auf dem iPhone nicht zuverlässig
  float tiefe(vec2 u){ return dot(texture(uSch,u),vec4(1.,1./255.,1./65025.,1./16581375.)); }
  float schatten(vec3 p, float weich, vec2 px){
    vec4 q=uLVP*vec4(p,1); vec3 s=q.xyz*.5+.5; if(s.z>1.) return 1.;
    float a=6.2831*fract(52.9829*fract(dot(px,vec2(.06711,.00584)))), r=0.;
    for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., w=a+float(i)*2.39996; r+=smoothstep(-.0011,.0003,tiefe(s.xy+vec2(cos(w),sin(w))*sqrt(f)*weich)-s.z+.0012); }
    return r/12.;
  }
  float verdeckung(vec3 p, vec3 n){
    float o=1.;
    for(int i=0;i<${NS};i++){ vec3 A=uSA[i].xyz, ba=uSB[i].xyz-A, pa=p-A; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);
      vec3 d=ba*h-pa; float l=length(d), r=mix(uSA[i].w,uSB[i].w,h); if(l>r*7.) continue;
      float c=dot(n,d)/l; float q=min(r/l,1.);
      o*=1.-clamp(c*q*q,0.,1.)*.82; }
    return o;
  }
  vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }`;

  const FS = KOPFTEIL + GEMEINSAM + `
  in vec3 vP; in vec3 vN; in vec3 vR; in vec4 vM; out vec4 aus;
  uniform vec3 uAuge, uKopf, uHemd, uHose, uHaar, uHaut, uLicht, uHimmel, uUnten; uniform float uLid, uBart;
  float rausch(vec3 p){ return sin(p.x)*sin(p.y+1.3*sin(p.z))+.5*sin(p.y*2.1+p.x*1.7)*sin(p.z*2.3+1.); }
  void main(){
    vec3 n=normalize(vN), v=normalize(uAuge-vP);
    vec4 w=fwidth(vM)*.8+1e-5;
    float hemd=smoothstep(-w.x,w.x,vM.x), hose=smoothstep(-w.y,w.y,vM.y)*(1.-hemd), haar=vM.w>.5?smoothstep(-w.z-.002,w.z+.002,vM.z)*(1.-hemd):0.;
    float haut=(1.-hemd)*(1.-hose)*(1.-haar);
    // leichte Falten im Stoff
    vec3 f=vR*vec3(34.,21.,30.); float e=.35;
    vec3 fg=vec3(rausch(f+vec3(e,0,0))-rausch(f-vec3(e,0,0)),rausch(f+vec3(0,e,0))-rausch(f-vec3(0,e,0)),rausch(f+vec3(0,0,e))-rausch(f-vec3(0,0,e)));
    n=normalize(n+fg*(hemd*.055+hose*.045));
    vec3 c=lin(uHaut);
    vec3 k=(vR-uKopf)/${KOPFGR};
    if(vM.w>.5 && k.z>0.02){
      float x=abs(k.x);
      float rouge=smoothstep(.03,.0,length(vec2((x-.042)*1.,(k.y-.07))))*.35+smoothstep(.02,.0,length(vec2(x,k.y-.075)))*.3; c*=mix(vec3(1),vec3(1.05,.8,.76),rouge);
      float bart=smoothstep(.066,.05,k.y+.55*max(0.,x-.03)*-1.)*smoothstep(-.005,.02,k.z); c=mix(c,lin(uHaar)*.9,bart*uBart*.85);
      // Augen, Brauen, Mund
      vec2 a=vec2(x-.0305,k.y-.1035); float px=fwidth(k.y)*.9;
      float bogen=abs(a.y+.0045-a.x*a.x*22.)-.0011, zu=max(bogen,abs(a.x)-.0115);
      float weiss=length(a*vec2(1.,1.75))-.0104, iris=length(a-vec2(-.0005,.0))-.0056;
      vec3 au=mix(c,vec3(.86,.84,.8),smoothstep(px,-px,weiss)); au=mix(au,vec3(.045,.03,.022),smoothstep(px,-px,max(iris,weiss)));
      float lid=max(weiss-.0016,-(a.y-.0035-a.x*a.x*-8.)); au=mix(au,c*.35,smoothstep(px,-px,max(lid,-weiss-.0008))*.9);
      vec3 zuF=mix(c,c*.3,smoothstep(px,-px,zu)); c=mix(zuF,au,uLid);
      float br=max(abs(k.y-.1255+(x-.03)*(x-.03)*11.)-.0028*(1.-smoothstep(.03,.055,x)*.6),abs(x-.032)-.0165); c=mix(c,lin(uHaar)*.55,smoothstep(px+.0008,-px,br)*.85);
      float mu=max(abs(k.y-.0425-x*x*9.)-.0012,x-.0205); c=mix(c,c*vec3(.45,.27,.25),smoothstep(px+.0006,-px,mu)*.85);
    }
    float strich=.96+.04*sin(vR.x*520.+sin(vR.z*90.)*2.+sin(vR.y*60.));
    c=mix(c,lin(uHaar)*strich,haar);
    c=mix(c,lin(uHose),hose); c=mix(c,lin(uHemd),hemd);
    // Säume
    c*=1.-.22*hemd*smoothstep(.0028+w.x,.0028,abs(vM.x-.013))*step(vM.x,.03)-.0;
    float kante=max(smoothstep(.007,0.,abs(vM.x))*(1.-hemd),smoothstep(.007,0.,abs(vM.y))*haut); c*=1.-.42*kante;
    float ndl=dot(n,uL), s=schatten(vP+n*.012,.0045,gl_FragCoord.xy);
    float ao=verdeckung(vP+n*.004,n);
    float boden=smoothstep(-.02,.26,vP.y+.12*(n.y+1.)); ao*=mix(.62,1.,boden);
    float d=clamp((ndl+.18)/1.18,0.,1.); d*=mix(1.,s,smoothstep(-.1,.25,ndl));
    vec3 licht=uLicht*d*1.75;
    vec3 rot=haut*vec3(.32,.07,.03)*smoothstep(.35,0.,abs(ndl))*(.35+.65*s);
    vec3 amb=mix(uUnten*.62,uHimmel,n.y*.5+.5)*ao*.88;
    float fr=pow(1.-clamp(dot(n,v),0.,1.),3.5);
    vec3 r=c*(licht+amb+rot*uLicht)+uHimmel*fr*.17*ao;
    vec3 hv=normalize(uL+v); float gl=pow(max(dot(n,hv),0.),haut>.5?26.:12.)*(haut*.075+haar*.07+hemd*.015); r+=gl*uLicht*s;
    r=r/(1.+r*.22)*1.1;
    aus=vec4(pow(max(r,0.),vec3(1./2.2)),1);
  }`;

  const VB = KOPFTEIL + `out vec2 vS; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vS=p; gl_Position=vec4(p,.9999,1); }`;
  const FB = KOPFTEIL + GEMEINSAM + `
  in vec2 vS; out vec4 aus;
  uniform mat4 uInv; uniform vec3 uAuge, uOben, uMitte, uUnten2, uSonne, uMatte, uLicht; uniform vec4 uKreis, uMitteK; uniform vec2 uGr; uniform float uHalb, uDunkel;
  float kasten(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
  void main(){
    vec2 px=gl_FragCoord.xy/uGr; px.y=1.-px.y;                     // CSS-Pixel relativ, y nach unten
    vec3 c=mix(uOben,uMitte,smoothstep(-.02,uHalb,px.y)); c=mix(c,uUnten2,smoothstep(uHalb,min(1.,uHalb+.3),px.y)); c=lin(c);
    // die atmende Sonne
    vec2 q=(gl_FragCoord.xy-uKreis.xy); float d=length(q)/uKreis.z, st=uKreis.w;
    float tief=smoothstep(-1.15,.25,q.y/uKreis.z);
    vec3 so=lin(uSonne);
    c=mix(c,so,(smoothstep(1.008,.992,d)*.62+exp(-max(d-1.,0.)*3.2)*.3*step(.0,d))*st*tief);
    c=mix(c,so,smoothstep(1.262,1.254,d)*smoothstep(1.244,1.252,d)*.35*st*tief);
    // Boden, Matte und Schatten
    vec4 h=uInv*vec4(vS,1,1); vec3 r=normalize(h.xyz/h.w-uAuge);
    if(r.y<-.02){
      float t=(-.004-uAuge.y)/r.y; vec3 p=uAuge+r*t;
      vec2 b=vec2(.95,.345); float m=kasten(p.xz,b,.018), a=fwidth(m)+.0004;
      float unten=1.-.28*smoothstep(.055,0.,max(m,0.))*step(0.,m);
      float inn=smoothstep(a,-a,m);
      vec3 mc=lin(uMatte);
      vec2 g=p.xz*vec2(150.,150.); float korn=sin(g.x)*sin(g.y); mc*=1.+.035*korn*smoothstep(4.,1.,fwidth(g.x));
      float lin1=abs(m+.028)-.0016; mc=mix(mc,mc*1.35+.02,smoothstep(a,-a,lin1)*.55);
      mc*=1.+.25*smoothstep(.006,.0,abs(m+.003));
      float s=1., ao=1.; if(length(p.xz)<2.6) s=schatten(p+vec3(0,.006,0),.0085,gl_FragCoord.xy);
      float nah=length((p.xz-uMitteK.xy)/uMitteK.zw); if(nah<1.) ao=mix(verdeckung(p,vec3(0,1,0)),1.,smoothstep(.7,1.,nah));
      float weg=smoothstep(2.6,1.5,length(p.xz));
      vec3 schF=mix(vec3(.60,.62,.74),vec3(1),1.-uDunkel);
      vec3 f=mix(vec3(1),schF*mix(.62,1.,s)*mix(.45,1.,ao)+(1.-schF)*mix(.3,1.,s*ao),weg);
      vec3 bo=c*unten;
      vec3 ml=mc*(uLicht*1.02+c*.3);
      c=mix(bo,ml,inn)*mix(vec3(1),f,1.);
    }
    vec3 o=pow(max(c,0.),vec3(1./2.2)); o+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
    aus=vec4(o,1);
  }`;
  const FT = KOPFTEIL + `out vec4 aus; void main(){ vec4 e=fract(min(gl_FragCoord.z,.99999)*vec4(1.,255.,65025.,16581375.)); aus=e-vec4(e.yzw/255.,0.); }`;

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const linear = (c) => c.map((v) => Math.pow(v, 2.2));

  function m4mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function blick(a, z, o) {
    const f = V.norm(V.sub(z, a)), s = V.norm(V.cross(f, o)), u = V.cross(s, f);
    return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.dot(s, a), -V.dot(u, a), V.dot(f, a), 1]);
  }

  class Figur3D {
    constructor(canvas, aussehen) {
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'default' });
      if (!gl) throw new Error('WebGL2 fehlt');
      this.gl = gl; this.canvas = canvas;
      this.aussehen(aussehen);
      this.netz = bauNetz();
      this.einrichten();
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.weg = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.einrichten(); this.weg = false; });
    }
    aussehen(a) { this.f = Object.fromEntries(['hemd', 'hose', 'haar', 'haut', 'matte'].map((k) => [k, hex(a[k])])); this.bart = a.bart ? 1 : 0; }
    programm(v, f) {
      const gl = this.gl, p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, q]) => { const s = gl.createShader(t); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    einrichten() {
      const gl = this.gl, z = this.netz;
      this.pK = this.programm(VS, FS); this.pT = this.programm(VS, FT); this.pB = this.programm(VB, FB);
      this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
      const puffer = (ziel, d) => { gl.bindBuffer(ziel, gl.createBuffer()); gl.bufferData(ziel, d, gl.STATIC_DRAW); };
      const at = (i) => gl.enableVertexAttribArray(i), A = gl.ARRAY_BUFFER;
      puffer(A, z.ort); at(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      puffer(A, z.form); at(1); gl.vertexAttribIPointer(1, 4, gl.UNSIGNED_BYTE, 8, 0); at(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 8, 4);
      puffer(A, z.kn); at(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 0, 0);
      puffer(A, z.gew); at(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      puffer(A, z.mat); at(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 0, 0);
      puffer(A, z.sonst); at(6); gl.vertexAttribPointer(6, 2, gl.FLOAT, false, 0, 0);
      puffer(gl.ELEMENT_ARRAY_BUFFER, z.dreiecke);
      gl.bindVertexArray(null); this.leer = gl.createVertexArray();
      const G = this.sg = 1024;
      this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, G, G);
      [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
      const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, G, G);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // b: { kn, atem, lid, kamera{ziel,gier,neig,b,h}, feld{x,y,w,h}, farben, sonne{x,y,r,st} } — Pixel in CSS-Einheiten
    zeichne(b) {
      if (this.weg) return;
      const gl = this.gl, W = this.canvas.width, H = this.canvas.height, dpr = b.dpr;
      const A = new Float32Array(N * 4), B = new Float32Array(N * 4), As = new Float32Array(NS * 4), Bs = new Float32Array(NS * 4);
      let j = 0;
      FORM.forEach((f, i) => {
        // Atmen: Bauch und Brustkorb werden weiter
        const plus = f.k === 1 ? 0.011 * b.atem : f.k === 2 && f.a[1] < 0.15 ? 0.006 * b.atem : 0;
        const a = lage(b.kn[f.k], f.a), e = lage(b.kn[f.k], f.b);
        A.set([...a, f.ra + plus], i * 4); B.set([...e, f.rb + plus], i * 4);
        if (f.s) { As.set([...a, f.ra], j * 4); Bs.set([...e, f.rb], j * 4); j++; }
      });
      // Umriss des Körpers auf dem Boden, nur dort braucht es Kontaktschatten
      let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let i = 0; i < NS; i++) for (const F of [As, Bs]) { const x = F[i * 4], z = F[i * 4 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const kq = new Float32Array(68), kp = new Float32Array(51);
      b.kn.forEach((k, i) => { const q = Q.mul(k.q, Q.konj(RUHE[i].q)); kq.set(q, i * 4); kp.set(V.sub(k.p, Q.dreh(q, RUHE[i].p)), i * 3); });

      // Kamera mit fester Entfernung; die Brennweite passt den Ausschnitt ins Feld ein
      const c = b.kamera, g = c.gier * Math.PI / 180, n = c.neig * Math.PI / 180, D = 5.2;
      const auge = V.add(c.ziel, [Math.sin(g) * Math.cos(n) * D, Math.sin(n) * D, Math.cos(g) * Math.cos(n) * D]);
      const px = Math.min(b.feld.w / c.b, b.feld.h / c.h) * dpr, fx = 2 * px * D / W, fy = 2 * px * D / H;
      const ox = (b.feld.x + b.feld.w / 2) * dpr / W * 2 - 1, oy = 1 - (b.feld.y + b.feld.h / 2) * dpr / H * 2, na = 1.5, fe = 12;
      const P = new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, -ox, -oy, -(fe + na) / (fe - na), -1, 0, 0, -2 * fe * na / (fe - na), 0]);
      const VM = blick(auge, c.ziel, [0, 1, 0]), VP = m4mul(P, VM);
      // Umkehrung von Hand: Kameraachsen genügen für die Sehstrahlen
      const s = [VM[0], VM[4], VM[8]], u = [VM[1], VM[5], VM[9]], z = [VM[2], VM[6], VM[10]];
      const inv = new Float32Array([s[0] / fx, s[1] / fx, s[2] / fx, 0, u[0] / fy, u[1] / fy, u[2] / fy, 0,
        0, 0, 0, 0, auge[0] - z[0] + s[0] * ox / fx * 1 + u[0] * oy / fy * 1 - 0, 0, 0, 1]);
      for (let i = 0; i < 3; i++) { inv[12 + i] = auge[i] - z[i] - s[i] * ox / fx - u[i] * oy / fy; }

      // Licht kommt immer von links oben, vom Betrachter aus gesehen
      const lg = g - 0.85, L = V.norm([Math.sin(lg) * 0.75, 1, Math.cos(lg) * 0.75]);
      const mi = [0, 0.75, 0], LV = blick(V.add(mi, V.mul(L, 3)), mi, [0, 0, 1]), r = 1.35;
      const LVP = m4mul(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 5.5, 0, 0, 0, -6.5 / 5.5, 1]), LV);

      const koerper = (p) => { gl.uniform4fv(p.u.uA, A); gl.uniform4fv(p.u.uB, B); gl.uniform4fv(p.u.uKq, kq); gl.uniform3fv(p.u.uKp, kp); };
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.sg, this.sg); gl.clearColor(1, 1, 1, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.pT.p); koerper(this.pT); gl.uniformMatrix4fv(this.pT.u.uVP, false, LVP);
      gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.netz.dreiecke.length, gl.UNSIGNED_INT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);

      const f = b.farben, licht = linear(f.licht);
      const gem = (p) => { gl.uniform4fv(p.u.uSA, As); gl.uniform4fv(p.u.uSB, Bs); gl.uniform1i(p.u.uSch, 0); gl.uniformMatrix4fv(p.u.uLVP, false, LVP); gl.uniform3fv(p.u.uL, L); gl.uniform3fv(p.u.uAuge, auge); gl.uniform3fv(p.u.uLicht, licht); };
      let p = this.pK; gl.useProgram(p.p); gem(p); koerper(p); gl.uniformMatrix4fv(p.u.uVP, false, VP);
      gl.uniform3fv(p.u.uKopf, RUHE[4].p); ['Hemd', 'Hose', 'Haar', 'Haut'].forEach((k) => gl.uniform3fv(p.u['u' + k], this.f[k.toLowerCase()]));
      gl.uniform3fv(p.u.uHimmel, linear(f.himmel)); gl.uniform3fv(p.u.uUnten, linear(f.unten)); gl.uniform1f(p.u.uLid, b.lid); gl.uniform1f(p.u.uBart, this.bart);
      gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, this.netz.dreiecke.length, gl.UNSIGNED_INT, 0);
      p = this.pB; gl.useProgram(p.p); gem(p);
      gl.uniformMatrix4fv(p.u.uInv, false, inv);
      gl.uniform3fv(p.u.uOben, f.oben); gl.uniform3fv(p.u.uMitte, f.mitte); gl.uniform3fv(p.u.uUnten2, f.unten); gl.uniform3fv(p.u.uSonne, f.sonne); gl.uniform3fv(p.u.uMatte, this.f.matte);
      gl.uniform4f(p.u.uKreis, b.sonne.x * dpr, H - b.sonne.y * dpr, b.sonne.r * dpr, b.sonne.st); gl.uniform2f(p.u.uGr, W, H); gl.uniform1f(p.u.uHalb, b.halb); gl.uniform4f(p.u.uMitteK, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) * 0.71 + 0.42, (z1 - z0) * 0.71 + 0.42); gl.uniform1f(p.u.uDunkel, 1);
      gl.bindVertexArray(this.leer); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);

      gl.bindVertexArray(null);
    }
  }

  root.Koerper = { V, Q, K, MASS, GLIEDER, FORM, RUHE, loese, rumpf, zweiKnochen, schulter, lage, hex, Figur3D, bauNetz };
})(typeof window === 'undefined' ? globalThis : window);

// Haltungen und Bewegungen der 3D-Figur.
// Die Matte liegt längs der x-Achse, y zeigt nach oben, z zum Betrachter. Einheiten: Meter und Grad.
(function (root) {
  'use strict';
  const { V, Q, K, MASS, GLIEDER, loese, rumpf, zweiKnochen, schulter } = root.Koerper;

  // ---------- Schlüsselhaltung -> Zustand ----------
  // p Hüftmitte, hoch/vorn Ausrichtung des Beckens, w Beugung [Lende, Brust, Hals, Kopf] (+ = nach vorn),
  // t Drehung und n Neigung zur linken Seite, a = Arme [links, rechts], b = Beine [links, rechts]
  function zustand(h) {
    const s = { p: h.p, q: Q.yz(h.hoch, h.vorn) };
    const t = h.t || [0, 0, 0, 0], n = h.n || [0, 0, 0, 0];
    s.w = h.w.map((w, i) => Q.mul(Q.mul(Q.achse([0, 1, 0], t[i]), Q.achse([0, 0, 1], -n[i])), Q.achse([1, 0, 0], w)));
    const kn = []; rumpf(s, kn);
    if (h.nacken) { // Nacken festhalten, das Becken folgt
      const d = V.sub(h.nacken, kn[3].p); s.p = V.add(s.p, d); for (const k of kn) k.p = V.add(k.p, d);
    }
    s.g = GLIEDER.map((g, i) => {
      const z = g.arm ? h.a[i] : h.b[i - 2], e = kn[g.arm ? 2 : 0];
      const l1 = g.arm ? MASS.oberarm : MASS.oberschenkel, l2 = g.arm ? MASS.unterarm : MASS.unterschenkel;
      const grund = V.add(e.p, Q.dreh(e.q, g.arm ? [g.seite * MASS.schulter[0], MASS.schulter[1], MASS.schulter[2]] : [g.seite * MASS.huefte, 0, 0]));
      const a = g.arm ? schulter(e.p, e.q, g.seite, V.sub(z.p, grund)) : grund;
      const ik = zweiKnochen(a, z.p, l1, l2, z.pol);
      const zu = g.arm ? V.mul(ik.pol, -1) : ik.pol;
      const o = Q.yz(V.sub(a, ik.mitte), zu), x = Q.dreh(o, [1, 0, 0]), yu = V.norm(V.sub(ik.mitte, ik.ende)), u = Q.yz(yu, V.cross(x, yu));
      // Hand: r Fingerrichtung, n Blickrichtung der Handfläche · Fuß: r Zehenrichtung, n Fußrücken
      const en = !z.r ? u : g.arm ? Q.yz(V.mul(z.r, -1), V.mul(z.n, -1)) : (() => { const zz = V.norm(z.r); let y = V.norm(V.sub(z.n, V.mul(zz, V.dot(z.n, zz)))); return Q.achsen(V.cross(y, zz), y, zz); })();
      return { o: Q.mul(Q.konj(e.q), o), u: Q.mul(Q.konj(o), u), e: Q.mul(Q.konj(u), en), p: ik.ende, q: en, f: 0, frei: !!z.frei, zuweit: V.len(V.sub(z.p, ik.ende)) };
    });
    return s;
  }

  // Spiegelbildliche Haltung: Zielpunkte als [x, y, nach außen]
  function gleich(h, arm, bein) {
    const lz = V.cross(h.hoch, h.vorn)[2] >= 0 ? 1 : -1;
    const um = (z, s) => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, Array.isArray(v) ? [v[0], v[1], v[2] * s] : v]));
    return { ...h, a: [um(arm, lz), um(arm, -lz)], b: [um(bein, lz), um(bein, -lz)] };
  }

  const X = [1, 0, 0], KOPFWAERTS = [-1, 0, 0], AUF = [0, 1, 0], AB = [0, -1, 0];
  const ruecken = { p: [0, 0.112, 0], hoch: KOPFWAERTS, vorn: AUF };
  const fussAuf = { p: [0.43, 0.08, 0.115], pol: AUF, r: [1, 0, 0.12], n: AUF };
  const armAb = { p: [0.02, 0.04, 0.33], pol: [0, 0.2, 1], r: [1, -0.06, 0.1], n: AB };

  const vier = { p: [0.27, 0.485, 0], hoch: [-0.985, 0.17, 0], vorn: AB };
  const handAuf = { p: [-0.225, 0.052, 0.18], pol: [0.75, 0, 0.6], r: [-1, -0.05, 0.1], n: AB };
  const knieAuf = { p: [0.69, 0.062, 0.1], pol: [-0.6, -1, 0], r: [1, -0.12, 0], n: AB };

  const steh = { hoch: AUF, vorn: KOPFWAERTS };
  const standfuss = { p: [-0.12, 0.08, 0.1], pol: [-1, 0, 0.08], r: [-1, 0, 0.1], n: AUF };

  const H = {
    // Rückenlage, Füße aufgestellt
    rueckenlage: gleich({ ...ruecken, w: [2, 1, 2, 3] }, armAb, fussAuf),
    knieBrust: gleich({ ...ruecken, p: [0, 0.125, 0], hoch: [-1, 0.07, 0], w: [6, 1, 3, 4] },
      { p: [-0.165, 0.535, 0.1], pol: [0.15, -0.5, 1], r: [0.75, 0.15, -0.65], n: [0.15, -1, -0.1] },
      { p: [0.18, 0.46, 0.1], pol: [-1, 0.6, 0.12], r: [0.75, 0.65, 0], n: [-0.6, 0.75, 0] }),
    bruecke: gleich({ hoch: [-0.87, -0.5, 0], vorn: [-0.5, 0.87, 0], p: [0, 0, 0], nacken: [-0.462, 0.13, 0], w: [-5, 13, 14, 12] }, armAb, fussAuf),
    // Über die Seite nach oben
    seite: { p: [0.03, 0.17, 0.05], hoch: [-1, 0.05, 0], vorn: [0, 0.12, 1], w: [6, 8, 6, 8], n: [0, 0, -4, -6],
      a: [{ p: [-0.36, 0.05, 0.42], pol: [0.4, 1, 0.2], r: [-0.6, -0.1, 0.8], n: AB }, { p: [-0.58, 0.06, 0.38], pol: [0.6, 0, 0.9], r: [-0.9, 0, 0.4], n: AUF }],
      b: [{ p: [0.40, 0.21, 0.12], pol: [0.1, 0, 1], r: [0.65, -0.1, 0.75], n: [0.6, 0.25, 0.6] }, { p: [0.38, 0.065, 0.1], pol: [0.1, 0, 1], r: [0.65, 0, 0.75], n: [0.7, 0.2, -0.6] }] },
    seitsitz: { p: [0.18, 0.19, 0.03], hoch: [-0.72, 0.68, 0.12], vorn: [-0.42, -0.35, 0.84], w: [6, 10, 4, -6], n: [2, 2, 0, 0],
      a: [{ p: [-0.27, 0.052, 0.36], pol: [0.6, 0.3, 0.6], r: [-0.9, -0.05, 0.3], n: AB }, { p: [-0.36, 0.052, 0.0], pol: [0.7, 0, -0.6], r: [-1, -0.05, 0.1], n: AB }],
      b: [{ p: [0.56, 0.13, 0.15], pol: [-0.4, 0, 1], r: [1, -0.1, 0.3], n: [0.1, 0.5, 0.8] }, { p: [0.60, 0.065, -0.02], pol: [-0.4, 0, 1], r: [1, -0.05, 0.1], n: [0, 0.1, 0.9] }] },
    vierfuessler: gleich({ ...vier, w: [-3, 2, -6, -4] }, handAuf, knieAuf),
    kuh: gleich({ ...vier, p: [0.262, 0.488, 0], hoch: [-0.99, 0.02, 0], w: [-17, -13, -22, -16] }, handAuf, knieAuf),
    katze: gleich({ ...vier, p: [0.275, 0.482, 0], hoch: [-0.80, 0.60, 0], vorn: [-0.6, -0.8, 0], w: [28, 34, 24, 20] }, handAuf, knieAuf),
    kind: gleich({ p: [0.655, 0.235, 0], hoch: [-0.985, 0.13, 0], vorn: AB, w: [17, 15, -4, -8] },
      { p: [-0.29, 0.047, 0.2], pol: [0, 0.35, 1], r: [-1, -0.05, 0.05], n: AB }, { ...knieAuf, p: [0.69, 0.062, 0.1], pol: [-1, -0.45, 0.42] }),
    // Schneidersitz für Anfang und Ende
    sitz: gleich({ ...steh, p: [0.12, 0.118, 0], hoch: [0.08, 1, 0], w: [7, 3, 0, 1] },
      { p: [-0.095, 0.262, 0.285], pol: [0.9, -0.4, 0.75], r: [-0.9, -0.38, 0.2], n: [-0.38, -0.92, 0] },
      { p: [-0.2, 0.075, -0.045], pol: [-0.45, 0.16, 1], r: [-0.45, -0.1, -0.88], n: [-0.75, 0.55, 0.3] }),
    // Aufstehen
    schritt: { ...vier, p: [0.24, 0.53, 0], hoch: [-0.9, 0.42, 0], vorn: [-0.42, -0.9, 0], w: [4, 6, -2, -4],
      a: [{ ...handAuf, p: [-0.225, 0.075, 0.2] }, { ...handAuf, p: [-0.225, 0.052, -0.18], pol: [0.75, 0, -0.6], r: [-1, -0.05, -0.1] }],
      b: [{ p: [0.18, 0.17, 0.16], pol: [-1, 0.5, 0.25], r: [-0.75, -0.65, 0.05], n: [-0.65, 0.75, 0] }, { ...knieAuf, p: [0.68, 0.07, -0.1] }] },
    halbknie: { p: [0.17, 0.52, 0], hoch: [-0.5, 0.87, 0], vorn: [-0.87, -0.5, 0], w: [8, 6, -4, -6],
      a: [{ p: [-0.19, 0.60, 0.13], pol: [0.7, 0.2, 0.8], r: [-0.8, -0.5, -0.1], n: AB }, { p: [-0.17, 0.60, -0.10], pol: [0.7, 0.2, -0.8], r: [-0.8, -0.5, 0.1], n: AB }],
      b: [{ p: [-0.14, 0.08, 0.11], pol: [-1, 0.6, 0.05], r: [-1, 0, 0.08], n: AUF }, { p: [0.66, 0.085, -0.1], pol: [-0.8, -1, 0], r: [0.8, -0.62, 0], n: [-0.6, -0.8, 0] }] },
    hoch1: { p: [0.10, 0.75, 0], hoch: [-0.55, 0.83, 0], vorn: [-0.83, -0.55, 0], w: [10, 8, -4, -8],
      a: [{ p: [-0.16, 0.72, 0.15], pol: [0.8, 0.2, 0.7], r: [-0.7, -0.6, -0.1], n: [-0.4, -0.8, -0.2] }, { p: [-0.13, 0.75, -0.17], pol: [0.8, 0.2, -0.7], r: [-0.7, -0.6, 0.1], n: [-0.4, -0.8, 0.2] }],
      b: [{ p: [-0.13, 0.08, 0.105], pol: [-1, 0.2, 0.05], r: [-1, 0, 0.08], n: AUF }, { p: [0.25, 0.15, -0.1], pol: [-1, -0.2, -0.05], r: [-0.62, -0.78, -0.03], n: [-0.78, 0.62, 0] }] },
    // Stehen
    berg: gleich({ ...steh, p: [-0.115, 0.922, 0], w: [-1, 2, 0, -1] }, { p: [-0.15, 0.85, 0.235], pol: [1, 0, 0.18], r: [-0.12, -1, -0.02], n: [0.25, 0, -1] }, standfuss),
    armeVorn: gleich({ ...steh, p: [-0.112, 0.922, 0], w: [-1, 1, 0, 0] }, { p: [-0.655, 1.33, 0.19], pol: [0.1, -1, 0.5], r: [-1, 0.05, 0], n: [0, -0.35, -1] }, standfuss),
    armeHoch: gleich({ ...steh, p: [-0.118, 0.922, 0], w: [-3, -5, -3, -7] }, { p: [-0.225, 1.875, 0.27], pol: [-0.75, 0, 1], r: [-0.06, 1, 0.08], n: [0, 0.05, -1] }, standfuss),
    halbeVorbeuge: gleich({ p: [0.045, 0.85, 0], hoch: [-0.86, 0.51, 0], vorn: [-0.51, -0.86, 0], w: [2, 2, -6, -6] },
      { p: [-0.155, 0.665, 0.125], pol: [0.55, 0.2, 1], r: [-0.62, -0.78, -0.14], n: [0.75, -0.62, -0.1] }, standfuss),
    vorbeuge: gleich({ p: [0.075, 0.865, 0], hoch: [-0.93, -0.37, 0], vorn: [0.37, -0.93, 0], w: [14, 18, 16, 14] },
      { p: [-0.235, 0.33, 0.135], pol: [-0.5, 0.2, 1], r: [0.2, -1, -0.1], n: [1, 0.2, -0.25] }, standfuss),
    // Schlussentspannung
    entspannung: gleich({ ...ruecken, p: [0.02, 0.112, 0], w: [1, 1, 2, 2] }, { p: [0.0, 0.042, 0.42], pol: [0.1, -0.2, 1], r: [1, 0.02, 0.2], n: [0, 1, 0.12] },
      { p: [0.86, 0.074, 0.17], pol: [0, 1, 0.45], r: [0.28, 0.8, 0.52], n: [-0.8, 0.45, 0.2] }),
  };
  // Schaukeln mit den Knien an der Brust
  const kippe = (h, g) => {
    const q = Q.achse([1, 0, 0], g), m = [0, 0.1, 0], d = (v) => Q.dreh(q, v), o = (v) => V.add(V.add(m, d(V.sub(v, m))), [0, 0, g * 0.0016]);
    const z = (l) => ({ p: o(l.p), pol: d(l.pol), r: d(l.r), n: d(l.n) });
    return { ...h, p: o(h.p), hoch: d(h.hoch), vorn: d(h.vorn), a: h.a.map(z), b: h.b.map(z) };
  };
  H.wiegeL = kippe(H.knieBrust, -9); H.wiegeR = kippe(H.knieBrust, 9);

  const Z = Object.fromEntries(Object.entries(H).map(([k, h]) => [k, zustand(h)]));

  // ---------- Bewegungsspuren ----------
  // Folge von [Name, Sekunden bis hierhin, Haltezeit]; gleich bleibende Hände und Füße werden festgehalten.
  function spur(folge, rund) {
    const pkt = []; let t = 0;
    folge.forEach(([name, dauer, halt], i) => { t += i || rund ? dauer : 0; pkt.push({ t, s: Z[name] }); if (halt) { t += halt; pkt.push({ t, s: Z[name] }); } });
    if (rund) { const l = pkt[pkt.length - 1]; pkt.unshift({ t: 0, s: l.s }); }
    for (let i = 0; i < pkt.length - 1; i++) pkt[i].fest = GLIEDER.map((_, j) => {
      const a = pkt[i].s.g[j].p, b = pkt[i + 1].s.g[j].p, d = V.len(V.sub(a, b));
      return d < 0.035 || (a[1] < 0.1 && b[1] < 0.1 && d < 0.4) ? 1 : 0;
    });
    // In Haltepausen ändert Festhalten nichts, sie übernehmen den Wert ihrer Nachbarn. So wird nicht unnötig umgeschaltet.
    const m = pkt.length - 1, halt = (i) => pkt[i].s === pkt[i + 1].s, nb = (i, d) => { let j = i; do { j += d; if (rund) j = (j + m) % m; } while (j >= 0 && j < m && halt(j) && j !== i); return pkt[j] && j < m && j !== i ? pkt[j].fest : null; };
    const neu = pkt.map((p, i) => { if (i >= m || !halt(i)) return p.fest; const a = nb(i, -1), b = nb(i, 1); return a && b ? a.map((v, k) => Math.min(v, b[k])) : a || b || p.fest; });
    neu.forEach((f, i) => { pkt[i].fest = f; });
    return { pkt, dauer: t, rund: !!rund };
  }

  function roh(sp, t) {
    if (sp.rund) t = ((t % sp.dauer) + sp.dauer) % sp.dauer; else t = Math.max(0, Math.min(sp.dauer, t));
    const p = sp.pkt; if (p.length === 1) return { a: p[0].s, b: p[0].s, n: 0, fest: [1, 1, 1, 1] };
    let i = 0; while (i < p.length - 2 && t > p[i + 1].t) i++;
    const d = p[i + 1].t - p[i].t, m = p.length - 1, x = t - p[i].t, r = Math.min(0.5, d / 2);
    // Der Übergang zwischen "liegt auf" und "bewegt sich frei" läuft weich über die Schlüsselstelle
    const vor = i > 0 ? p[i - 1].fest : sp.rund ? p[m - 1].fest : p[i].fest, nach = i < m - 1 ? p[i + 1].fest : sp.rund ? p[0].fest : p[i].fest;
    const fest = p[i].fest.map((f, j) => (r > 0 && x < r ? (vor[j] + f) / 2 + (f - vor[j]) / 2 * (x / r) : r > 0 && d - x < r ? (nach[j] + f) / 2 + (f - nach[j]) / 2 * ((d - x) / r) : f));
    return { a: p[i].s, b: p[i + 1].s, n: d > 0 ? Math.min(1, x / d) : 1, fest };
  }
  const zwischen = ({ a, b, n, fest }) => ({
    p: V.mix(a.p, b.p, n), q: Q.slerp(a.q, b.q, n), w: a.w.map((w, i) => Q.slerp(w, b.w[i], n)),
    g: a.g.map((l, i) => { const m = b.g[i]; return { o: Q.slerp(l.o, m.o, n), u: Q.slerp(l.u, m.u, n), e: Q.slerp(l.e, m.e, n), p: V.mix(l.p, m.p, n), q: Q.slerp(l.q, m.q, n), f: fest[i] }; }),
  });

  // gewichtetes Mittel mehrerer Zustände
  function mittel(liste, gew) {
    const erst = liste[0];
    const v = (h) => { const r = [0, 0, 0]; liste.forEach((s, i) => { const x = h(s); r[0] += x[0] * gew[i]; r[1] += x[1] * gew[i]; r[2] += x[2] * gew[i]; }); return r; };
    const q = (h) => { const r = [0, 0, 0, 0], e = h(erst); liste.forEach((s, i) => { const x = h(s), g = x[0] * e[0] + x[1] * e[1] + x[2] * e[2] + x[3] * e[3] < 0 ? -gew[i] : gew[i]; for (let j = 0; j < 4; j++) r[j] += x[j] * g; }); return Q.norm(r); };
    return {
      p: v((s) => s.p), q: q((s) => s.q), w: erst.w.map((_, i) => q((s) => s.w[i])),
      g: erst.g.map((_, i) => ({ o: q((s) => s.g[i].o), u: q((s) => s.g[i].u), e: q((s) => s.g[i].e), p: v((s) => s.g[i].p), q: q((s) => s.g[i].q), f: liste.reduce((a, s, j) => a + s.g[i].f * gew[j], 0) })),
    };
  }

  // Weiche Bewegung: Statt eckig von Schlüssel zu Schlüssel zu gehen, wird über ein Zeitfenster gemittelt.
  const PROBEN = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], GEW = PROBEN.map((x) => 1 + Math.cos(x * Math.PI * 0.92)), SUM = GEW.reduce((a, b) => a + b);
  const G = GEW.map((g) => g / SUM);
  const weich = (sp, t, fenster) => mittel(PROBEN.map((x) => zwischen(roh(sp, t + x * fenster))), G);
  function probe(sp, t, fenster = 0.55) {
    const s = weich(sp, t, fenster);
    if (sp.dauer > 0) { // Kopf und Arme kommen einen Hauch später, das wirkt lebendig
      const sp2 = weich(sp, t - 0.16, fenster);
      s.w = [s.w[0], Q.mix(s.w[1], sp2.w[1], 0.5), sp2.w[2], sp2.w[3]];
      s.g.forEach((l, i) => { if (i < 2) { l.u = sp2.g[i].u; l.e = sp2.g[i].e; } });
    }
    return s;
  }
  const ueberblende = (a, b, n) => (n <= 0 ? a : n >= 1 ? b : mittel([a, b], [1 - n, n]));

  // Lebendigkeit und Bodenkontakt; ergibt die fertigen Knochen
  function fertig(s, atem, zeit) {
    s = { ...s, w: s.w.slice() };
    s.w[1] = Q.mul(s.w[1], Q.achse([1, 0, 0], -1.6 * atem));
    s.w[3] = Q.mul(s.w[3], Q.mul(Q.achse([1, 0, 0], 0.7 * atem + 0.35 * Math.sin(zeit * 0.7)), Q.achse([0, 1, 0], 0.7 * Math.sin(zeit * 0.43))));
    let kn = loese(s), tief = 0;
    // Nichts darf in der Matte versinken
    root.Koerper.FORM.forEach((f) => { if (f.k > 4 || !f.s) return; const e = kn[f.k]; for (const [v, r] of [[f.a, f.ra], [f.b, f.rb]]) tief = Math.min(tief, V.add(e.p, Q.dreh(e.q, v))[1] - r + 0.006); });
    if (tief < 0) kn = loese({ ...s, p: [s.p[0], s.p[1] - tief, s.p[2]] });
    return kn;
  }

  // ---------- Übungen ----------
  // start: Grundhaltung · her: Weg von der vorigen Übung · rund: Bewegung während der Übung (genau ein Atemzyklus oder ein Vielfaches)
  // kamera: gier = seitlich herum, neig = von oben, b/h = sichtbarer Ausschnitt in Metern
  const vomRueckenAufDieKnie = [['rueckenlage', 0], ['seite', 1.9, 0.5], ['seitsitz', 1.7, 0.1], ['vierfuessler', 1.7, 0.3]];
  const AUFSTEHEN = [['vierfuessler', 1.6, 0.2], ['schritt', 1.0], ['halbknie', 1.1, 0.4], ['hoch1', 1.3], ['berg', 1.4, 0.2]];
  const BEWEGUNG = {
    sitz: { start: 'sitz', lid: 0, kamera: { ziel: [0.02, 0.42, 0], gier: -68, neig: 9, b: 1.25, h: 1.0 } },
    ankommen: { start: 'rueckenlage', lid: 0, kamera: { ziel: [-0.12, 0.2, 0], gier: 32, neig: 24, b: 1.75, h: 1.12 } },
    knieBrust: { start: 'knieBrust', her: [['rueckenlage', 0], ['knieBrust', 2.4, 0.3]], rund: [['wiegeL', 2.4, 0.1], ['wiegeR', 4.9, 0.1], ['knieBrust', 2.5]], kamera: { ziel: [-0.2, 0.27, 0], gier: 34, neig: 20, b: 1.5, h: 1.1 } },
    bruecke: { start: 'rueckenlage', her: [['knieBrust', 0], ['rueckenlage', 2.4, 0.3]], rund: [['bruecke', 3.8, 0.6], ['rueckenlage', 5, 0.6]], kamera: { ziel: [-0.12, 0.24, 0], gier: 26, neig: 17, b: 1.72, h: 1.1 } },
    katzeKuh: { start: 'vierfuessler', her: vomRueckenAufDieKnie, rund: [['katze', 4.9, 0.4], ['kuh', 4.3, 0.4]], ausZuerst: true, einAus: [5.3, 10], kamera: { ziel: [0.1, 0.37, 0], gier: -24, neig: 13, b: 1.6, h: 1.15 } },
    kind: { start: 'kind', her: [['vierfuessler', 0], ['kind', 2.8, 0.3]], kamera: { ziel: [0.17, 0.2, 0], gier: -32, neig: 20, b: 1.62, h: 1.0 } },
    berg: { start: 'berg', her: [['kind', 0], ...AUFSTEHEN], kamera: { ziel: [-0.12, 0.9, 0], gier: -50, neig: 8, b: 1.3, h: 2.12 } },
    armeHeben: { start: 'berg', her: [['berg', 0]], rund: [['armeVorn', 1.9], ['armeHoch', 2.1, 0.6], ['armeVorn', 2.5], ['berg', 2.4, 0.5]], einAus: [4.4, 10], kamera: { ziel: [-0.15, 1.05, 0], gier: -46, neig: 6, b: 1.5, h: 2.45 } },
    halbeVorbeuge: { start: 'halbeVorbeuge', her: [['berg', 0], ['halbeVorbeuge', 2.8, 0.3]], kamera: { ziel: [-0.17, 0.66, 0], gier: -24, neig: 8, b: 1.4, h: 1.7 } },
    vorbeuge: { start: 'vorbeuge', her: [['halbeVorbeuge', 0], ['vorbeuge', 2.8, 0.3]], kamera: { ziel: [-0.12, 0.52, 0], gier: -22, neig: 9, b: 1.35, h: 1.5 } },
    entspannung: { start: 'entspannung', lid: 0, her: [['vorbeuge', 0], ['halbeVorbeuge', 1.8], ['berg', 1.9, 0.4], ['hoch1', 1.6], ['halbknie', 1.4, 0.3], ['schritt', 1.1], ['vierfuessler', 1.0, 0.2], ['seitsitz', 1.7, 0.1], ['seite', 1.7, 0.4], ['rueckenlage', 1.9, 0.3], ['entspannung', 2.2, 0.2]], kamera: { ziel: [0, 0.1, 0], gier: 38, neig: 30, b: 1.72, h: 1.2 } },
  };
  for (const b of Object.values(BEWEGUNG)) {
    b.einAus = b.einAus || [4.2, 10]; // Einatmen bis, Ausatmen bis
    b.ruhe = spur([[b.start, 0]]);
    if (b.her) b.weg = spur(b.her);
    if (b.rund) b.kreis = spur(b.rund, true);
  }

  root.Bewegung = { H, Z, BEWEGUNG, spur, probe, ueberblende, fertig, zustand };
})(typeof window === 'undefined' ? globalThis : window);

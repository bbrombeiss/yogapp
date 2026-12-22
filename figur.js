// Zeichnet die Yoga-Figur aus Gelenkpunkten. Boden liegt bei y = 200, Blick von der Seite.
// Winkel in Grad: 0 = rechts, 90 = oben, 180 = links.
(function (root) {
  const RUMPF = 56, HALS = 25, OBERARM = 28, UNTERARM = 28, OBERSCHENKEL = 44, UNTERSCHENKEL = 42, FUSS = 13;
  const rad = (g) => (g * Math.PI) / 180;
  const geh = (p, g, l) => [p[0] + l * Math.cos(rad(g)), p[1] - l * Math.sin(rad(g))];

  // h Hüfte, t Rumpfwinkel, c Wölbung des Rückens, k Kopfwinkel, a Hand, f Fußgelenk, z Zehenwinkel
  const HALTUNGEN = {
    rueckenlage: { h: [175, 187], t: 180, c: 0, k: 180, a: [174, 196], f: [217, 194], z: 0 },
    knieBrust: { h: [175, 187], t: 180, c: 0, k: 180, a: [151, 150], f: [187, 140], z: 50 },
    bruecke: { h: [166, 157], t: 212, c: 0, k: 180, a: [174, 197], f: [214, 194], z: 0 },
    katze: { h: [125, 149], t: 10, c: 30, k: -55, a: [182, 194], f: [83, 195], z: 180 },
    kuh: { h: [125, 149], t: 12, c: -16, k: 32, a: [182, 194], f: [83, 195], z: 180 },
    kind: { h: [112, 169], t: -5, c: 18, k: -14, a: [222, 196], f: [105, 194], z: 180 },
    berg: { h: [160, 108], t: 90, c: 0, k: 88, a: [167, 107], f: [159, 194], z: 0 },
    armeHoch: { h: [160, 108], t: 90, c: 0, k: 88, a: [174, -4], f: [159, 194], z: 0 },
    halbeVorbeuge: { h: [136, 117], t: 20, c: 0, k: 14, a: [159, 141], f: [152, 194], z: 0 },
    vorbeuge: { h: [136, 118], t: -38, c: 18, k: -72, a: [171, 180], f: [152, 194], z: 0 },
    entspannung: { h: [165, 187], t: 180, c: 0, k: 180, a: [164, 196], f: [250, 193], z: 62 },
  };

  function gelenk(a, b, l1, l2, seite) {
    let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.01;
    const max = l1 + l2 - 0.3;
    if (d > max) { b = [a[0] + (dx / d) * max, a[1] + (dy / d) * max]; dx = b[0] - a[0]; dy = b[1] - a[1]; d = max; }
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const y = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * seite;
    return { mitte: [a[0] + (dx / d) * x - (dy / d) * y, a[1] + (dy / d) * x + (dx / d) * y], ende: b };
  }

  const mix = (a, b, n) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * n) : a + (b - a) * n);

  function mische(a, b, n, armBogen) {
    const p = {};
    for (const s of Object.keys(a)) p[s] = mix(a[s], b[s], n);
    if (armBogen) { // Hände im Bogen um die Schulter führen, statt quer durch den Körper
      const polar = (q) => {
        const s = geh(q.h, q.t, RUMPF);
        return [Math.atan2(s[1] - q.a[1], q.a[0] - s[0]) * 180 / Math.PI, Math.hypot(q.a[0] - s[0], q.a[1] - s[1])];
      };
      const w = mix(polar(a), polar(b), n);
      p.a = geh(geh(p.h, p.t, RUMPF), w[0], w[1]);
    }
    return p;
  }

  const F = { haut: '#E8B08C', hautFern: '#CF9270', hemd: '#E2603C', aermel: '#C94F2E', hose: '#2C4A78', hoseFern: '#1F3659', haar: '#9AA3A8' };
  const r = (n) => Math.round(n * 10) / 10;
  const linie = (punkte, farbe, breite) =>
    `<polyline points="${punkte.map((p) => r(p[0]) + ',' + r(p[1])).join(' ')}" stroke="${farbe}" stroke-width="${breite}"/>`;

  function koerper(p) {
    const schulter = geh(p.h, p.t, RUMPF);
    const kopf = geh(schulter, p.k, HALS);
    const mitte = geh(mix(p.h, schulter, 0.5), p.t + 90, p.c);
    const bein = (dx, farbe, haut) => {
      const g = gelenk(p.h, [p.f[0] + dx, p.f[1]], OBERSCHENKEL, UNTERSCHENKEL, -1);
      return linie([g.ende, geh(g.ende, p.z, FUSS)], haut, 9) + linie([p.h, g.mitte, g.ende], farbe, 16);
    };
    const arm = (dx, haut, aermel) => {
      const g = gelenk(schulter, [p.a[0] + dx, p.a[1]], OBERARM, UNTERARM, 1);
      return linie([schulter, g.mitte, g.ende], haut, 10) + linie([schulter, mix(schulter, g.mitte, 0.6)], aermel, 14);
    };
    // Haarkranz am Hinterkopf; das Gesicht zeigt je nach Haltung nach vorn
    const haare = [-15, 15, 45, 75, 105].map((g) => geh(kopf, p.k + g, 11));
    return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${arm(7, F.hautFern, F.aermel)}${bein(8, F.hoseFern, F.hautFern)}
      ${linie([schulter, kopf], F.haut, 10)}
      <path d="M${r(p.h[0])} ${r(p.h[1])}Q${r(mitte[0])} ${r(mitte[1])} ${r(schulter[0])} ${r(schulter[1])}" stroke="${F.hemd}" stroke-width="25"/>
      ${bein(0, F.hose, F.haut)}
      <circle cx="${r(kopf[0])}" cy="${r(kopf[1])}" r="13" fill="${F.haut}"/>
      ${linie([geh(kopf, p.k - 90, 12), geh(kopf, p.k - 95, 15)], F.haut, 5)}
      ${linie(haare, F.haar, 6)}
      ${arm(0, F.haut, F.aermel)}</g>`;
  }

  // phase: 0 = erste Haltung, 1 = zweite Haltung
  function innen(figur, phase) {
    const a = HALTUNGEN[figur.von];
    const p = figur.nach ? mische(a, HALTUNGEN[figur.nach], phase || 0, figur.armBogen) : a;
    return `<rect x="42" y="202" width="236" height="9" rx="4.5" fill="#5FA08C"/>${koerper(p)}`;
  }
  const STEHEND = ['berg', 'armeHoch', 'halbeVorbeuge', 'vorbeuge'];
  const svg = (figur, phase) =>
    `<svg class="figur" viewBox="${STEHEND.includes(figur.von) ? '36 -14 248 230' : '36 88 248 128'}" aria-hidden="true">${innen(figur, phase)}</svg>`;

  root.Figur = { svg, innen, HALTUNGEN };
})(typeof window === 'undefined' ? globalThis : window);

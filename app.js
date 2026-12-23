(function () {
  'use strict';
  const app = document.getElementById('app'), leinwand = document.getElementById('buehne'), schleier = document.getElementById('schleier');
  const param = new URLSearchParams(location.search);
  const TEMPO = Number(param.get('tempo')) || 1; // nur zum Testen: ?tempo=10 läuft zehnmal schneller
  const einheit = EINHEITEN[0], { BEWEGUNG, probe, ueberblende, fertig } = Bewegung, { hex } = Koerper;

  const speicher = {
    lies(k, sonst) { try { return JSON.parse(localStorage.getItem('yoga.' + k)) ?? sonst; } catch { return sonst; } },
    setze(k, v) { try { localStorage.setItem('yoga.' + k, JSON.stringify(v)); } catch { /* privater Modus */ } },
  };
  const sanft = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); };

  // ---------- Lichtstimmungen: Die Einheit wandert von der Morgendämmerung bis in die Nacht ----------
  const L = (oben, mitte, unten, sonne, licht, himmel, tinte = '#1D2F3D') => ({ oben, mitte, unten, sonne, licht, himmel, tinte });
  const LICHT = {
    nacht: L('#1B2747', '#4A5480', '#39426A', '#F2E4CF', '#EADFE2', '#8088AE', '#F6F1EA'),
    daemmerung: L('#7F93BC', '#EBC5B4', '#E9D3C8', '#FFE3C2', '#FFDFC6', '#B4B9D8'),
    morgen: L('#93B3D1', '#F1DCCB', '#EBDDD2', '#FFEBC9', '#FFE8CF', '#B9CBE2'),
    vormittag: L('#9CC4DB', '#E3EFEC', '#DCE9E4', '#FFF3D2', '#FFF2DE', '#C2D9E8'),
    mittag: L('#8FC3D6', '#E4F1E8', '#D9E9DF', '#FFF7DC', '#FFF6E6', '#C6DFEA'),
    nachmittag: L('#9FC0C4', '#F5E8C8', '#EDE3C9', '#FFF0BF', '#FFEDC8', '#C9D8D6'),
    abend: L('#B78F9E', '#F6CFA0', '#EFD3B0', '#FFE0A0', '#FFDCA8', '#D6B9BE'),
  };
  const STIMMUNG = { sitz: 'morgen', ankommen: 'daemmerung', knieBrust: 'morgen', bruecke: 'morgen', katzeKuh: 'vormittag', kind: 'vormittag', berg: 'mittag', armeHeben: 'mittag', halbeVorbeuge: 'nachmittag', vorbeuge: 'abend', entspannung: 'nacht' };
  const FARBEN = Object.fromEntries(Object.entries(LICHT).map(([k, l]) => [k, Object.fromEntries(['oben', 'mitte', 'unten', 'sonne', 'licht', 'himmel'].map((f) => [f, hex(l[f])]))]));

  const fassung = (document.currentScript.src.split('?')[1] || '');
  const nachladen = (datei) => new Promise((gut, schlecht) => {
    const el = document.createElement('script'); el.src = datei + (fassung && '?' + fassung); el.onload = gut; el.onerror = schlecht; document.head.append(el);
  });

  // ---------- Bühne: hält die Figur in Bewegung ----------
  const buehne = {
    figur: null, dpr: Math.min(window.devicePixelRatio || 1, 2), bew: BEWEGUNG.sitz, name: 'sitz', art: 'ruhe', t: 0, zeit: 0, tempo: 1, licht: 'morgen',
    vonZustand: null, blende: 1, blendeZeit: 1, kamVon: null, kamT: 1, kamZeit: 1, dreh: 0, kipp: 0, dreht: false, ruhtSeit: 0, atem: 0, lid: 1, rahmen: null, rahmenN: 0, feld: null, farben: null,

    async starte() {
      try { await nachladen('modell.js'); this.figur = new Koerper.Figur3D(leinwand, FIGUR); await this.figur.bereit; } catch (e) { console.warn(e); leinwand.hidden = true; return; }
      this.farben = structuredClone(FARBEN[this.licht]);
      this.groesse(); addEventListener('resize', () => this.groesse());
      let zuletzt = performance.now(), n = 0, summe = 0, probe = null, fest = false;
      const bild = (jetzt) => {
        requestAnimationFrame(bild);
        const roh = (jetzt - zuletzt) / 1000; zuletzt = jetzt;
        if (document.hidden || scrollY > innerHeight * 0.9) return;
        // Schwächere Geräte rechnen mit etwas weniger Bildpunkten
        // Hilft das nicht (etwa weil der Stromsparmodus die Bildrate begrenzt), bleibt es bei voller Schärfe.
        if (!fest && roh < 0.2) {
          summe += roh; n++;
          if (n === 70) {
            const mittel = summe / n; n = summe = 0;
            if (probe && mittel > probe.mittel * 0.85) { this.dpr = probe.dpr; this.groesse(); fest = true; }
            else if (mittel > 0.024 && this.dpr > 1.25) { probe = { mittel, dpr: this.dpr }; this.dpr = Math.max(1.25, this.dpr * 0.78); this.groesse(); }
            else { probe = null; }
          }
        }
        this.schritt(Math.min(roh, 0.1)); this.zeichne();
      };
      requestAnimationFrame(bild); this.da = true; leinwand.classList.add('da');
    },
    groesse() { const w = innerWidth, h = Math.max(innerHeight, document.documentElement.clientHeight); leinwand.width = Math.round(w * this.dpr); leinwand.height = Math.round(h * this.dpr); this.w = w; this.h = h; },

    jetztZustand() {
      const b = this.bew;
      let s = this.art === 'weg' && b.weg ? probe(b.weg, this.t) : this.art === 'kreis' && b.kreis ? probe(b.kreis, this.t) : probe(b.ruhe, 0);
      if (this.blende < 1 && this.vonZustand) s = ueberblende(this.vonZustand, s, sanft(this.blende));
      return s;
    },
    jetztKamera() {
      const z = this.bew.kamera, a = this.kamVon; if (!a || this.kamT >= 1) return { ...z };
      const n = sanft(this.kamT), m = (x, y) => x + (y - x) * n;
      return { ziel: a.ziel.map((v, i) => m(v, z.ziel[i])), gier: m(a.gier, z.gier), neig: m(a.neig, z.neig), b: m(a.b, z.b), h: m(a.h, z.h) };
    },
    // Auf dem Weg von einer Haltung zur nächsten bleibt die ganze Figur im Bild
    folge(dt, kn) {
      const unterwegs = this.art === 'weg' && this.t < this.bew.weg.dauer - 1;
      const oben = Math.max(...kn.map((k) => k.p[1])) + 0.24, xs = kn.map((k) => k.p[0]), l = Math.min(...xs), r = Math.max(...xs);
      const z = { x: (l + r) / 2, y: oben * 0.45, b: Math.max(1.45, r - l + 0.45), h: Math.max(1.05, oben + 0.32) }, m = 1 - Math.exp(-dt * 3.5);
      if (!this.rahmen || (!unterwegs && this.rahmenN < 0.01)) this.rahmen = z; else for (const k in z) this.rahmen[k] += (z[k] - this.rahmen[k]) * m;
      this.rahmenN += ((unterwegs ? 1 : 0) - this.rahmenN) * (1 - Math.exp(-dt * 2));
    },
    // Wechselt Haltung oder Ablauf und blendet weich vom aktuellen Stand über
    wechsle(name, art, { blende = 1.2, kamera = 1.8, hart = false } = {}) {
      const s = this.jetztZustand(), k = this.jetztKamera();
      this.vonZustand = hart ? null : s; this.blende = hart ? 1 : 0; this.blendeZeit = blende;
      if (name !== this.name) { this.kamVon = hart ? null : k; this.kamT = hart ? 1 : 0; this.kamZeit = kamera; }
      if (hart) this.rahmenN = 0;
      this.name = name; this.bew = BEWEGUNG[name]; this.art = art; this.t = 0; this.licht = STIMMUNG[name];
      if (hart) this.dreh = this.kipp = 0;
    },
    schritt(dt) {
      this.dt = dt;
      const d = dt * this.tempo; this.zeit += d; this.t += d;
      this.blende = Math.min(1, this.blende + dt / this.blendeZeit); this.kamT = Math.min(1, this.kamT + dt / this.kamZeit);
      if (!this.dreht && performance.now() - this.ruhtSeit > 2500) { const f = Math.exp(-dt * 1.8); this.dreh *= f; this.kipp *= f; }
      // Atem: Einatmen und Ausatmen im Takt der Übung
      const a = this.atemlage(), z = a.ein ? sanft(a.n * 1.04) : 1 - sanft(a.n * 1.04);
      this.atem += (z - this.atem) * (1 - Math.exp(-dt * 7));
      const zu = this.bew.lid === 0 && !(this.art === 'weg' && this.t < this.bew.weg?.dauer), bl = (this.zeit + 1.3) % 4.7;
      this.lid += ((zu ? 0 : bl < 0.13 ? 0 : 1) - this.lid) * (1 - Math.exp(-dt * (zu ? 2.5 : 28)));
      // Farben und Ausschnitt gleiten hinterher
      const ziel = FARBEN[this.licht], n = 1 - Math.exp(-dt * 1.1);
      for (const k in this.farben) for (let i = 0; i < 3; i++) this.farben[k][i] += (ziel[k][i] - this.farben[k][i]) * n;
      const el = app.querySelector('.feld');
      if (el) { const r = el.getBoundingClientRect(), f = { x: r.left, y: r.top, w: r.width, h: r.height }; if (!this.feld || this.feldHart) { this.feld = f; this.feldHart = false; } else { const m = 1 - Math.exp(-dt * 5); for (const k in f) this.feld[k] += (f[k] - this.feld[k]) * (scrollY > 0 && k === 'y' ? 1 : m); } }
    },
    atemlage() {
      const [e, g] = this.bew.einAus; let t = this.t; if (this.art === 'weg') t = this.zeit;
      t %= g; const erst = t < e; return { ein: this.bew.ausZuerst ? !erst : erst, n: erst ? t / e : (t - e) / (g - e) };
    },
    zeichne() {
      if (!this.feld) return;
      const kn = fertig(this.jetztZustand(), this.atem, this.zeit); this.folge(Math.min(0.1, this.dt || 0), kn);
      const f = this.feld, k = this.jetztKamera(), w = this.rahmen, n = this.rahmenN, r = Math.min(f.w * 0.44, f.h * 0.47);
      const m = (a, b) => a + (b - a) * n; k.ziel = [m(k.ziel[0], w.x), m(k.ziel[1], w.y), k.ziel[2]]; k.b = m(k.b, w.b); k.h = m(k.h, w.h);
      k.gier += this.dreh; k.neig = Math.max(3, Math.min(60, k.neig + this.kipp));
      this.figur.zeichne({
        kn, atem: this.atem, lid: this.lid, kamera: k, feld: f, farben: this.farben, dpr: this.dpr,
        sonne: { x: f.x + f.w / 2, y: f.y + f.h * 0.47, r: r * (0.86 + 0.14 * this.atem), st: 0.95 }, halb: Math.min(0.95, (f.y + f.h * 0.8) / this.h),
      });
    },
    // Standbilder für die Übungsliste
    vorschau(name, ziel) {
      if (!this.da || !ziel.isConnected) return;
      const b = BEWEGUNG[name], w = 116, h = 88, merk = [leinwand.width, leinwand.height], sp = b.rund ? probe(b.kreis, name === 'katzeKuh' ? 5.2 : 4.2) : b.ruhe.pkt[0].s;
      leinwand.width = w * 3; leinwand.height = h * 3;
      this.figur.zeichne({ kn: fertig(sp, 0.3, 0), atem: 0.3, lid: b.lid === 0 ? 0 : 1, kamera: b.kamera, feld: { x: 5, y: 6, w: w - 10, h: h - 10 }, farben: FARBEN[STIMMUNG[name]], dpr: 3, sonne: { x: w / 2, y: h * 0.48, r: h * 0.4, st: 0.9 }, halb: 0.85 });
      ziel.width = w * 3; ziel.height = h * 3; ziel.getContext('2d').drawImage(leinwand, 0, 0);
      [leinwand.width, leinwand.height] = merk; this.zeichne();
    },
  };

  function tinte(name) {
    const l = LICHT[name], w = document.documentElement.style;
    w.setProperty('--tinte', l.tinte); w.setProperty('--unten', l.unten); w.setProperty('--oben', l.oben);
    document.querySelector('meta[name=theme-color]').content = l.oben;
    // Safari misst die Farbe seiner Randbalken nur neu, wenn sich an fest stehenden Ebenen etwas ändert
    const rand = [schleier, document.getElementById('rand')], setze = (d) => rand.forEach((e) => { e.style.display = d; });
    setze('none'); requestAnimationFrame(() => requestAnimationFrame(() => setze('')));
  }
  // Abdunkeln, umbauen, wieder zeigen
  function blendeUm(fn) { schleier.classList.add('zu'); setTimeout(() => { fn(); buehne.feldHart = true; requestAnimationFrame(() => requestAnimationFrame(() => schleier.classList.remove('zu'))); }, 340); }

  // ---------- Drehen mit dem Finger ----------
  let finger = null;
  app.addEventListener('pointerdown', (e) => { if (!e.target.closest('.feld')) return; finger = { x: e.clientX, y: e.clientY, d: buehne.dreh, k: buehne.kipp }; buehne.dreht = true; });
  addEventListener('pointermove', (e) => { if (!finger) return; buehne.dreh = finger.d - (e.clientX - finger.x) * 0.55; if (lauf) buehne.kipp = finger.k + (e.clientY - finger.y) * 0.15; });
  const los = () => { if (finger) { finger = null; buehne.dreht = false; buehne.ruhtSeit = performance.now(); } };
  addEventListener('pointerup', los); addEventListener('pointercancel', los);

  // ---------- Bildschirm anlassen ----------
  let sperre = null;
  async function wach() { try { sperre = await navigator.wakeLock?.request('screen'); } catch { sperre = null; } }
  function schlaf() { sperre?.release().catch(() => {}); sperre = null; }

  // ---------- Ansichten ----------
  function zeige(html) { app.innerHTML = html; scrollTo(0, 0); const h = app.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  const $ = (s) => app.querySelector(s), bei = (s, fn) => $(s)?.addEventListener('click', fn);
  const ICON = {
    zu: '<path d="M6 6l12 12M18 6L6 18"/>', ton: '<path d="M4 10v4h3.5L12 18V6L7.5 10z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>',
    zurueck: '<path d="M18 6l-8 6 8 6zM6.5 6v12"/>', weiter: '<path d="M6 6l8 6-8 6zM17.5 6v12"/>',
    pause: '<rect x="6.5" y="5" width="4" height="14" rx="1.6"/><rect x="13.5" y="5" width="4" height="14" rx="1.6"/>', los: '<path d="M8 5.6c0-1 1-1.6 1.9-1.1l9.2 6.3c.8.6.8 1.8 0 2.4L9.9 19.5C9 20 8 19.400 8 18.400z"/>',
  };
  const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
  const minuten = Math.round(einheit.uebungen.reduce((s, u) => s + u.dauer + 17, 0) / 60);

  function gruss() {
    buehne.wechsle('sitz', 'ruhe', { hart: true }); buehne.licht = 'nacht'; if (buehne.farben) buehne.farben = structuredClone(FARBEN.nacht); tinte('nacht');
    const flocken = Array.from({ length: 34 }, (_, i) => { const z = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; return `<i style="left:${(z(1) * 104 - 2).toFixed(1)}%;--g:${(2 + z(2) * 5).toFixed(1)}px;--o:${(0.25 + z(3) * 0.55).toFixed(2)};--d:${(11 + z(4) * 14).toFixed(1)}s;--v:-${(z(5) * 25).toFixed(1)}s;--w:${(z(6) * 60 - 30).toFixed(0)}px"></i>`; }).join('');
    zeige(`<div class="schnee" aria-hidden="true">${flocken}</div><section class="seite"><div class="feld"></div>
      <div class="text auf"><h1>${GRUSS.titel}</h1>${GRUSS.text.map((t) => `<p>${t}</p>`).join('')}${GRUSS.unterschrift ? `<p><strong>${GRUSS.unterschrift}</strong></p>` : ''}</div>
      <div class="fuss" style="margin-top:1.5rem"><button class="haupt">Auspacken</button></div></section>`);
    bei('.haupt', () => { speicher.setze('begruesst', true); start(false); });
  }

  function start(hart = true) {
    const mal = speicher.lies('fertig', 0), std = new Date().getHours();
    if (hart || buehne.name !== 'sitz') buehne.wechsle('sitz', 'ruhe', { hart: true });
    buehne.licht = 'morgen'; tinte('morgen');
    const installiert = navigator.standalone || matchMedia('(display-mode: standalone)').matches, iphone = /iPhone|iPad/.test(navigator.userAgent);
    zeige(`<section class="seite start"><div class="feld"></div>
      <div class="text auf"><h1>${std < 11 ? 'Guten Morgen' : std < 18 ? 'Guten Tag' : 'Guten Abend'}, Papa</h1>
        <p>${mal ? `Du warst schon ${mal === 1 ? 'einmal' : mal + '-mal'} auf der Matte. Schön, dass du wieder da bist.` : 'Zieh dir etwas Bequemes an und roll die Matte aus. Mehr brauchst du nicht.'}</p></div>
      <div class="fuss auf" style="margin-top:1.1rem"><button class="haupt">${einheit.titel}, ${minuten} Minuten</button></div></section>
      <section class="blatt">
        ${iphone && !installiert ? '<p class="hinweis"><strong>Als App aufs iPhone:</strong> Tippe in Safari auf das Teilen-Symbol und dann auf „Zum Home-Bildschirm“.</p>' : ''}
        <h2>Das erwartet dich</h2>
        <ul class="liste">${einheit.uebungen.map((u) => `<li><canvas data-b="${u.bewegung}"></canvas><div><strong>${u.name}</strong><span>${u.dauer >= 60 ? (u.dauer % 60 ? `${Math.floor(u.dauer / 60)} Min. ${u.dauer % 60} Sek.` : `${u.dauer / 60} Min.`) : `${u.dauer} Sek.`}</span></div></li>`).join('')}</ul>
        <h2>Gut zu wissen</h2>
        <ul class="wissen">
          <li>Ein leichtes Ziehen ist in Ordnung, Schmerz nicht. Geh dann aus der Übung heraus.</li>
          <li>Halte nie die Luft an. Pausen sind jederzeit erlaubt.</li>
          <li>Leg dir ein Kissen und eine Decke bereit und stell einen stabilen Stuhl daneben.</li>
          <li>Bei Schwindel, Brustschmerz oder Atemnot hör sofort auf. Klingt es nicht rasch ab, ruf die 112.</li>
          <li>Bei Vorerkrankungen oder nach einer Operation sprich vorher mit deinem Arzt oder deiner Ärztin.</li>
          <li>Du kannst die Figur mit dem Finger drehen und dir jede Haltung von allen Seiten ansehen.</li>
          <li>Hörst du nichts? Schalte den Stummmodus aus und stell die Lautstärke höher.</li>
        </ul>
        <p style="margin-top:1.5rem"><button class="neben" id="gruss">Weihnachtsgruß noch einmal lesen</button></p>
      </section>`);
    bei('.haupt', () => { Klang.start(); blendeUm(uebe); });
    bei('#gruss', () => blendeUm(gruss));
    setTimeout(() => figurDa.then(() => app.querySelectorAll('canvas[data-b]').forEach((c) => buehne.vorschau(c.dataset.b, c))), 900);
  }

  // ---------- Übungsablauf ----------
  let lauf = null;
  const jetzige = () => einheit.uebungen[lauf.nr];

  function uebe() {
    lauf = { nr: -1, phase: 'wechsel', t: 0, bis: 1, pause: false, zuletzt: performance.now() };
    wach(); Klang.musik(true);
    zeige(`<section class="seite player">
      <div class="kopf"><button class="rund" id="ende" aria-label="Einheit beenden">${icon('zu')}</button><div class="schritte" aria-hidden="true">${einheit.uebungen.map(() => '<i></i>').join('')}</div><button class="rund" id="ton" aria-label="Ton einstellen" aria-expanded="false">${icon('ton')}</button></div>
      <div class="ton" hidden><button role="switch" data-k="stimme" aria-checked="${Klang.an.stimme}">Stimme</button><button role="switch" data-k="musik" aria-checked="${Klang.an.musik}">Klänge</button></div>
      <div class="feld"></div>
      <div class="text" style="gap:0"><p class="atem" aria-hidden="true"></p><div class="zeile"><h1></h1><span class="uhr" role="timer"></span></div><p class="ansage"></p>
        <button class="leichter" aria-pressed="false">Zu schwer? So geht’s leichter</button></div>
      <div class="fuss tasten"><button class="rund" id="zurueck" aria-label="Vorige Übung">${icon('zurueck')}</button>
        <button class="ring" id="pause"><svg class="bogen" viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="50"/><circle cx="52" cy="52" r="50" pathLength="100" stroke-dasharray="0 100"/></svg><span></span></button>
        <button class="rund" id="weiter" aria-label="Nächste Übung">${icon('weiter')}</button></div></section>`);
    bei('#ende', () => { stopp(); blendeUm(start); });
    bei('#zurueck', () => gehe(lauf.nr - 1)); bei('#weiter', () => gehe(lauf.nr + 1));
    bei('#pause', () => pausiere(!lauf.pause));
    bei('#ton', () => { const t = $('.ton'); t.hidden = !t.hidden; $('#ton').setAttribute('aria-expanded', !t.hidden); });
    app.querySelectorAll('.ton button').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-checked', Klang.schalte(b.dataset.k))));
    $('.feld').addEventListener('pointerdown', () => { $('.ton').hidden = true; $('#ton').setAttribute('aria-expanded', false); });
    bei('.leichter', () => {
      const an = $('.leichter').getAttribute('aria-pressed') !== 'true', u = jetzige(); leichter(an);
      schreibe(an ? u.leichter : u.ansage); if (an && lauf.phase === 'halten' && !lauf.pause) Klang.sprich(u.leichter);
    });
    gehe(0); lauf.uhr = setInterval(takt, 100);
  }
  function leichter(an) { const b = $('.leichter'); b.setAttribute('aria-pressed', an); b.textContent = an ? 'Zur normalen Anleitung' : 'Zu schwer? So geht’s leichter'; }
  function schreibe(text) { $('.ansage').innerHTML = `<span>${text}</span>`; }
  function pausenKnopf() { const b = $('#pause'); b.querySelector('span').innerHTML = icon(lauf.pause ? 'los' : 'pause'); b.setAttribute('aria-label', lauf.pause ? 'Fortsetzen' : 'Pause'); }

  function gehe(nr) {
    if (nr >= einheit.uebungen.length) { stopp(); return blendeUm(geschafft); }
    nr = Math.max(0, nr);
    const folgt = nr === lauf.nr + 1 && nr > 0; lauf.nr = nr; lauf.pause = false; pausenKnopf();
    const u = jetzige(), b = BEWEGUNG[u.bewegung];
    $('h1').textContent = u.name; $('h1').className = u.name.length > 16 ? 'lang' : ''; schreibe(u.ansage); leichter(false); $('#zurueck').disabled = nr === 0;
    app.querySelectorAll('.schritte i').forEach((el, i) => { el.className = i < nr ? 'fertig' : i === nr ? 'jetzt' : ''; el.innerHTML = i === nr ? '<b></b>' : ''; });
    tinte(STIMMUNG[u.bewegung]); buehne.tempo = TEMPO;
    if (folgt && b.weg) buehne.wechsle(u.bewegung, 'weg', { blende: 0.9, kamera: Math.max(2.5, b.weg.dauer * 0.8) });
    else if (folgt) buehne.wechsle(u.bewegung, 'ruhe');
    else { schleier.classList.add('zu'); setTimeout(() => { if (lauf && lauf.nr === nr) buehne.wechsle(u.bewegung, 'ruhe', { hart: true }); schleier.classList.remove('zu'); }, 340); }
    beginneWechsel(folgt && b.weg ? b.weg.dauer : 0);
  }

  // Erst ansagen und zeigen, dann läuft die Zeit
  function beginneWechsel(weg) {
    const u = jetzige(), nr = lauf.nr, text = `${u.name}. ${u.ansage}`, lese = text.length / 12.5;
    lauf.phase = 'wechsel'; lauf.t = 0; lauf.zuletzt = performance.now(); lauf.weg = weg; lauf.gezeigt = false; lauf.wort = null;
    const mind = weg + 3; lauf.bis = Math.max(mind, lese + 4);
    if (Klang.sprich(text, () => { if (lauf && lauf.nr === nr && lauf.phase === 'wechsel') lauf.bis = Math.max(mind, lauf.t + 4); })) lauf.bis = Math.max(mind, lese * 1.8 + 5); // Notbremse, falls das Sprachende nie gemeldet wird
    anzeige();
  }

  function takt() {
    if (!lauf) return;
    const jetzt = performance.now(), dt = ((jetzt - lauf.zuletzt) / 1000) * TEMPO; lauf.zuletzt = jetzt;
    if (lauf.pause) return;
    const vorher = lauf.t, u = jetzige(), b = BEWEGUNG[u.bewegung]; lauf.t += dt;
    if (lauf.phase === 'wechsel') {
      // Bewegte Übungen einmal vormachen, sobald die Figur in Position ist
      if (!lauf.gezeigt && lauf.t > lauf.weg + 0.6) { lauf.gezeigt = true; buehne.wechsle(u.bewegung, b.kreis ? 'kreis' : 'ruhe', { blende: 0.8 }); }
      if (lauf.t >= lauf.bis) { Klang.still(); Klang.schale(); lauf.phase = 'halten'; lauf.t = 0; buehne.wechsle(u.bewegung, b.kreis ? 'kreis' : 'ruhe', { blende: 1.6 }); }
    } else {
      const h = u.hinweise.find(([s]) => s > vorher && s <= lauf.t);
      if (h) { Klang.sprich(h[1]); leichter(false); schreibe(h[1]); }
      if (lauf.t >= u.dauer) { Klang.schale(0.7); return gehe(lauf.nr + 1); }
    }
    anzeige();
  }

  function anzeige() {
    const u = jetzige(), halten = lauf.phase === 'halten', rest = Math.max(0, Math.ceil(halten ? u.dauer - lauf.t : u.dauer)), anteil = halten ? Math.min(1, lauf.t / u.dauer) : 0;
    $('.uhr').textContent = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
    $('.bogen circle:last-child').style.strokeDasharray = `${anteil * 100} 100`; $('.bogen circle:last-child').style.opacity = anteil ? 1 : 0;
    const balken = $('.schritte .jetzt b'); if (balken) balken.style.transform = `scaleX(${anteil})`;
    let w = '';
    if (lauf.pause) w = 'Pause';
    else if (!halten) w = 'Schau zu und richte dich ein';
    else { const a = buehne.atemlage(); w = a.ein ? 'Einatmen' : 'Ausatmen'; if (u.ein) w += ', ' + (a.ein ? u.ein : u.aus); }
    if (w !== lauf.wort) {
      lauf.wort = w; $('.atem').innerHTML = `<span>${w}</span>`;
      // Bei bewegten Übungen die ersten Atemzüge mitsprechen
      if (halten && u.ein && !lauf.pause && lauf.t < 21 && !Klang.spricht() && !u.hinweise.some(([s]) => s > lauf.t && s < lauf.t + 2.5)) Klang.sprich(w);
    }
  }

  function pausiere(an) {
    if (!lauf || lauf.pause === an) return;
    lauf.pause = an; lauf.zuletzt = performance.now(); buehne.tempo = an ? 0 : TEMPO;
    if (an) { Klang.still(); Klang.musik(false); } else {
      wach(); Klang.start(); Klang.musik(true);
      if (lauf.phase === 'wechsel') { const rest = Math.max(0, lauf.weg - lauf.t), g = lauf.gezeigt; beginneWechsel(rest); lauf.gezeigt = g; }
    }
    pausenKnopf(); anzeige();
  }
  function stopp() { if (lauf) clearInterval(lauf.uhr); lauf = null; Klang.still(); Klang.musik(false); schlaf(); buehne.tempo = 1; }

  function geschafft() {
    const mal = speicher.lies('fertig', 0) + 1; speicher.setze('fertig', mal);
    buehne.wechsle('sitz', 'ruhe', { hart: true }); buehne.licht = 'abend'; tinte('abend');
    zeige(`<section class="seite"><div class="feld"></div><div class="text auf"><h1>Geschafft!</h1>
      <p>${mal === 1 ? 'Das war deine erste Yoga-Einheit.' : `Das war deine ${mal}. Einheit.`} Bleib noch einen Moment sitzen und trink danach ein Glas Wasser.</p>
      <p>Zwei- bis dreimal pro Woche reicht völlig. Regelmäßig ist wichtiger als lang.</p></div>
      <div class="fuss" style="margin-top:1.5rem"><button class="haupt">Fertig</button></div></section>`);
    Klang.sprich('Geschafft. Schön, dass du dir die Zeit genommen hast.');
    bei('.haupt', () => { Klang.still(); blendeUm(start); });
  }

  // Anruf, Sperre oder App-Wechsel: anhalten statt weiterlaufen
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausiere(true); });

  // Erst den Text zeigen, dann die großen Dateien holen: Figur, danach Stimme
  const figurDa = new Promise((r) => setTimeout(() => buehne.starte().then(r), 30));
  figurDa.then(() => nachladen('stimme.js')).catch(() => {}).then(() => { // danach alles für den Betrieb ohne Internet ablegen
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  });
  if (speicher.lies('begruesst', false)) start(); else gruss();
  setTimeout(() => document.body.classList.add('da'), 200);
  if (param.has('tempo')) window.yoga = { buehne, gehe, takt, lauf: () => lauf, uebe, geschafft, start, gruss };
})();

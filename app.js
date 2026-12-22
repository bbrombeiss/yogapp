(function () {
  const app = document.getElementById('app');
  // Nur zum Testen: ?tempo=10 lässt die Uhr zehnmal schneller laufen
  const TEMPO = Number(new URLSearchParams(location.search).get('tempo')) || 1;

  const speicher = {
    lies(k, sonst) { try { return JSON.parse(localStorage.getItem('yoga.' + k)) ?? sonst; } catch { return sonst; } },
    setze(k, v) { try { localStorage.setItem('yoga.' + k, JSON.stringify(v)); } catch { /* privater Modus */ } },
  };

  function zeige(html) {
    app.innerHTML = html;
    window.scrollTo(0, 0);
    const h = app.querySelector('h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  const bei = (sel, fn) => app.querySelector(sel)?.addEventListener('click', fn);

  // ---------- Stimme und Gong ----------
  let ton = speicher.lies('ton', true);
  let aktuelleAnsage = null; // Referenz halten, sonst verliert Safari das Ende-Ereignis
  function stimme() {
    const de = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('de'));
    return de.find((v) => /premium|enhanced|erweitert/i.test(v.name + v.voiceURI)) || de.find((v) => /anna|helena/i.test(v.name)) || de[0];
  }
  function still() { aktuelleAnsage = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  function sprich(text, fertig) {
    still();
    if (!ton || !('speechSynthesis' in window)) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE'; u.rate = 0.9;
    const v = stimme(); if (v) u.voice = v;
    u.onend = () => { if (aktuelleAnsage === u) { aktuelleAnsage = null; fertig?.(); } };
    aktuelleAnsage = u;
    speechSynthesis.speak(u);
    return true;
  }
  let audio;
  function gong() {
    if (!ton) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      [[396, .22], [794, .09], [1190, .04]].forEach(([hz, laut]) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
        o.frequency.value = hz;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(laut, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 3);
      });
    } catch { /* ohne Gong geht es auch */ }
  }

  // ---------- Bildschirm anlassen ----------
  let sperre = null;
  async function wach() { try { sperre = await navigator.wakeLock?.request('screen'); } catch { sperre = null; } }
  function schlaf() { sperre?.release().catch(() => {}); sperre = null; }

  // ---------- Startseite ----------
  const minuten = (e) => Math.round(e.uebungen.reduce((s, u) => s + u.dauer + 16, 0) / 60);

  function gruss() {
    zeige(`<div class="stapel">${Figur.svg({ von: 'armeHoch' })}
      <h1>${GRUSS.titel}</h1>${GRUSS.text.map((t) => `<p>${t}</p>`).join('')}
      ${GRUSS.unterschrift ? `<p><strong>${GRUSS.unterschrift}</strong></p>` : ''}</div>
      <div class="unten"><button class="haupt">Los geht’s</button></div>`);
    bei('.haupt', () => { speicher.setze('begruesst', true); start(); });
  }

  function start() {
    const mal = speicher.lies('fertig', 0);
    const installiert = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    const iphone = /iPhone|iPad/.test(navigator.userAgent);
    const e = EINHEITEN[0];
    zeige(`<h1>${mal ? 'Schön, dass du wieder da bist' : 'Bereit für die Matte?'}</h1>
      <p class="leise" style="margin-top:.5rem">${mal ? `Du hast schon ${mal === 1 ? 'eine Einheit' : mal + ' Einheiten'} geschafft.` : 'Du brauchst nur bequeme Kleidung und etwas Platz.'}</p>
      <section class="start">${Figur.svg({ von: 'kuh' })}
        <h2>${e.titel} · etwa ${minuten(e)} Minuten</h2><p>${e.text}</p>
        <button class="haupt">Einheit starten</button></section>
      <div style="margin-top:1.75rem">
      ${iphone && !installiert ? `<details open><summary>Als App aufs iPhone legen</summary><div><p>Öffne diese Seite in Safari, tippe auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“.</p></div></details>` : ''}
      <details><summary>Gut zu wissen</summary><div><ul>
        <li>Ein leichtes Ziehen ist in Ordnung, Schmerz nicht. Geh dann aus der Übung heraus.</li>
        <li>Halte nie die Luft an. Pausen sind jederzeit erlaubt.</li>
        <li>Leg dir ein Kissen und eine Decke bereit und stell einen stabilen Stuhl daneben.</li>
        <li>Bei Schwindel, Brustschmerz oder Atemnot hör sofort auf. Klingt es nicht rasch ab, ruf die 112.</li>
        <li>Bei Vorerkrankungen oder nach einer Operation sprich vorher mit deinem Arzt oder deiner Ärztin.</li>
        <li>Hörst du nichts? Schalte den Stummmodus aus und stell die Lautstärke höher.</li></ul></div></details>
      <details><summary>Alle Übungen ansehen</summary><div><ul class="liste" style="padding:0;gap:1.25rem">${e.uebungen.map((u) => `<li>${Figur.svg(u.figur, 1)}<div><strong>${u.name}</strong><p>${u.ansage}</p></div></li>`).join('')}</ul></div></details>
      <button class="neben" id="gruss" style="margin-top:.5rem">Weihnachtsgruß noch einmal lesen</button></div>`);
    bei('.haupt', () => uebe(e));
    bei('#gruss', gruss);
  }

  // ---------- Übungsablauf ----------
  let lauf = null;

  function uebe(einheit) {
    lauf = { einheit, nr: 0, phase: 'wechsel', t: 0, pause: false, zuletzt: performance.now() };
    wach();
    zeige(`<section class="player">
      <div class="kopf"><button id="ende">Beenden</button><span class="leise" id="zahl"></span><button id="ton"></button></div>
      <div class="schritte" aria-hidden="true">${einheit.uebungen.map(() => '<i></i>').join('')}</div>
      <div class="buehne"></div>
      <div class="zeit"><b role="timer"></b><span class="atem"></span></div>
      <h1></h1><p id="text"></p><p class="leichter"></p>
      <div class="unten tasten"><button id="zurueck">Zurück</button><button class="haupt" id="pause">Pause</button><button id="weiter">Weiter</button></div>
    </section>`);
    bei('#ende', beende);
    bei('#zurueck', () => gehe(lauf.nr - 1));
    bei('#weiter', () => gehe(lauf.nr + 1));
    bei('#pause', () => pausiere(!lauf.pause));
    bei('#ton', () => { ton = !ton; speicher.setze('ton', ton); if (!ton) still(); tonKnopf(); });
    tonKnopf();
    gehe(0);
    lauf.uhr = setInterval(takt, 200);
    requestAnimationFrame(bild);
  }

  function tonKnopf() {
    const k = app.querySelector('#ton');
    if (k) k.textContent = ton ? 'Ton aus' : 'Ton an';
  }

  function gehe(nr) {
    const { uebungen } = lauf.einheit;
    if (nr >= uebungen.length) return geschafft();
    if (nr < 0) nr = 0;
    lauf.nr = nr;
    const u = uebungen[nr];
    app.querySelector('h1').textContent = u.name;
    app.querySelector('#text').textContent = u.ansage;
    app.querySelector('.leichter').innerHTML = `<strong>Leichter:</strong> ${u.leichter}`;
    app.querySelector('#zahl').textContent = `${nr + 1} von ${uebungen.length}`;
    app.querySelector('#zurueck').disabled = nr === 0;
    app.querySelectorAll('.schritte i').forEach((el, i) => { el.className = i < nr ? 'fertig' : i === nr ? 'jetzt' : ''; });
    app.querySelector('.buehne').innerHTML = Figur.svg(u.figur, 0);
    window.scrollTo(0, 0);
    lauf.pause = false;
    pausenKnopf();
    beginneWechsel();
  }

  // Erst ansagen und in die Haltung kommen, dann läuft die Zeit.
  function beginneWechsel() {
    const u = lauf.einheit.uebungen[lauf.nr];
    const text = `${u.name}. ${u.ansage}`;
    const luft = u.wechsel || 5;
    const lesezeit = text.length / 13;
    lauf.phase = 'wechsel'; lauf.t = 0; lauf.zuletzt = performance.now();
    lauf.bis = lesezeit + luft;
    const nr = lauf.nr;
    if (sprich(text, () => { if (lauf && lauf.nr === nr && lauf.phase === 'wechsel') lauf.bis = lauf.t + luft; })) {
      lauf.bis = lesezeit * 1.8 + luft; // Notbremse, falls das Sprachende nie gemeldet wird
    }
    anzeige();
  }

  function takt() {
    if (!lauf) return;
    const jetzt = performance.now(), dt = ((jetzt - lauf.zuletzt) / 1000) * TEMPO;
    lauf.zuletzt = jetzt;
    if (lauf.pause) return;
    const vorher = lauf.t;
    lauf.t += dt;
    const u = lauf.einheit.uebungen[lauf.nr];
    if (lauf.phase === 'wechsel') {
      if (lauf.t >= lauf.bis) { still(); gong(); lauf.phase = 'halten'; lauf.t = 0; }
    } else {
      const h = u.hinweise.find(([s]) => s > vorher && s <= lauf.t);
      if (h) { sprich(h[1]); app.querySelector('#text').textContent = h[1]; }
      if (lauf.t >= u.dauer) { gong(); return gehe(lauf.nr + 1); }
    }
    anzeige();
  }

  function anzeige() {
    const u = lauf.einheit.uebungen[lauf.nr];
    const rest = Math.max(0, Math.ceil(lauf.phase === 'halten' ? u.dauer - lauf.t : u.dauer));
    app.querySelector('.zeit b').textContent = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
    let a = '';
    if (lauf.pause) a = 'Pause';
    else if (lauf.phase === 'wechsel') a = 'In Ruhe einrichten';
    else if (u.zyklus) a = u.atem[(lauf.t % u.zyklus) < u.zyklus / 2 ? 0 : 1];
    const el = app.querySelector('.atem');
    if (el.textContent !== a) el.textContent = a;
  }

  // Bewegte Übungen: Die Figur gibt den Atemrhythmus vor.
  function bild() {
    if (!lauf) return;
    const u = lauf.einheit.uebungen[lauf.nr];
    if (u.zyklus && !lauf.pause) {
      const zeit = lauf.t + ((performance.now() - lauf.zuletzt) / 1000) * TEMPO;
      const s = app.querySelector('.buehne svg');
      if (s) s.innerHTML = Figur.innen(u.figur, (1 - Math.cos((zeit / u.zyklus) * 2 * Math.PI)) / 2);
    }
    requestAnimationFrame(bild);
  }

  function pausenKnopf() { app.querySelector('#pause').textContent = lauf.pause ? 'Fortsetzen' : 'Pause'; }
  function pausiere(an) {
    if (!lauf || lauf.pause === an) return;
    lauf.pause = an;
    lauf.zuletzt = performance.now();
    if (an) still(); else { wach(); if (lauf.phase === 'wechsel') beginneWechsel(); }
    pausenKnopf(); anzeige();
  }

  function stopp() { if (lauf) clearInterval(lauf.uhr); lauf = null; still(); schlaf(); }
  function beende() { stopp(); start(); }

  function geschafft() {
    stopp();
    const mal = speicher.lies('fertig', 0) + 1;
    speicher.setze('fertig', mal);
    zeige(`<div class="stapel">${Figur.svg({ von: 'armeHoch' })}<h1>Geschafft!</h1>
      <p>${mal === 1 ? 'Das war deine erste Yoga-Einheit.' : `Das war deine ${mal}. Einheit.`} Bleib noch einen Moment sitzen und trink danach ein Glas Wasser.</p>
      <p class="leise">Zwei- bis dreimal pro Woche reicht völlig. Regelmäßig ist wichtiger als lang.</p></div>
      <div class="unten"><button class="haupt">Fertig</button></div>`);
    sprich('Geschafft. Schön, dass du dir die Zeit genommen hast.');
    bei('.haupt', () => { still(); start(); });
  }

  // Anruf, Sperre oder App-Wechsel: anhalten statt weiterlaufen
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausiere(true); });

  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  speicher.lies('begruesst', false) ? start() : gruss();
})();

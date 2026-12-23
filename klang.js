// Stimme (Aufnahmen in stimme.js), Klangschale und eine leise Klangfläche, die im Gerät entsteht.
const Klang = (function () {
  const lies = (k) => { try { return localStorage.getItem('yoga.' + k) !== 'false'; } catch { return true; } };
  const merke = (k, v) => { try { localStorage.setItem('yoga.' + k, v); } catch { /* privater Modus */ } };
  const an = { stimme: lies('stimme'), musik: lies('musik') };
  let ctx, summe, hall, flaeche, sprecher, laeuft = false, aktuelle = null;

  function start() {
    // Als Medienwiedergabe anmelden, sonst bleibt die Stimme bei stumm geschaltetem iPhone aus
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* ältere Geräte */ }
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        summe = ctx.createDynamicsCompressor(); summe.connect(ctx.destination);
        sprecher = ctx.createGain(); sprecher.connect(summe);
        const n = Math.floor(ctx.sampleRate * 3.5), b = ctx.createBuffer(2, n, ctx.sampleRate);
        for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let tief = 0; for (let i = 0; i < n; i++) { tief += ((Math.random() * 2 - 1) - tief) * 0.35; d[i] = tief * Math.pow(1 - i / n, 2.6); } }
        hall = ctx.createConvolver(); hall.buffer = b; const g = ctx.createGain(); g.gain.value = 0.55; hall.connect(g).connect(summe);
        const raum = ctx.createGain(); raum.gain.value = 0.05; sprecher.connect(raum).connect(hall); // ein Hauch Raum für die Stimme
        flaeche = ctx.createGain(); flaeche.gain.value = 0;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.Q.value = 0.3;
        f.connect(flaeche); flaeche.connect(summe); flaeche.connect(hall);
        // offener D-Akkord, jede Stimme schwillt in ihrem eigenen Tempo an und ab
        [[73.42, 0.3, 0.031], [110, 0.24, 0.043], [146.83, 0.2, 0.037], [220, 0.13, 0.053], [293.66, 0.075, 0.061], [329.63, 0.05, 0.047], [440, 0.035, 0.071]].forEach(([hz, laut, tempo], i) => {
          const g1 = ctx.createGain(); g1.gain.value = laut * 0.6;
          const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = tempo; lg.gain.value = laut * 0.4; l.connect(lg).connect(g1.gain); l.start(ctx.currentTime + i * 0.7);
          [-3, 3].forEach((c) => { const o = ctx.createOscillator(); o.type = i < 3 ? 'triangle' : 'sine'; o.frequency.value = hz; o.detune.value = c; o.connect(g1); o.start(); });
          g1.connect(f);
        });
      }
      ctx.resume();
    } catch { ctx = null; }
  }
  function pegel(v, zeit) { if (!ctx) return; const g = flaeche.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + zeit); }
  const soll = () => (laeuft && an.musik ? (aktuelle ? 0.05 : 0.1) : 0);

  // Klangschale: leicht verstimmte Teiltöne, die langsam schweben
  function schale(laut = 1) {
    if (!ctx || (!an.musik && !an.stimme)) return;
    const t = ctx.currentTime + 0.02;
    [[220, 0.2, 7], [220.9, 0.14, 7], [596, 0.085, 5], [598.3, 0.05, 4.5], [1122, 0.035, 3], [1790, 0.014, 1.6]].forEach(([hz, v, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * laut, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(summe); g.connect(hall); o.start(t); o.stop(t + d + 0.1);
    });
  }

  const aufnahme = (text) => (typeof STIMME === 'undefined' ? null : STIMME[text]);
  function still() {
    const war = aktuelle; aktuelle = null; if (!war) return;
    clearTimeout(war.wache); pegel(soll(), 1.5);
    if (war.quelle) { const t = ctx.currentTime, g = war.laut.gain; g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + 0.12); war.quelle.onended = null; war.quelle.stop(t + 0.15); }
  }
  // Gibt false zurück, wenn nicht gesprochen wird
  function sprich(text, fertig) {
    still(); const roh = aufnahme(text); if (!an.stimme || !ctx || !roh) return false;
    const ich = aktuelle = {};
    const ende = () => { if (aktuelle !== ich) return; clearTimeout(ich.wache); aktuelle = null; pegel(soll(), 2); if (fertig) fertig(); };
    const b = atob(roh), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i);
    pegel(soll(), 0.6);
    ctx.decodeAudioData(d.buffer, (ton) => {
      if (aktuelle !== ich) return;
      ich.quelle = ctx.createBufferSource(); ich.quelle.buffer = ton; ich.laut = ctx.createGain();
      ich.quelle.connect(ich.laut).connect(sprecher); ich.quelle.onended = ende; ich.quelle.start();
      ich.wache = setTimeout(ende, ton.duration * 1000 + 1500); // falls das Ende nie gemeldet wird
    }, ende);
    return true;
  }
  return {
    an, start, schale, sprich, still, spricht: () => !!aktuelle,
    musik(ja) { laeuft = ja; pegel(soll(), ja ? 5 : 1.5); },
    schalte(k) { an[k] = !an[k]; merke(k, an[k]); if (k === 'stimme' && !an.stimme) still(); pegel(soll(), 1); return an[k]; },
  };
})();

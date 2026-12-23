// Alle Texte der App. Hier kannst du alles gefahrlos anpassen.

const GRUSS = {
  titel: 'Frohe Weihnachten, Papa!',
  text: [
    'Die Matte hast du schon. Hier kommt der Rest: ein ruhiger Einstieg ins Yoga, Schritt für Schritt und nur für dich.',
    'Leg die Matte aus, stell das iPhone daneben und hör einfach zu.',
  ],
  unterschrift: '', // optional, erscheint unter dem Gruß
};

// So sieht die Figur aus. Farben als Hex-Wert, passend zu deinem Vater und seiner Matte.
const FIGUR = {
  hemd: '#C9573B',
  hose: '#34435F',
  haar: '#A6A8AB',
  haut: '#E0A585',
  matte: '#5E9A8A',
};

// ansage: wird vor der Übung vorgelesen · dauer: Sekunden · hinweise: [Sekunde, Text] während der Übung
// Achtung: name, ansage, leichter, hinweise, ein und aus werden vorgelesen. Die Aufnahmen liegen in stimme.js
// unter genau diesem Text. Wer hier etwas ändert, braucht eine neue Aufnahme, sonst bleibt es an der Stelle still.
// bewegung: Name des Ablaufs in bewegung.js · ein/aus: Worte zum Atem bei bewegten Übungen
const EINHEITEN = [
  {
    id: 'ankommen',
    titel: 'Ankommen',
    text: 'Zehn sanfte Übungen für Rücken, Hüfte und Schultern. Ideal für das erste Mal.',
    uebungen: [
      {
        name: 'Rückenlage', bewegung: 'ankommen', dauer: 60,
        ansage: 'Leg dich auf den Rücken und stell die Füße hüftbreit auf. Die Arme liegen locker neben dir.',
        leichter: 'Leg ein flaches Kissen unter den Kopf.',
        hinweise: [[4, 'Schließ die Augen, wenn du magst.'], [18, 'Atme ruhig durch die Nase ein und wieder aus.'], [38, 'Spür, wie der Rücken mit jedem Ausatmen schwerer wird.']],
      },
      {
        name: 'Knie zur Brust', bewegung: 'knieBrust', dauer: 50,
        ansage: 'Zieh nacheinander beide Knie zur Brust und halte sie locker mit den Händen.',
        leichter: 'Halte die Oberschenkel hinten fest, oder nimm nur ein Bein.',
        hinweise: [[5, 'Lass Kopf und Schultern am Boden.'], [22, 'Wenn es angenehm ist, schaukle ganz leicht nach links und rechts.']],
      },
      {
        name: 'Schulterbrücke', bewegung: 'bruecke', ein: 'Becken heben', aus: 'langsam senken', dauer: 60,
        ansage: 'Stell die Füße wieder auf, nah am Gesäß. Beim Einatmen hebst du das Becken, beim Ausatmen legst du den Rücken langsam wieder ab.',
        leichter: 'Heb das Becken nur ein paar Zentimeter.',
        hinweise: [[12, 'Drück die Füße fest in die Matte.'], [32, 'Bleib in deinem eigenen Atemrhythmus.'], [48, 'Noch einmal heben, dann leg den Rücken ab.']],
      },
      {
        name: 'Katze und Kuh', bewegung: 'katzeKuh', ein: 'Brust nach vorn', aus: 'Rücken rund', dauer: 80,
        ansage: 'Roll dich über die Seite und komm auf Hände und Knie. Beim Ausatmen machst du den Rücken rund wie eine Katze. Beim Einatmen hebst du die Brust und schaust leicht nach vorn.',
        leichter: 'Leg eine gefaltete Decke unter die Knie. Bei Druck im Handgelenk stütz dich auf die Fäuste.',
        hinweise: [[15, 'Die Hände stehen unter den Schultern, die Knie unter der Hüfte.'], [38, 'Beweg dich langsam und nur so weit, wie es sich gut anfühlt.'], [60, 'Noch ein, zwei Runden.']],
      },
      {
        name: 'Kindhaltung', bewegung: 'kind', dauer: 60,
        ansage: 'Schieb das Gesäß nach hinten zu den Fersen. Leg die Stirn ab und streck die Arme locker nach vorn.',
        leichter: 'Leg ein dickes Kissen zwischen Gesäß und Fersen und eins unter die Stirn. Bei Druck im Knie bleib lieber auf dem Rücken liegen.',
        hinweise: [[6, 'Das Gesäß muss die Fersen nicht berühren.'], [25, 'Atme weit in den unteren Rücken.'], [45, 'Lass die Schultern sinken.']],
      },
      {
        name: 'Berghaltung', bewegung: 'berg', dauer: 40,
        ansage: 'Komm langsam zum Stehen und nimm dir dafür Zeit. Stell die Füße hüftbreit auf und lass die Arme hängen.',
        leichter: 'Stell dich neben einen Stuhl oder an die Wand, falls du dich festhalten möchtest.',
        hinweise: [[5, 'Verteil dein Gewicht gleichmäßig auf beide Füße.'], [20, 'Werde nach oben lang und lass die Schultern sinken.']],
      },
      {
        name: 'Arme heben', bewegung: 'armeHeben', ein: 'Arme heben', aus: 'Arme senken', dauer: 60,
        ansage: 'Beim Einatmen hebst du die Arme nach vorn und oben. Beim Ausatmen senkst du sie langsam wieder.',
        leichter: 'Heb die Arme nur bis auf Schulterhöhe.',
        hinweise: [[13, 'Die Knie bleiben locker, der Bauch leicht angespannt.'], [35, 'Lass die Schultern unten, auch wenn die Arme oben sind.']],
      },
      {
        name: 'Halbe Vorbeuge', bewegung: 'halbeVorbeuge', dauer: 45,
        ansage: 'Beug die Knie leicht und neig dich mit langem Rücken nach vorn. Stütz die Hände auf die Oberschenkel.',
        leichter: 'Stütz die Hände auf eine stabile Stuhllehne, am besten steht der Stuhl an der Wand.',
        hinweise: [[6, 'Stütz dich oberhalb der Knie ab, nicht auf den Kniescheiben.'], [24, 'Mach den Rücken lang, vom Gesäß bis zum Scheitel.']],
      },
      {
        name: 'Lockere Vorbeuge', bewegung: 'vorbeuge', dauer: 35,
        ansage: 'Lass den Oberkörper mit gebeugten Knien weiter nach vorn sinken. Die Hände liegen auf den Schienbeinen oder hängen einfach.',
        leichter: 'Bleib in der halben Vorbeuge. Wird dir schwindelig, komm langsam hoch und setz dich hin.',
        hinweise: [[5, 'Du musst den Boden nicht erreichen.'], [15, 'Lass Kopf und Nacken locker hängen.'], [27, 'Stütz die Hände auf die Oberschenkel und komm langsam hoch.']],
      },
      {
        name: 'Schlussentspannung', bewegung: 'entspannung', dauer: 120,
        ansage: 'Leg dich zum Abschluss wieder auf den Rücken. Streck die Beine aus und leg die Arme neben den Körper. Jetzt gibt es nichts mehr zu tun.',
        leichter: 'Leg ein Kissen unter die Knie, das entlastet den unteren Rücken. Eine Decke hält dich warm.',
        hinweise: [[8, 'Lass die Füße nach außen fallen.'], [30, 'Entspann die Stirn, den Kiefer und die Schultern.'], [65, 'Lass den Atem einfach kommen und gehen.'], [102, 'Beweg langsam Finger und Zehen. Komm dann über die Seite zum Sitzen.']],
      },
    ],
  },
];

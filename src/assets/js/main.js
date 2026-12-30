const knopf = document.querySelector(".menue");
const nav = document.getElementById("nav");
knopf.addEventListener("click", () => {
  const offen = nav.classList.toggle("offen");
  knopf.setAttribute("aria-expanded", offen);
  knopf.textContent = offen ? "Schließen" : "Menü";
});

// Anfrageknöpfe der Preiskarten wählen das passende Interesse im Formular vor.
const wunsch = new URLSearchParams(location.search);
const auswahl = document.querySelector('select[name="leistung"]');
if (auswahl) {
  const ziel = wunsch.get("anliegen") === "makler" ? "Makler-Konditionen" : wunsch.get("paket");
  const option = ziel && [...auswahl.options].find((o) => o.text === ziel || o.text.endsWith(" " + ziel));
  if (option) {
    auswahl.value = option.value;
    auswahl.closest("label").hidden = false;
  }
}

const fehler = new URLSearchParams(location.search).get("fehler");
const hinweis = document.getElementById("fehler");
if (fehler && hinweis) {
  hinweis.hidden = false;
  if (fehler === "2") hinweis.textContent = "Die Nachricht konnte gerade nicht versendet werden. Bitte schreiben Sie direkt per E-Mail.";
}

// Bewegung: Inhalte gleiten beim Scrollen herein, Fotos öffnen sich von oben,
// Zahlen zählen hoch. Seiten mit Klasse „inszeniert“ nutzen inszenierung.js. Ohne Skript oder bei „Bewegung reduzieren“ bleibt alles statisch.
if (!document.body.classList.contains("inszeniert") && "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.documentElement.classList.add("anim");
  const text = [".seitenkopf h1", ".held-text > *", ".kopfzeile", "h2", ".anlauf", ".zahlen > div", ".karte",
    ".preise li", ".paketkarten > li", ".beratung", ".merkmale li", ".notiz", ".schritte li", ".regionen > div", ".riese", ".blase", ".projekt figure",
    ".fuss-gross > *", ".formular label", ".zweispaltig > p", ".liste li"];
  const bilder = [".held-quadrat img", ".teaser-raster figure", ".homestaging-gross", ".homestaging-paar figure"];
  const gewaehlt = new Set();
  const markiere = (auswahl, klasse) => auswahl.forEach((sel) => document.querySelectorAll(sel).forEach((el) => {
    if (gewaehlt.has(el) || el.matches(".bogen")) return;
    for (let p = el.parentElement; p; p = p.parentElement) if (gewaehlt.has(p)) return;
    gewaehlt.add(el);
    el.classList.add(klasse);
  }));
  markiere(bilder, "bildauftritt");
  markiere(text, "auftritt");
  // Geschwister nacheinander erscheinen lassen.
  gewaehlt.forEach((el) => {
    const nachbarn = [...el.parentElement.children].filter((k) => gewaehlt.has(k));
    el.style.setProperty("--verz", Math.min(nachbarn.indexOf(el) * 0.09, 0.45) + "s");
  });

  const zaehle = (b) => {
    const m = b.textContent.match(/^(\d+)(.*)$/s);
    if (!m) return;
    const ziel = Number(m[1]), rest = m[2], start = performance.now(), dauer = 1100;
    const schritt = (t) => {
      const f = Math.min((t - start) / dauer, 1);
      b.textContent = Math.round(ziel * (1 - Math.pow(1 - f, 3))) + rest;
      if (f < 1) requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  };

  const beobachter = new IntersectionObserver((eintraege) => {
    for (const e of eintraege) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("da");
      e.target.querySelectorAll(".zahlen b").forEach(zaehle);
      if (e.target.matches(".zahlen > div")) e.target.querySelectorAll("b").forEach(zaehle);
      beobachter.unobserve(e.target);
    }
  }, { rootMargin: "0px 0px -6% 0px" });
  // Was am Seitenende nie weit genug ins Bild kommt, erscheint spätestens unten.
  addEventListener("scroll", () => {
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2)
      gewaehlt.forEach((el) => el.classList.add("da"));
  }, { passive: true });
  gewaehlt.forEach((el) => beobachter.observe(el));
}

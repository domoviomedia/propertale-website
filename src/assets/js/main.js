const knopf = document.querySelector(".menue");
const nav = document.getElementById("nav");
knopf.addEventListener("click", () => {
  const offen = nav.classList.toggle("offen");
  knopf.setAttribute("aria-expanded", offen);
  knopf.textContent = offen ? "Schließen" : "Menü";
});

// Anfrage in Schritten: eine Frage pro Ansicht, ein Klick führt weiter. Ohne Skript stehen alle Fragen untereinander.
const anfrage = document.querySelector(".stufen");
if (anfrage) {
  const wunsch = new URLSearchParams(location.search);
  const waehle = (feld, teil) => {
    const radio = [...anfrage.elements[feld]].find((r) => r.value.includes(teil));
    if (radio) radio.checked = true;
  };
  // Anfrageknöpfe der Preiskarten beantworten eine Frage schon vorab, sie entfällt dann.
  const PAKETE = ["Essential", "Classic", "Complete", "Social Listing", "Premium Listing", "Luxury Estate"];
  const paket = wunsch.get("paket");
  let entfaellt = "", vorwahl = "";
  if (wunsch.get("anliegen") === "makler") {
    entfaellt = "warum"; vorwahl = "Makler-Konditionen"; waehle("warum", "Makler");
  } else if (paket === "Beratung") {
    entfaellt = "aendern"; vorwahl = "Beratung"; waehle("aendern", "Beratung");
  } else if (PAKETE.includes(paket)) {
    entfaellt = "aendern"; vorwahl = (PAKETE.indexOf(paket) < 3 ? "Fotos " : "Paket ") + paket;
    anfrage.querySelector('[data-stufe="aendern"]').disabled = true;
  }
  if (vorwahl) {
    anfrage.elements.leistung.value = vorwahl;
    const zeile = anfrage.querySelector(".vorwahl");
    zeile.querySelector("b").textContent = vorwahl;
    zeile.hidden = false;
  }

  const alle = [...anfrage.querySelectorAll(".stufe")];
  const stufen = alle.filter((s) => s.dataset.stufe !== entfaellt);
  const letzte = stufen.length - 1;
  const stand = anfrage.querySelector(".stand");
  const zurueck = anfrage.querySelector(".zurueck");
  const weiter = anfrage.querySelector(".weiter");
  const beantwortet = (s) => !!s.querySelector("input[type=radio]:checked");
  let jetzt = 0;
  const zeige = (ziel, fokus) => {
    // Nie über eine offene Frage hinaus, auch nicht mit der Vorwärts-Taste des Browsers.
    const offen = stufen.slice(0, letzte).findIndex((s) => !beantwortet(s));
    jetzt = Math.min(ziel, offen < 0 ? letzte : offen);
    alle.forEach((s) => { s.hidden = s !== stufen[jetzt]; });
    zurueck.hidden = jetzt === 0;
    weiter.hidden = jetzt === letzte || !beantwortet(stufen[jetzt]);
    stand.querySelector(".stand-text").textContent = `Schritt ${jetzt + 1} von ${stufen.length}`;
    stand.querySelector("i").style.width = ((jetzt + 1) / stufen.length) * 100 + "%";
    if (!fokus) return;
    stufen[jetzt].querySelector("legend").focus({ preventScroll: true });
    const karte = anfrage.closest(".notiz");
    const oben = karte.getBoundingClientRect().top;
    if (oben < 70 || oben > innerHeight * 0.4) karte.scrollIntoView();
  };
  const vor = () => {
    if (jetzt === letzte || !beantwortet(stufen[jetzt])) return;
    zeige(jetzt + 1, true);
    history.pushState({ schritt: jetzt }, "");
  };
  stand.hidden = false;
  zeige(0, false);
  history.scrollRestoration = "manual"; // sonst springt die Seite beim Zurückgehen aus dem Formular
  history.replaceState({ schritt: 0 }, "");
  // Zurück-Taste und Wischgeste führen eine Frage zurück statt von der Seite weg.
  addEventListener("popstate", (e) => zeige(e.state?.schritt ?? 0, true));
  zurueck.addEventListener("click", () => history.back());
  weiter.addEventListener("click", vor);
  // Mit der Maus oder dem Finger geht es sofort weiter, mit den Pfeiltasten erst über „Weiter“ oder Enter.
  let getippt = false;
  anfrage.addEventListener("pointerup", (e) => { getippt = !!e.target.closest(".wahl-karte"); });
  anfrage.addEventListener("click", (e) => {
    if (!e.target.matches("input[type=radio]")) return;
    weiter.hidden = false;
    if (getippt) { getippt = false; setTimeout(vor, 220); }
  });
  anfrage.addEventListener("keydown", (e) => {
    getippt = false;
    if (e.key === "Enter" && e.target.matches("input[type=radio]")) { e.preventDefault(); vor(); }
  });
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

// Inszenierte Seiten: Der Auftakt (Titel, Text, Knöpfe) steht nach gut einer halben Sekunde,
// damit Besucher aus Anzeigen nicht auf eine leere Fläche schauen.
// Titel Wort für Wort, Angaben Zeile für Zeile, Fotos aus wechselnden Richtungen,
// alles an die Scrollposition gekoppelt.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("sv");

  const $$ = (s) => [...document.querySelectorAll(s)];
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const weich = (t) => 1 - Math.pow(1 - t, 3);
  const fortschritt = (el, start, ende) => {
    const r = el.getBoundingClientRect(), h = innerHeight;
    const rest = Math.max(0, document.documentElement.scrollHeight - h - scrollY);
    const e = Math.max(h * ende, r.top - rest);          // höchste Position, die das Element erreichen kann
    const s = Math.max(h * start, e + h * 0.25);
    return clamp((s - r.top) / (s - e));
  };
  // Was einmal erschienen ist, bleibt sichtbar, auch beim Zurückscrollen.
  const erreicht = new WeakMap();
  const einmal = (el, p) => { const m = Math.max(p, erreicht.get(el) || 0); erreicht.set(el, m); return m; };

  // Überschriften in Wörter zerlegen, Text mit Zeilenumbrüchen beibehalten.
  const zerlege = (el) => {
    const teile = [];
    const lauf = (knoten) => [...knoten.childNodes].forEach((k) => {
      if (k.nodeType === 3) {
        const frag = document.createDocumentFragment();
        k.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.append(t); return; }
          const s = document.createElement("span"); s.className = t.includes("\u00ad") ? "sv-wort sv-trenn" : "sv-wort"; s.textContent = t; frag.append(s); teile.push(s);
        });
        k.replaceWith(frag);
      } else if (k.nodeType === 1 && !k.classList.contains("etikett")) lauf(k);
    });
    lauf(el);
    return teile;
  };

  const auftakt = $$(".held-text h1, .seitenkopf h1").map((el) => zerlege(el));
  auftakt.flat().forEach((w, i) => {
    w.style.transition = `opacity .6s cubic-bezier(.2,.7,.2,1) ${i * 0.04}s, transform .6s cubic-bezier(.2,.7,.2,1) ${i * 0.04}s`;
    requestAnimationFrame(() => requestAnimationFrame(() => { w.style.opacity = 1; w.style.transform = "none"; }));
  });

  const titel = $$("main h2").filter((el) => !el.closest(".schritte, .regionen")).map((el) => ({ el, woerter: zerlege(el) }));
  const zeilen = $$(".zahlen, .kaesten span, .merkmale, .blasen, .preise, .paketkarten, .pillen, .schritte, .regionen").map((el) => {
    const kinder = el.matches(".kaesten span") ? [el] : [...el.children];
    kinder.forEach((k) => k.classList.add("sv-zeile"));
    return { el, kinder };
  });
  const start = $$(".held-text .anlauf, .held-text .knoepfe");
  start.forEach((el, i) => {
    el.classList.add("sv-ein");
    el.style.transition = `opacity .6s ease ${0.2 + i * 0.1}s, transform .6s cubic-bezier(.2,.7,.2,1) ${0.2 + i * 0.1}s`;
    el.style.transform = "translateY(16px)";
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = 1; el.style.transform = "none"; }));
  });
  const ein = $$(".fuss-gross p, .riese, main .anlauf, main .kopfzeile, main .klein, .notiz, .beratung, .karte .text, .paketkarten > li .knopf, .projekt .schild")
    .filter((el) => !el.closest(".held-text"));
  ein.forEach((el) => el.classList.add("sv-ein"));
  const richtungen = ["rechts", "unten", "links", "oben"];
  const bilder = $$(".held-quadrat img, .karte .bild, .teaser-raster figure, .projekt figure, .homestaging-gross, .homestaging-paar figure, .film-rahmen").map((el, i) => ({ el, von: richtungen[i % 4] }));

  // Zahlen zählen hoch, wenn sie ins Bild kommen.
  const gezaehlt = new WeakSet();
  const zaehle = (b) => {
    const m = b.textContent.match(/^(\d+)(.*)$/s);
    if (!m || gezaehlt.has(b)) return;
    gezaehlt.add(b);
    const ziel = Number(m[1]), rest = m[2], start = performance.now();
    const schritt = (t) => { const f = Math.min((t - start) / 1100, 1); b.textContent = Math.round(ziel * weich(f)) + rest; if (f < 1) requestAnimationFrame(schritt); };
    requestAnimationFrame(schritt);
  };

  function zeichne() {
    titel.forEach(({ el, woerter }) => {
      const p = einmal(el, fortschritt(el, 0.98, 0.72)), n = woerter.length;
      woerter.forEach((w, i) => {
        const t = weich(clamp(p * (n * 0.5 + 1.2) - i * 0.5));
        w.style.opacity = t; w.style.transform = `translateY(${(1 - t) * 0.25}em)`;
      });
    });
    zeilen.forEach(({ el, kinder }) => {
      // Jede Zeile nach ihrer eigenen Position; nebeneinander stehende leicht nacheinander.
      let reihe = 0, oben = null;
      kinder.forEach((k) => {
        const top = k.offsetTop;
        reihe = oben !== null && Math.abs(top - oben) < 4 ? reihe + 1 : 0; oben = top;
        const lag = Math.min(reihe * 0.18, 0.5), p = einmal(k, fortschritt(k, 0.98, 0.8));
        const t = weich(clamp((p - lag) / (1 - lag)));
        k.style.opacity = t; k.style.transform = `translateY(${(1 - t) * 10}px)`;
        if (t > 0.3 && k.matches(".zahlen > div")) k.querySelectorAll("b").forEach(zaehle);

      });
    });
    ein.forEach((el) => {
      const t = weich(einmal(el, fortschritt(el, 0.98, 0.78)));
      el.style.opacity = t;
      if (!el.matches(".projekt .schild")) el.style.transform = `translateY(${(1 - t) * 16}px)`;
    });
    bilder.forEach(({ el, von }) => {
      const p = weich(einmal(el, fortschritt(el, 1, 0.6))), q = (100 * (1 - p)).toFixed(2);
      if (p >= 0.999) { el.style.clipPath = "none"; return; }
      el.style.clipPath = von === "links" ? `inset(0 ${q}% 0 0)` : von === "rechts" ? `inset(0 0 0 ${q}%)`
        : von === "oben" ? `inset(0 0 ${q}% 0)` : `inset(${q}% 0 0 0)`;
    });
  }

  let wartet = false;
  const anfordern = () => { if (!wartet) { wartet = true; requestAnimationFrame(() => { wartet = false; zeichne(); }); } };
  addEventListener("scroll", anfordern, { passive: true });
  addEventListener("resize", anfordern);
  zeichne();
})();

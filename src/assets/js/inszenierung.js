// Startseite: Titel Wort für Wort, Angaben Zeile für Zeile, Fotos aus wechselnden Richtungen,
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

  // Überschriften in Wörter zerlegen, Text mit Zeilenumbrüchen beibehalten.
  const zerlege = (el) => {
    const teile = [];
    const lauf = (knoten) => [...knoten.childNodes].forEach((k) => {
      if (k.nodeType === 3) {
        const frag = document.createDocumentFragment();
        k.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.append(t); return; }
          const s = document.createElement("span"); s.className = "sv-wort"; s.textContent = t; frag.append(s); teile.push(s);
        });
        k.replaceWith(frag);
      } else if (k.nodeType === 1 && !k.classList.contains("etikett")) lauf(k);
    });
    lauf(el);
    return teile;
  };

  const auftakt = $$(".held-text h1").map((el) => zerlege(el));
  auftakt.flat().forEach((w, i) => {
    w.style.transition = `opacity 1s cubic-bezier(.2,.7,.2,1) ${0.2 + i * 0.12}s, transform 1s cubic-bezier(.2,.7,.2,1) ${0.2 + i * 0.12}s`;
    requestAnimationFrame(() => requestAnimationFrame(() => { w.style.opacity = 1; w.style.transform = "none"; }));
  });

  const titel = $$("main h2").map((el) => ({ el, woerter: zerlege(el) }));
  const zeilen = $$(".zahlen > div, .kaesten span, .merkmale, .blasen, .preise, .paketkarten").map((el) => {
    const kinder = el.matches(".zahlen > div, .kaesten span") ? [el] : [...el.children];
    kinder.forEach((k) => k.classList.add("sv-zeile"));
    return { el, kinder };
  });
  const start = $$(".held-text .anlauf, .held-text .knoepfe");
  start.forEach((el, i) => {
    el.classList.add("sv-ein");
    el.style.transition = `opacity 1s ease ${0.7 + i * 0.2}s, transform 1s cubic-bezier(.2,.7,.2,1) ${0.7 + i * 0.2}s`;
    el.style.transform = "translateY(16px)";
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = 1; el.style.transform = "none"; }));
  });
  const ein = $$(".fuss-gross p, .riese, main .anlauf, main .kopfzeile, main .klein, .karte .text, .paketkarten > li .knopf, .projekt .schild")
    .filter((el) => !el.closest(".held-text"));
  ein.forEach((el) => el.classList.add("sv-ein"));
  const richtungen = ["rechts", "unten", "links", "oben"];
  const bilder = $$(".held-quadrat img, .karte .bild, .teaser-raster figure, .projekt figure").map((el, i) => ({ el, von: richtungen[i % 4] }));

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
      const p = fortschritt(el, 0.95, 0.5), n = woerter.length;
      woerter.forEach((w, i) => {
        const t = weich(clamp(p * (n * 0.5 + 1.2) - i * 0.5));
        w.style.opacity = t; w.style.transform = `translateY(${(1 - t) * 0.25}em)`;
      });
    });
    zeilen.forEach(({ el, kinder }) => {
      const p = fortschritt(el, 0.92, 0.45);
      kinder.forEach((k, i) => {
        const t = weich(clamp(p * (kinder.length + 0.8) - i));
        k.style.opacity = t; k.style.transform = `translateY(${(1 - t) * 10}px)`;
        if (t > 0.3 && k.matches(".zahlen > div")) k.querySelectorAll("b").forEach(zaehle);

      });
    });
    ein.forEach((el) => {
      const t = weich(fortschritt(el, 0.94, 0.6));
      el.style.opacity = t;
      if (!el.matches(".projekt .schild")) el.style.transform = `translateY(${(1 - t) * 16}px)`;
    });
    bilder.forEach(({ el, von }) => {
      const p = weich(fortschritt(el, 1, 0.4)), q = (100 * (1 - p)).toFixed(2);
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

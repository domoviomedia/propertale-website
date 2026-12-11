// Cookie-Hinweis, Meta-Pixel und Google-Ads-Messung. Beides lädt erst nach „Alle akzeptieren“.
// Die Wahl liegt nur im Browser (localStorage), „Cookie-Einstellungen“ im Fuß öffnet den Hinweis wieder.
(() => {
  const PIXEL = document.currentScript.dataset.pixel;
  const GOOGLE = document.currentScript.dataset.google || ""; // "AW-123/Label"
  const GOOGLE_ANRUF = document.currentScript.dataset.googleAnruf || ""; // eigene Conversion für Anruf-Klicks, darf fehlen
  // Neuer Schlüssel, seit Google dazukam: wer früher nur Meta zugestimmt hat, wird neu gefragt.
  const SCHLUESSEL = "propertale-einwilligung-2";
  if (!/^\d+$/.test(PIXEL || "")) return;
  // Gesperrter Speicher (z. B. strenge Privat-Modi): dann gilt „keine Wahl“, also kein Pixel.
  const lies = () => { try { return localStorage.getItem(SCHLUESSEL); } catch { return null; } };
  const merke = (w) => { try { localStorage.setItem(SCHLUESSEL, w); } catch { /* nur für diesen Besuch */ } };

  const ladePixel = () => {
    if (window.fbq) return;
    const f = (window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); });
    window._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
    const s = document.createElement("script");
    s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(s);
    fbq("init", PIXEL);
    fbq("track", "PageView");
    // Nach dem Absenden des Formulars landet man auf /danke/: das zählt als Anfrage.
    if (location.pathname === "/danke/") fbq("track", "Lead");
  };

  const ladeGoogle = () => {
    const [id] = GOOGLE.split("/");
    if (!/^AW-\d+$/.test(id) || window.gtag) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    // Zustimmung liegt vor (sonst wären wir nicht hier): Consent Mode entsprechend setzen.
    gtag("consent", "default", { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted", analytics_storage: "denied" });
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(s);
    gtag("js", new Date());
    gtag("config", id);
    if (location.pathname === "/danke/") gtag("event", "conversion", { send_to: GOOGLE });
  };

  // Klick auf eine Telefonnummer (Handy-Leiste, Kontakt, Fuß) zählt als Kontaktversuch.
  let anrufeZaehlen = false;
  const zaehleAnrufe = () => {
    if (anrufeZaehlen) return;
    anrufeZaehlen = true;
    document.addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest('a[href^="tel:"]')) return;
      if (window.fbq) fbq("track", "Contact");
      if (window.gtag && /^AW-\d+\/[\w-]+$/.test(GOOGLE_ANRUF)) gtag("event", "conversion", { send_to: GOOGLE_ANRUF });
    });
  };

  const ladeAlles = () => { ladePixel(); ladeGoogle(); zaehleAnrufe(); };

  const hinweis = () => {
    if (document.querySelector(".einwilligung")) return;
    const box = document.createElement("div");
    box.className = "einwilligung";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Cookie-Einstellungen");
    box.innerHTML = '<p>Darf ich mit Meta und Google messen, ob meine Werbung auf Instagram, Facebook und in der Google-Suche ankommt? ' +
      'Dabei setzen Meta und Google Cookies. Ohne Ihre Zustimmung wird nichts geladen. <a href="/datenschutz/">Datenschutz</a></p>' +
      '<div><button type="button" data-wahl="nein">Nur notwendige</button><button type="button" data-wahl="ja">Alle akzeptieren</button></div>';
    box.addEventListener("click", (e) => {
      const wahl = e.target.dataset && e.target.dataset.wahl;
      if (!wahl) return;
      const vorher = lies();
      merke(wahl);
      box.remove();
      if (wahl === "ja") ladeAlles();
      else if (vorher === "ja") location.reload(); // Widerruf: Geladenes sofort loswerden
    });
    document.body.append(box);
  };

  const wahl = lies();
  if (wahl === "ja") ladeAlles();
  else if (!wahl) hinweis();
  document.querySelectorAll(".cookie-wahl").forEach((b) => b.addEventListener("click", hinweis));
})();

// Cookie-Hinweis und Meta-Pixel. Der Pixel lädt erst nach „Alle akzeptieren“.
// Die Wahl liegt nur im Browser (localStorage), „Cookie-Einstellungen“ im Fuß öffnet den Hinweis wieder.
(() => {
  const PIXEL = document.currentScript.dataset.pixel;
  const SCHLUESSEL = "propertale-einwilligung";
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

  const hinweis = () => {
    if (document.querySelector(".einwilligung")) return;
    const box = document.createElement("div");
    box.className = "einwilligung";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Cookie-Einstellungen");
    box.innerHTML = '<p>Darf ich mit dem Meta-Pixel messen, ob meine Werbung auf Instagram und Facebook ankommt? ' +
      'Dabei setzt Meta Cookies. Ohne Ihre Zustimmung wird nichts geladen. <a href="/datenschutz/">Datenschutz</a></p>' +
      '<div><button type="button" data-wahl="nein">Nur notwendige</button><button type="button" data-wahl="ja">Alle akzeptieren</button></div>';
    box.addEventListener("click", (e) => {
      const wahl = e.target.dataset && e.target.dataset.wahl;
      if (!wahl) return;
      const vorher = lies();
      merke(wahl);
      box.remove();
      if (wahl === "ja") ladePixel();
      else if (vorher === "ja") location.reload(); // Widerruf: geladenen Pixel sofort loswerden
    });
    document.body.append(box);
  };

  const wahl = lies();
  if (wahl === "ja") ladePixel();
  else if (!wahl) hinweis();
  document.querySelectorAll(".cookie-wahl").forEach((b) => b.addEventListener("click", hinweis));
})();

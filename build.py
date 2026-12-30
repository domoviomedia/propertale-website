#!/usr/bin/env python3
"""Baut die statische Seite aus src/ nach public/. Nur Standardbibliothek.

Jede Datei in src/pages beginnt mit einer JSON-Zeile (Titel, Beschreibung, Pfad).
Platzhalter im Text:
  {{img:name|Alt-Text|sizes}}   Foto mit 800/1600er-Quelle
  {{hero:name|Alt-Text}}        wie img, aber sofort geladen
  {{preise:Gruppe}}             Preisliste aus src/preise.json
  {{stimmen}}                   Kundenstimmen aus src/stimmen.json (leer = nichts)
  {{tracking}}                  Datenschutz-Abschnitt passend zu META_PIXEL_ID
  {{mail}} {{tel}} {{tel_link}} {{site}}
"""
import hashlib
import json
import pathlib
import re
import shutil
from urllib.parse import quote
import subprocess
from html import escape

SITE = "https://propertale.de"
MAIL = "info@propertale.de"
TEL = "0171 8181922"
TEL_LINK = "+491718181922"
INSTAGRAM = "https://www.instagram.com/propertale.media/"
# Meta-Pixel (Instagram/Facebook-Werbung): Nummer aus dem Meta Events Manager hier eintragen.
# Leer = kein Pixel, kein Cookie-Hinweis, Datenschutz bleibt bei „Keine Cookies, kein Tracking“.
META_PIXEL_ID = "1361451829371936"
# Google Ads: Tag-ID/Conversion-Label der Aktion „Anfrage Kontaktformular“. Lädt nur mit derselben Einwilligung.
# Leer = kein Google-Tag.
GOOGLE_ADS = "AW-18557723323/5gPeCJe_xModELvFgZFF"
# Optional: eigene Conversion „Anruf-Klick“ (AW-…/Label). Leer = Anruf-Klicks zählt nur Meta.
GOOGLE_ADS_ANRUF = "AW-18557723323/knrWCJf5vcodELvFgZFF"

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
OUT = ROOT / "public"
NAV = [("/leistungen/", "Leistungen & Preise"), ("/referenzen/", "Referenzen"), ("/ablauf/", "Ablauf")]
PRICES = json.loads((SRC / "preise.json").read_text("utf-8"))
# Nur echte Kundenstimmen mit Einverständnis eintragen: [{"text": "...", "name": "...", "rolle": "..."}]
STIMMEN = json.loads((SRC / "stimmen.json").read_text("utf-8"))
if META_PIXEL_ID and not META_PIXEL_ID.isdigit():
    raise SystemExit("META_PIXEL_ID besteht nur aus Ziffern")
if GOOGLE_ADS and not re.fullmatch(r"AW-\d+/[A-Za-z0-9_-]+", GOOGLE_ADS):
    raise SystemExit("GOOGLE_ADS sieht aus wie AW-123/Label")
if GOOGLE_ADS_ANRUF and not re.fullmatch(r"AW-\d+/[A-Za-z0-9_-]+", GOOGLE_ADS_ANRUF):
    raise SystemExit("GOOGLE_ADS_ANRUF sieht aus wie AW-123/Label")
# Neue Fassung, neue Adresse: Browser laden geänderte Formatierung sofort.
CSS_VERSION = hashlib.sha256((SRC / "assets/css/style.css").read_bytes()).hexdigest()[:8]
JS_VERSION = hashlib.sha256((SRC / "assets/js/main.js").read_bytes()).hexdigest()[:8]
EINWILLIGUNG_VERSION = hashlib.sha256((SRC / "assets/js/einwilligung.js").read_bytes()).hexdigest()[:8]
# Seiten mit gestaffeltem Scroll-Aufbau (inszenierung.js) und ihre Klasse für seitenbezogene Gestaltung
INSZENIERT = {"/": "start", "/referenzen/": "referenzen", "/leistungen/": "leistungen", "/ablauf/": "ablauf",
              "/immobilienfotograf-rhein-main/": "region"}
INSZENIERUNG_VERSION = hashlib.sha256((SRC / "assets/js/inszenierung.js").read_bytes()).hexdigest()[:8]


def euro(value):
    text = f"{value:,.2f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    return text.removesuffix(",00") + " €"


def price_label(entry):
    label = euro(entry["price"])
    if entry["from"]:
        label = "ab " + label
    if entry["unit"] != "Pauschale":
        label += " / " + entry["unit"]
    return label


def price_table(group):
    rows = []
    for entry in (e for e in PRICES if e["group"] == group):
        title = entry["title"]
        text = f'<span>{escape(entry["text"])}</span>' if entry["text"] else ""
        rows.append(f'<li><div><strong>{escape(title)}</strong>{text}</div><b>{price_label(entry)}</b></li>')
    if not rows:
        raise SystemExit(f"Keine Preise für Gruppe {group}")
    return '<ul class="preise">' + "".join(rows) + "</ul>"


def paket_karten(group):
    """Preiskarten mit Leistungsliste und Anfrageknopf, das empfohlene Paket hervorgehoben."""
    karten = []
    for e in (e for e in PRICES if e["group"] == group):
        name = escape(e["title"])
        abzeichen = '<span class="abzeichen">Empfehlung</span>' if e.get("empfohlen") else ""
        merkmale = "".join(f"<li>{escape(m)}</li>" for m in e.get("features", []))
        karten.append(
            f'<li class="{"empfohlen" if e.get("empfohlen") else ""}">{abzeichen}<h3>{name}</h3>'
            f'<p class="zusatz">{escape(e["text"])}</p><b class="preis">{price_label(e)}</b>'
            f'<ul class="merkmale">{merkmale}</ul>'
            f'<a class="knopf" href="/kontakt/?paket={quote(e["title"])}#formular">{name} wählen</a></li>')
    if not karten:
        raise SystemExit(f"Keine Pakete für Gruppe {group}")
    return '<ul class="paketkarten">' + "".join(karten) + "</ul>"


def picture(name, alt, sizes="100vw", eager=False):
    load = 'fetchpriority="high"' if eager else 'loading="lazy" decoding="async"'
    return (f'<img src="/assets/img/{name}-1600.jpg" srcset="/assets/img/{name}-800.jpg 800w, '
            f'/assets/img/{name}-1600.jpg 1600w" sizes="{sizes}" width="1600" height="1066" '
            f'alt="{escape(alt)}" {load}>')


BOGEN = ('<svg class="bogen" viewBox="0 0 400 400" aria-hidden="true"><defs><path id="bogenpfad" '
         'd="M200,200 m-150,0 a150,150 0 1,1 300,0 a150,150 0 1,1 -300,0"/></defs><text><textPath href="#bogenpfad" '
         'textLength="930" lengthAdjust="spacing">REAL ESTATE STORIES · PROPERTALE · REAL ESTATE STORIES · PROPERTALE ·</textPath></text></svg>')


FILM = """<section class="block film">
  <div class="kopfzeile"><span class="etikett">// Immobilienfilm</span><span class="lab">60 Sekunden</span></div>
  <div class="film-raster">
    <div class="film-text">
      <h2>Ein Rundgang in einer Minute.</h2>
      <p class="anlauf">Altbau mit Dachgeschoss: Fassade, Details und Räume als kurzer Film für Exposé, Portale und Social Media.</p>
    </div>
    <figure class="film-rahmen">
      <video controls playsinline preload="none" poster="/assets/video/immobilienfilm-altbau-poster.jpg" width="1920" height="1080" aria-label="Immobilienfilm einer Altbauwohnung mit Dachgeschoss">
        <source src="/assets/video/immobilienfilm-altbau-720.mp4" type="video/mp4" media="(max-width: 799px)">
        <source src="/assets/video/immobilienfilm-altbau-1080.mp4" type="video/mp4">
      </video>
    </figure>
  </div>
</section>"""


def stimmen():
    if not STIMMEN:
        return ""
    karten = "".join(
        f'<figure class="stimme"><blockquote>„{escape(s["text"])}“</blockquote>'
        f'<figcaption><b>{escape(s["name"])}</b>{" · " + escape(s["rolle"]) if s.get("rolle") else ""}</figcaption></figure>'
        for s in STIMMEN)
    return ('<section class="block stimmen" style="border-top:1px solid var(--linie)">'
            '<div class="kopfzeile"><span class="etikett">// Kundenstimmen</span><span class="lab">Makler und Eigentümer</span></div>'
            f'<div class="stimmen-raster">{karten}</div></section>')


TRACKING_AUS = ("<h2>3. Keine Cookies, kein Tracking</h2>\n  <p>Diese Website setzt keine Cookies, nutzt keine "
                "Analyse-Werkzeuge und bindet keine Inhalte Dritter ein. Schriften und Bilder liegen auf dem eigenen Webspace.</p>")
# Entwurf, vor dem Einschalten selbst prüfen (oder prüfen lassen).
TRACKING_AN = ("<h2>3. Werbemessung mit Meta und Google, nur mit Ihrer Einwilligung</h2>\n  <p>Wenn Sie im Cookie-Hinweis "
               "„Alle akzeptieren“ wählen, lädt diese Website zwei Dienste, mit denen ich messe, ob meine Werbeanzeigen zu "
               "Besuchen und Anfragen führen:</p>\n  <ul>\n"
               "    <li><strong>Meta-Pixel</strong> der Meta Platforms Ireland Ltd., Merrion Road, Dublin 4, Irland, für "
               "Anzeigen auf Instagram und Facebook. Dafür sind Meta und ich gemeinsam verantwortlich (Art. 26 DSGVO). "
               "Weitere Informationen: https://www.facebook.com/privacy/policy/</li>\n"
               "    <li><strong>Google-Ads-Conversion-Tracking</strong> der Google Ireland Ltd., Gordon House, Barrow Street, "
               "Dublin 4, Irland, für Anzeigen in der Google-Suche. Weitere Informationen: https://policies.google.com/privacy</li>\n"
               "  </ul>\n  <p>Dabei werden Cookies gesetzt und Daten wie IP-Adresse, Browserangaben, besuchte Seiten, der Klick "
               "auf eine Anzeige, ein Klick auf die Telefonnummer und das Absenden einer Anfrage an Meta bzw. Google übermittelt, auch in die USA "
               "(Datenschutzrahmen EU-USA). Meta kann Anzeigen außerdem passenden Personen zeigen. Rechtsgrundlage ist Ihre "
               "Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Ohne Einwilligung wird nichts geladen. Ihre Wahl "
               "wird nur in Ihrem Browser gespeichert. Sie können sie jederzeit über „Cookie-Einstellungen“ unten auf jeder "
               "Seite widerrufen.</p>\n"
               "  <p>Ohne Einwilligung setzt diese Website keine Cookies, nutzt keine Analyse-Werkzeuge und bindet keine "
               "Inhalte Dritter ein. Schriften und Bilder liegen auf dem eigenen Webspace.</p>")


def fill(text):
    text = re.sub(r"\{\{img:([^|}]+)\|([^|}]+)(?:\|([^}]+))?\}\}",
                  lambda m: picture(m[1], m[2], m[3] or "100vw"), text)
    text = re.sub(r"\{\{hero:([^|}]+)\|([^}]+)\}\}", lambda m: picture(m[1], m[2], eager=True), text)
    text = re.sub(r"\{\{preise:([^}]+)\}\}", lambda m: price_table(m[1]), text)
    text = re.sub(r"\{\{pakete:([^}]+)\}\}", lambda m: paket_karten(m[1]), text)
    for key, value in {"stimmen": stimmen(), "tracking": TRACKING_AN if META_PIXEL_ID else TRACKING_AUS, "mail": MAIL, "tel": TEL, "tel_link": TEL_LINK, "site": SITE, "instagram": INSTAGRAM, "bogen": BOGEN, "film": FILM}.items():
        text = text.replace("{{" + key + "}}", value)
    if "{{" in text:
        raise SystemExit("Unbekannter Platzhalter: " + text[text.index("{{"):][:40])
    return text


HERO = "immobilienfoto-wintergarten-treppe"

# Wortmarke aus Documents/claude_skills/Propertale-Logo/wortmarke.svg (Work Sans als Pfade, A als Dach),
# direkt in die Seite gesetzt, damit sie die Textfarbe übernimmt.
WORDMARK = (SRC / "assets/img/wortmarke.svg").read_text("utf-8").strip().replace(
    "<svg ", '<svg class="wortmarke" aria-hidden="true" ', 1)

# Einzugsgebiet wie im Google-Unternehmensprofil, damit Suchmaschinen und KI-Assistenten
# überall dieselben Angaben finden.
CITIES = ["Frankfurt am Main", "Darmstadt", "Offenbach am Main", "Hanau", "Wiesbaden", "Mainz", "Aschaffenburg", "Groß-Umstadt"]
DISTRICTS = ["Landkreis Darmstadt-Dieburg", "Odenwaldkreis", "Main-Taunus-Kreis", "Hochtaunuskreis", "Landkreis Aschaffenburg"]
SERVICES = ["Immobilienfotografie", "Immobilienvideo", "Drohnenaufnahmen", "Luftbilder", "360°-Rundgang",
            "Virtuelles Homestaging", "Möbel digital entfernen", "Dämmerungsaufnahmen", "Social-Media-Reels für Immobilien", "Exposé-Fotos"]
DESCRIPTION = ("Propertale ist Immobilienfotografie von Fatih Gökce aus Groß-Umstadt: Fotos, Video und "
               "Drohnenaufnahmen für Makler, Bauträger und private Eigentümer im Rhein-Main-Gebiet, "
               "mit festen Preisen und Lieferung per Downloadlink in 48 Stunden.")


def offer(entry):
    spec = {"@type": "PriceSpecification", "priceCurrency": "EUR"}
    spec["minPrice" if entry["from"] else "price"] = entry["price"]
    return {"@type": "Offer", "priceSpecification": spec,
            "itemOffered": {"@type": "Service", "name": entry["title"], "description": "; ".join(entry.get("features", [])) or entry["text"] or entry["title"]}}


# Die Adresse steht im Impressum; hier nur der Ort, wie im Google-Profil (Dienstleister ohne Ladengeschäft).
BUSINESS = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    "@id": SITE + "/#business",
    "name": "Propertale",
    "alternateName": "Propertale Immobilienfotografie",
    "slogan": "Real Estate Stories & Visuals",
    "description": DESCRIPTION,
    "url": SITE + "/",
    "email": MAIL,
    "telephone": TEL_LINK,
    "image": f"{SITE}/assets/img/{HERO}-1600.jpg",
    "logo": SITE + "/assets/img/logo-512.png",
    "priceRange": "ab 219 €",
    "currenciesAccepted": "EUR",
    "paymentAccepted": "Überweisung",
    "address": {"@type": "PostalAddress", "postalCode": "64823", "addressLocality": "Groß-Umstadt",
                "addressRegion": "Hessen", "addressCountry": "DE"},
    "areaServed": [{"@type": "City", "name": c} for c in CITIES]
                  + [{"@type": "AdministrativeArea", "name": d} for d in DISTRICTS]
                  + [{"@type": "Place", "name": "Rhein-Main-Gebiet"}],
    "knowsAbout": SERVICES,
    "founder": {"@type": "Person", "@id": SITE + "/#fatih-goekce", "name": "Fatih Gökce",
                "jobTitle": "Immobilienfotograf", "worksFor": {"@id": SITE + "/#business"}},
    "contactPoint": {"@type": "ContactPoint", "contactType": "Anfragen und Buchung", "email": MAIL,
                     "telephone": TEL_LINK, "availableLanguage": ["de", "en"], "url": SITE + "/kontakt/"},
    "sameAs": [INSTAGRAM],
    "hasOfferCatalog": {"@type": "OfferCatalog", "name": "Leistungen und Preise",
                        "itemListElement": [offer(e) for e in PRICES]},
}


def faq(body):
    """Fragen und Antworten aus den h2/p-Paaren der FAQ-Seite, als Text ohne Markup."""
    def text(html):
        return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html)).strip()
    pairs = re.findall(r"<h2>(.*?)</h2>\s*<p>(.*?)</p>", body, re.S)
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": text(q), "acceptedAnswer": {"@type": "Answer", "text": text(a)}}
        for q, a in pairs]}


def structured_data(meta, body):
    path = meta["path"]
    if meta.get("noindex"):
        return []
    blocks = [BUSINESS]
    if path == "/":
        blocks.append({"@context": "https://schema.org", "@type": "WebSite", "@id": SITE + "/#website",
                       "name": "Propertale", "url": SITE + "/", "inLanguage": "de-DE",
                       "publisher": {"@id": SITE + "/#business"}})
    if meta.get("crumb"):
        blocks.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Start", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": meta["crumb"], "item": SITE + path},
        ]})
    if path == "/haeufige-fragen/":
        blocks.append(faq(body))
    return [json.dumps(b, ensure_ascii=False) for b in blocks]


def llms_txt():
    """Kurzer Steckbrief für KI-Assistenten (llmstxt.org), aus denselben Daten wie die Seite."""
    groups = {}
    for e in PRICES:
        groups.setdefault(e["group"], []).append(f'- {e["title"]}: {price_label(e)}'
                                                 + (f' – {e["text"]}' if e["text"] else ""))
    prices = "\n\n".join(f"### {g}\n" + "\n".join(lines) for g, lines in groups.items())
    return f"""# Propertale

> {DESCRIPTION}

Propertale ist ein Einzelunternehmen von Fatih Gökce, Immobilienfotograf in Groß-Umstadt (Hessen). \
Kleinunternehmer gemäß § 19 UStG, alle Preise sind Endpreise ohne Umsatzsteuer.

## Leistungen

{", ".join(SERVICES)}. Fotos, Video und Drohne entstehen in einem Termin vor Ort. Jedes Foto wird \
einzeln ausgewählt und bearbeitet. Lieferung per Downloadlink in 48 Stunden. \
Die Medien dürfen für die Vermarktung auf allen Kanälen genutzt werden (Exposé, Immobilienportale, Website, Social Media).

## Für wen

Immobilienmakler, Bauträger, Hausverwaltungen und private Eigentümer, die ihre Immobilie selbst verkaufen oder vermieten.

## Einzugsgebiet

{", ".join(CITIES)}, {", ".join(DISTRICTS)} und das gesamte Rhein-Main-Gebiet, \
unter anderem auch Dieburg, Babenhausen, Reinheim, Pfungstadt, Griesheim, Weiterstadt, Erbach, Michelstadt, \
Bad König, Hofheim, Bad Soden, Eschborn, Kelkheim, Bad Homburg, Oberursel, Königstein, Kronberg, Friedrichsdorf, \
Großostheim und Alzenau. \
Im ganzen Gebiet gilt dieselbe Preisliste.

## Preise

{prices}

## Kontakt

- Website: {SITE}/
- Anfrage: {SITE}/kontakt/
- E-Mail: {MAIL}
- Telefon: {TEL}
- Instagram: {INSTAGRAM}

## Seiten

- [Leistungen und Preise]({SITE}/leistungen/)
- [Referenzen]({SITE}/referenzen/)
- [Ablauf eines Shootings]({SITE}/ablauf/)
- [Immobilienfotograf Rhein-Main]({SITE}/immobilienfotograf-rhein-main/)
- [Häufige Fragen]({SITE}/haeufige-fragen/)
- [Impressum]({SITE}/impressum/)
"""


def last_change(file):
    """Datum der letzten Änderung laut Git, damit die Sitemap nicht bei jedem Build neu datiert."""
    day = subprocess.run(["git", "log", "-1", "--format=%cs", "--", str(file)], cwd=ROOT,
                         capture_output=True, text=True).stdout.strip()
    return f"<lastmod>{day}</lastmod>" if day else ""


def page(meta, body):
    path = meta["path"]
    nav = "".join(f'<a href="{href}"{" aria-current=page" if href == path else ""}>{escape(label)}</a>'
                  for href, label in NAV)
    robots = '<meta name="robots" content="noindex">' if meta.get("noindex") else ""
    ld = "".join(f'<script type="application/ld+json">{block}</script>' for block in structured_data(meta, body))
    preload = (f'<link rel="preload" as="image" href="/assets/img/{HERO}-1600.jpg" imagesizes="100vw" '
               f'imagesrcset="/assets/img/{HERO}-800.jpg 800w, /assets/img/{HERO}-1600.jpg 1600w">') if path == "/" else ""
    canonical = f'<link rel="canonical" href="{SITE}{path}">' if not meta.get("noindex") else ""
    # Startseite: eigener Scroll-Aufbau statt der normalen Einblendung
    seite = INSZENIERT.get(path)
    body_klasse = f' class="inszeniert {seite}"' if seite else ""
    inszenierung = (f'<script src="/assets/js/inszenierung.js?v={INSZENIERUNG_VERSION}" defer></script>\n'
                    if seite else "")
    # Handy: Anrufen und Anfrage immer erreichbar, außer dort, wo man schon anfragt.
    leiste = ("" if path in ("/kontakt/", "/danke/") else
              f'<div class="schnellleiste"><a href="tel:{TEL_LINK}">Anrufen</a><a href="/kontakt/">Zur Anfrage</a></div>\n')
    # Ruhiger Abschluss; auf Formular- und Danke-Seite ohne Aufforderung.
    schluss = ('<p>Immobilien sichtbar machen.</p></div>' if path in ("/kontakt/", "/danke/") else
               '<p class="schluss">Wenn dies das Ergebnis ist, das Sie sich wünschen, fragen Sie hier an.</p></div>'
               '<a class="knopf" href="/kontakt/#formular">Drei kurze Fragen</a>')
    einwilligung = (f'<script src="/assets/js/einwilligung.js?v={EINWILLIGUNG_VERSION}" data-pixel="{META_PIXEL_ID}" data-google="{GOOGLE_ADS}" data-google-anruf="{GOOGLE_ADS_ANRUF}" defer></script>\n'
                    if META_PIXEL_ID else "")
    cookie_link = '<br><button class="cookie-wahl" type="button">Cookie-Einstellungen</button>' if META_PIXEL_ID else ""
    return f"""<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(meta["title"])}</title>
<meta name="description" content="{escape(meta["description"])}">
{canonical}{robots}
<meta property="og:type" content="website">
<meta property="og:locale" content="de_DE">
<meta property="og:site_name" content="Propertale">
<meta property="og:title" content="{escape(meta["title"])}">
<meta property="og:description" content="{escape(meta["description"])}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}/assets/img/{HERO}-1600.jpg">
<meta property="og:image:width" content="1600">
<meta property="og:image:height" content="1066">
<meta property="og:image:alt" content="Helles Wohnhaus mit Wintergarten und Holztreppe, fotografiert von Propertale">
<meta name="twitter:card" content="summary_large_image">
{preload}
<meta name="author" content="Fatih Gökce, Propertale">
<meta name="geo.region" content="DE-HE">
<meta name="geo.placename" content="Groß-Umstadt">
<meta name="theme-color" content="#16150f">
<link rel="icon" href="/assets/img/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/Manrope.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/assets/css/style.css?v={CSS_VERSION}">
{ld}
</head>
<body{body_klasse}{' data-leiste' if leiste else ''}>
<a class="skip" href="#inhalt">Zum Inhalt</a>
<header class="kopf">
  <a class="marke" href="/" aria-label="Propertale, Startseite">{WORDMARK}</a>
  <button class="menue" aria-expanded="false" aria-controls="nav">Menü</button>
  <nav id="nav" aria-label="Hauptnavigation">{nav}<a class="anfrage" href="/kontakt/">Anfrage</a></nav>
</header>
<main id="inhalt">
{body}
</main>
<footer class="fuss">
  <div class="fuss-gross"><div><span class="etikett">Real Estate Stories</span>{schluss}{BOGEN}</div>
  <div class="fuss-spalten">
    <div><a class="marke" href="/" aria-label="Propertale, Startseite">{WORDMARK}</a><p>Immobilienfotografie<br>Rhein-Main-Gebiet</p></div>
    <div><a href="mailto:{MAIL}">{MAIL}</a><br><a href="tel:{TEL_LINK}">{TEL}</a><br><a href="{INSTAGRAM}" rel="noopener">Instagram @propertale.media</a></div>
    <div><a href="/immobilienfotograf-rhein-main/">Region</a><br><a href="/haeufige-fragen/">Häufige Fragen</a></div>
    <div><a href="/impressum/">Impressum</a><br><a href="/datenschutz/">Datenschutz</a><br><a href="/widerruf/">Widerruf</a>{cookie_link}</div>
  </div>
  <div class="fuss-unten"><span class="lab">© 2026 Propertale</span><span class="lab">Rhein-Main · Real Estate Stories &amp; Visuals</span></div>
</footer>
{leiste}<script src="/assets/js/main.js?v={JS_VERSION}" defer></script>
{inszenierung}{einwilligung}</body>
</html>
"""


def main():
    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree(SRC / "assets", OUT / "assets")
    for name in ("kontakt.php", ".htaccess", "robots.txt"):
        shutil.copy(SRC / name, OUT / name)
    # Schlüsseldatei für IndexNow (Bing, Yandex): beweist, dass Meldungen von dieser Website kommen.
    for key in SRC.glob("[0-9a-f]" * 32 + ".txt"):
        shutil.copy(key, OUT / key.name)
    # Bestätigungsdatei der Google Search Console, muss dauerhaft bleiben.
    for proof in SRC.glob("google*.html"):
        shutil.copy(proof, OUT / proof.name)

    urls = []
    for file in sorted((SRC / "pages").glob("*.html")):
        head, body = file.read_text("utf-8").split("\n", 1)
        meta = json.loads(head)
        html = page(meta, fill(body))
        target = OUT / "404.html" if meta["path"] == "/404/" else OUT / meta["path"].strip("/") / "index.html"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(html, "utf-8")
        if not meta.get("noindex"):
            urls.append(f"<url><loc>{SITE}{meta['path']}</loc>{last_change(file)}</url>")

    (OUT / "llms.txt").write_text(llms_txt(), "utf-8")
    (OUT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(urls) + "</urlset>\n", "utf-8")
    print(f"{len(urls)} Seiten in der Sitemap, Ausgabe in {OUT}")


if __name__ == "__main__":
    main()

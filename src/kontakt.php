<?php
// Nimmt das Anfrageformular entgegen und schickt es per Mail. Speichert nichts.
const EMPFAENGER = 'info@propertale.de';
const ABSENDER = 'website@propertale.de';

function weiter(string $ziel): void {
    header('Location: ' . $ziel, true, 303);
    exit;
}
function feld(string $name, int $max = 200): string {
    $wert = trim((string)($_POST[$name] ?? ''));
    return mb_substr(str_replace(["\r", "\n"], ' ', $wert), 0, $max);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    weiter('/kontakt/');
}
// Falle für Bots: Das Feld ist unsichtbar, Menschen lassen es leer.
if (!empty($_POST['website'])) {
    weiter('/danke/');
}

$name = feld('name');
$email = feld('email');
$nachricht = trim(mb_substr((string)($_POST['nachricht'] ?? ''), 0, 5000));
// Die Anfrage in Schritten schickt drei angeklickte Antworten und einen freiwilligen Kommentar.
if (isset($_POST['kommentar'])) {
    $kommentar = trim(mb_substr((string)$_POST['kommentar'], 0, 3000));
    // Wer über eine Preiskarte kommt, hat statt der ersten Frage schon ein Paket gewählt.
    $aendern = feld('aendern') ?: feld('leistung');
    $nachricht = $aendern === '' ? '' : "Was muss sich ändern?\n$aendern\n\n"
        . "Warum jetzt?\n" . (feld('warum') ?: 'keine Angabe') . "\n\n"
        . "Wann wollen Sie anfangen?\n" . (feld('start') ?: 'keine Angabe') . "\n\n"
        . "Kommentar:\n" . ($kommentar ?: 'keiner');
}
if ($name === '' || $nachricht === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    weiter('/kontakt/?fehler=1#formular');
}

$text = "Neue Anfrage über propertale.de\n\nName: $name\nE-Mail: $email\n";
foreach (['Telefon' => 'telefon', 'Firma' => 'firma', 'Immobilie / Ort' => 'objekt', 'Interesse' => 'leistung'] as $titel => $schluessel) {
    if (feld($schluessel) !== '') {
        $text .= "$titel: " . feld($schluessel) . "\n";
    }
}
$text .= "\n$nachricht\n";

$betreff = '=?UTF-8?B?' . base64_encode('Anfrage von ' . $name) . '?=';
$kopf = "From: Propertale Website <" . ABSENDER . ">\r\n"
    . "Reply-To: $email\r\n"
    . "Content-Type: text/plain; charset=UTF-8\r\n";

if (mail(EMPFAENGER, $betreff, $text, $kopf, '-f' . ABSENDER)) {
    weiter('/danke/');
}
weiter('/kontakt/?fehler=2#formular');

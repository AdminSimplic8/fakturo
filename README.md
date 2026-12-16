<div align="center">

<img src="build/icon.png" width="96" alt="Fakturo Logo">

# Fakturo

**Rechnungen & Kunden – einfach, lokal, schön.**

Eine Windows-App, mit der du in Sekunden professionelle Rechnungen erstellst,
deine Kunden und Produkte verwaltest und alles als **PDF**, **Word** oder **per E-Mail** verschickst.
Alle Daten bleiben auf deinem Computer – keine Cloud, kein Konto.

### [⬇️ Fakturo für Windows herunterladen](https://github.com/AdminSimplic8/fakturo/releases/latest/download/Fakturo-Setup.exe)

<sub>Windows 10 / 11 · 64-Bit · kostenlos</sub>

</div>

---

![Übersicht](docs/screenshots/uebersicht.png)

## Installation

1. **[Fakturo-Setup.exe herunterladen](https://github.com/AdminSimplic8/fakturo/releases/latest/download/Fakturo-Setup.exe)**
2. Doppelklick auf die Datei – Fakturo installiert sich automatisch und startet.
   Auf dem Desktop und im Startmenü erscheint eine Verknüpfung.

> **Hinweis zu „Der Computer wurde durch Windows geschützt“:**
> Der Installer ist (noch) nicht digital signiert. Windows zeigt deshalb beim ersten Start eine Warnung.
> Einfach auf **Weitere Informationen → Trotzdem ausführen** klicken.

Für Updates einfach die neue `Fakturo-Setup.exe` installieren – deine Daten bleiben erhalten.

## Funktionen

| | |
|---|---|
| 🧾 **Rechnungen** | Kunde wählen, Produkte oder freie Positionen hinzufügen, fertig. Live-Vorschau, automatische Rechnungsnummern (z. B. `RE-0001/2026`, Präfix, Trennzeichen und Startwert frei wählbar), automatisches Speichern, Status *offen / bezahlt / überfällig*. |
| 👥 **Kunden (CRM)** | Firma, Ansprechpartner, Adresse, E-Mail, Telefon, USt-IdNr., Notizen – plus Übersicht aller Rechnungen und Umsätze pro Kunde. |
| 📦 **Produkte** | Name und Preis genügen. Optional Einheit, Steuersatz und Beschreibung. |
| 🎨 **Einheitliche Vorlage** | Logo, Firmenkopf, Fußzeile mit Kontakt-, Bank- und Steuerdaten, Akzentfarbe, Einleitungs- und Schlusstext. Leistungsdatum, „Zahlbar bis“ und Anrede lassen sich in den Einstellungen ein- und ausblenden (Standard: aus). |
| % **Steuern** | Eigene Mehrwertsteuersätze (z. B. 19 %, 7 %, 0 %), Standardsatz, Kleinunternehmer-Regelung nach § 19 UStG. |
| 📄 **Export** | PDF und Word (.docx) – mehrseitig mit Seitenzahlen. |
| ✉️ **E-Mail** | Öffnet dein E-Mail-Programm mit Empfänger, Betreff und Text. Die PDF wird gleichzeitig gespeichert und der Ordner geöffnet. |
| 🔒 **100 % lokal** | Keine Cloud, keine Anmeldung, keine Internetverbindung nötig. |

<p align="center">
  <img src="docs/screenshots/rechnung.png" width="49%" alt="Rechnung erstellen">
  <img src="docs/screenshots/vorlage.png" width="49%" alt="Rechnungsvorlage">
</p>

## Neu in Version 1.0.4

- **Neues Format der Rechnungsnummer:** `RE-0001/2026`, also Präfix, vierstelliger Zähler und Jahr. Unter *Einstellungen → Rechnungsvorlage → Rechnungsnummer* lässt sich alles anpassen:
  - **Präfix** frei wählbar. Ist es leer, beginnt die Nummer direkt mit dem Zähler (`0001/2026`).
  - **Zeichen vor dem Jahr:** Schrägstrich (`/`) oder Bindestrich (`-`).
  - **Nächste Nummer** selbst setzen, z. B. `254`, um eine Nummernfolge aus einem anderen Programm fortzuführen.
  - Der Zähler beginnt **jedes Jahr automatisch neu bei 0001**. Maßgeblich ist das Jahr des Rechnungsdatums.
- Bereits vergebene Rechnungsnummern bleiben unverändert. Nach dem Update läuft der Zähler im laufenden Jahr weiter, z. B. von `RE-2026-0005` zu `RE-0006/2026`.
- In Dateinamen wird aus `/` ein `-`, z. B. `Rechnung RE-0001-2026 - Muster GmbH.pdf`, weil Windows keinen Schrägstrich in Dateinamen erlaubt.

## Neu in Version 1.0.3

- **Weniger Leistungsbedarf:** Die Farbflächen im Hintergrund bewegen sich nicht mehr dauerhaft. Im Leerlauf braucht Fakturo jetzt praktisch keine Rechenleistung (vorher etwa ein Viertel eines CPU-Kerns ohne Grafikkarte).
- **Kleiner:** Die Word-Bibliothek ist jetzt direkt in die App eingebaut, statt komplett mitgeliefert zu werden (installiert etwa 20 MB weniger).

## Neu in Version 1.0.2

- **Leistungsdatum** und **„Zahlbar bis“** erscheinen standardmäßig nicht mehr auf der Rechnung. Unter *Einstellungen → Rechnungsvorlage → Angaben auf der Rechnung* lassen sie sich einschalten.
- Die **Anrede** („Sehr geehrter Herr …“) über der Tabelle ist standardmäßig aus. Wer sie einschaltet, kann ihren Text frei festlegen, mit Platzhaltern wie `{anrede}` oder `{vorname}`.
- **Kopieren & Einfügen:** Ein Rechtsklick in ein Eingabefeld öffnet jetzt ein Menü mit Ausschneiden, Kopieren, Einfügen, Alles auswählen und Rechtschreibvorschlägen. Strg+C, Strg+V und Strg+X werden automatisch getestet.
- Wer die Standardtexte nie geändert hat, bekommt neue Fassungen: Der Schlusstext nennt kein Fälligkeitsdatum mehr, und die Einleitung beginnt mit einem Großbuchstaben. Eigene Texte bleiben unverändert.

## Wo liegen meine Daten?

Alles liegt übersichtlich in einem Ordner (in Fakturo unter *Einstellungen → Daten & Speicherort → Ordner öffnen*):

```
%APPDATA%\Fakturo\
├── Daten\            ← deine Daten als lesbare JSON-Dateien
│   ├── einstellungen.json
│   ├── kunden.json
│   ├── produkte.json
│   └── rechnungen.json   (+ automatische .bak-Sicherung des letzten Stands)
├── Rechnungen\       ← PDFs, die per E-Mail verschickt wurden (nach Jahr sortiert)
│   └── 2026\
└── System\           ← interne Dateien der App (Cache)
```

**Sicherung:** Einfach den Ordner `%APPDATA%\Fakturo` kopieren.
Bewusst *nicht* im Ordner „Dokumente“, weil Windows diesen oft automatisch mit OneDrive synchronisiert.

## E-Mail-Versand

„Per E-Mail senden“ nutzt einen `mailto:`-Link: Dein Standard-E-Mail-Programm (z. B. Outlook, Thunderbird, Windows Mail)
öffnet sich mit Empfänger, Betreff und Text. Aus technischen Gründen kann `mailto:` keine Anhänge mitgeben –
Fakturo speichert die PDF deshalb automatisch und öffnet den Ordner, sodass du sie per Drag & Drop in die E-Mail ziehst.

---

## Für Entwickler

**Technik:** Electron · React · TypeScript · Tailwind CSS · Motion · electron-vite · electron-builder (NSIS)

```
src/
├── main/                 Hauptprozess (Node.js)
│   ├── index.ts          Fenster, App-Start
│   ├── paths.ts          Ordnerstruktur unter %APPDATA%\Fakturo
│   ├── store.ts          JSON-Speicher mit sicherem Schreiben (tmp + .bak)
│   ├── ipc.ts            Schnittstelle zur Oberfläche (Speichern, Export, E-Mail)
│   └── export/
│       ├── pdf.ts        PDF über die eingebaute Chromium-Engine
│       └── docx.ts       Word-Datei mit der Bibliothek "docx"
├── preload/index.ts      sichere Brücke (window.api)
├── shared/               gemeinsamer Code
│   ├── types.ts          Datenmodell
│   ├── calc.ts           Summen, Steuern, Formatierung
│   ├── defaults.ts       Standardwerte
│   └── invoice-template.ts  ★ Rechnungsvorlage (HTML/CSS) für Vorschau + PDF
└── renderer/             Oberfläche (React)
```

**Eigene Rechnungsvorlage:** Layout für Vorschau und PDF in `src/shared/invoice-template.ts`,
für Word in `src/main/export/docx.ts`.

```bash
npm install          # Abhängigkeiten
npm run dev          # App im Entwicklungsmodus starten
npm run typecheck    # Typen prüfen
npm run build && node scripts/smoke-test.mjs   # automatischer Klick-Test inkl. PDF/Word/E-Mail
npm run dist:win     # Windows-Installer bauen → dist/Fakturo-Setup.exe
```

**Neue Version veröffentlichen:** Version in `package.json` erhöhen, dann

```bash
git tag v1.0.4 && git push --tags
```

GitHub Actions baut daraufhin auf einem Windows-Rechner den Installer, testet die App automatisch
und veröffentlicht `Fakturo-Setup.exe` als Release.

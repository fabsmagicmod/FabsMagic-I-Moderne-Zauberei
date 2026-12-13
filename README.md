# FabsMagic – Offizielle Webseite (Fabian Stucky)

Moderne, interaktive Web-Applikation für **FabsMagic – Fabian Stucky (Zauberkünstler & Illusionist)**.

## 1. Direkt-Link zum Weiterleiten (Live-Vorschau)
Die App kann direkt über folgenden öffentlichen Link geteilt und weitergeleitet werden:
- **Live-Link**: `https://ais-pre-2u5jhpjlt6pyqupwfqwzzo-831213278617.europe-west2.run.app`

---

## 2. Projekt exportieren (ZIP / GitHub / Cloud Run)
In **Google AI Studio** stehen oben rechts in der Werkzeugleiste folgende Export-Optionen bereit:
1. **Download ZIP**: Lädt den gesamten Quellcode inklusive aller Bilder (`public/assets/aistudio/...`), Konfigurationen und Stile als `.zip`-Datei herunter.
2. **Export to GitHub**: Überträgt das gesamte Projekt direkt in ein eigenes GitHub-Repository.
3. **Deploy to Cloud Run**: Veröffentlicht die Webseite als eigenständige Produktions-App auf Google Cloud.

---

## 3. Lokale Ausführung & Eigenes Hosting (z. B. Vercel, Netlify, IONOS, Strato, eigener Server)

### Voraussetzungen
- **Node.js** (Version 20 oder höher)

### Installation & Entwicklungsmodus
```bash
npm install
npm run dev
```
Die Webseite läuft anschließend unter `http://localhost:3000`.

### Produktions-Build erstellen (für Webhosting)
```bash
npm run build
```
Dadurch wird der fertige, optimierte Ordner `dist/` erzeugt.
- **Statisches Hosting (IONOS, Strato, Netlify, Vercel, Cloudflare Pages)**: Laden Sie einfach den Inhalt des `dist/`-Ordners hoch (Build-Befehl: `npm run build`, Output-Ordner: `dist`).
- **Node.js-Server**: Starten Sie den integrierten Express-Server (inkl. dynamischer `sitemap.xml` und `robots.txt`) mit:
  ```bash
  NODE_ENV=production npm start
  ```

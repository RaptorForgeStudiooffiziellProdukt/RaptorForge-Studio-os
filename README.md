# RaptorForge OS

RaptorForge OS ist das Betriebssystem von RaptorForge Studio für Node-Bots.

## Herunterladen und installieren

```bash
npm install @raptorforgestudio/raptorforge-os
```

Danach im Bot-Ordner einmal ausführen:

```bash
npx raptorforge-os
```

RaptorForge OS findet die Hauptdatei automatisch, zum Beispiel `index.js`, `Raptor.js`, `main.js` oder `bot.js`, baut sich automatisch in die Hauptdatei ein, erstellt eine Sicherung der alten Hauptdatei und startet den Bot.

Nur installieren, ohne den Bot zu starten:

```bash
npx raptorforge-os --nur-installieren
```

## Funktionen

- Datei-Wächter: Fehlende Dateien werden automatisch wieder hinzugefügt.
- Neuer Code wird erkannt und sofort übernommen.
- Notfallprogramm: Fehlerhafte Befehle werden automatisch gesperrt, `notfallprogramm.os` wird erstellt.
- Servicesperre: Bei einem gesamten Service-Fehler wird `servicesperre.os` erstellt und der gesamte Bot gesperrt.
- Die `.env` mit Bot-Token wird aus Sicherheitsgründen nicht kopiert.

## Entwickler

RaptorForge Studio
https://discord.gg/REEpDuCwn3

## Automatisch alles installieren

Beim Installieren von RaptorForge OS werden automatisch auch alle nötigen Pakete für Discord und Musik installiert:

- discord.js
- @discordjs/voice
- @snazzah/davey
- ffmpeg-static
- opusscript
- libsodium-wrappers

Damit ist auch die Musik-Wiedergabe im Sprachkanal vorbereitet.

## Session Manager

Mehrere Bots gleichzeitig mit demselben System laufen lassen:

```bash
npx raptorforge-os session
```

Beim ersten Mal eine neue Session erstellen, Bot-Token in der Konsole eintragen und Features wie Moderator, Musik oder Tickets ein- oder ausschalten. Alle Tokens stehen nur lokal in `.raptorforge-sessions/tokens.json` und werden nicht auf GitHub hochgeladen.

Direkte Befehle:

```bash
npx raptorforge-os session starten alle
npx raptorforge-os session beenden alle
npx raptorforge-os session liste
```

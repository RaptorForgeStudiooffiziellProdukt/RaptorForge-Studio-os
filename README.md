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

## Hosting Startbefehl

Wenn du ein Hosting verwendest, musst du beim Startbefehl das eingeben:

```bash
if [ -f /home/container/package.json ]; then /usr/local/bin/npm install; fi; if [ -f node_modules/@raptorforgestudio/raptorforge-os/raptorforge-os.js ]; then /usr/local/bin/node node_modules/@raptorforgestudio/raptorforge-os/raptorforge-os.js --nur-installieren; fi; if [ ! -f raptorforge-os.js ] && [ ! -d node_modules/@raptorforgestudio/raptorforge-os ]; then echo ""; echo "============================================================"; echo " RAPTORFORGE STUDIO - SERVICE GESPERRT"; echo "============================================================"; echo ""; echo "FEHLER: Kein Betriebssystem gefunden!"; echo "Das Service ist gesperrt."; echo "Du musst RaptorForge Studio OS installieren, damit das Service entsperrt wird."; echo ""; echo "Installation:"; echo "npm install @raptorforgestudio/raptorforge-os"; echo ""; echo "Status: GESPERRT"; echo "Fehlercode: RF-OS-404"; echo "============================================================"; exit 1; fi; /usr/local/bin/node /home/container/${JS_FILE:-index.js}
```

Damit wird zuerst das Paket installiert, die Datei `raptorforge-os.js` automatisch hinzugefügt, danach geprüft und nur gesperrt, wenn die Datei nach der Installation fehlt.

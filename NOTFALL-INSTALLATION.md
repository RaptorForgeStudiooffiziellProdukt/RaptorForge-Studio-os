# RaptorForge Studio OS - Notfall-Installation

Diese Datei ist nur für den Fall, dass die normale Installation nicht funktioniert.

## Normale Installation

```bash
npm install @raptorforgestudio/raptorforge-os
```

## Wenn die Installation nicht funktioniert

Wenn du ein Hosting verwendest, zum Beispiel https://bot-hosting.net/de, dann mache es von Hand:

1. Lade hier auf GitHub die Datei `raptorforge-os.js` herunter:
   https://github.com/RaptorForgeStudiooffiziellProdukt/RaptorForge-Studio-os/blob/main/raptorforge-os.js
2. Lade die Datei `raptorforge-os.js` in dein Hosting-Programm hoch, in den Ordner deines Bots, dort wo auch deine Hauptdatei liegt, zum Beispiel `index.js` oder `Raptor.js`.
3. Die package-Datei `package.json` ist auch hier auf GitHub drauf:
   https://github.com/RaptorForgeStudiooffiziellProdukt/RaptorForge-Studio-os/blob/main/package.json
   Die kannst du dir auch gleich herunterladen und in dein Hosting-Programm hochladen beziehungsweise hinzufügen.
4. Oder trage in deine eigene `package.json` bei `dependencies` ein:

```json
"@raptorforgestudio/raptorforge-os": "^2.7.0"
```

5. Starte den Server neu.

## package.json Beispiel

```json
{
  "name": "mein-bot",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": {
    "start": "node index.js"
  },
  "dependencies": {
    "@raptorforgestudio/raptorforge-os": "^2.7.0",
    "discord.js": "latest",
    "dotenv": "^17.2.3"
  },
  "engines": {
    "node": ">=22"
  }
}
```

## Wichtig

- Node.js 22 oder neuer muss eingestellt sein.
- Die Datei muss genau `raptorforge-os.js` heißen.
- Sie muss im selben Ordner wie deine Hauptdatei liegen.
- Danach den Server neu starten. RaptorForge Studio OS baut sich dann automatisch ein und prüft, ob es die neueste Version ist.

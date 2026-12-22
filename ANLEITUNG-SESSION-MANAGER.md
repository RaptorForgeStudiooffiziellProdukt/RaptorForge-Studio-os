# RaptorForge Studio OS - Anleitung Session Manager

Mit dem Session Manager kannst du mehrere Bots gleichzeitig mit demselben System laufen lassen.

## Voraussetzung

RaptorForge Studio OS muss installiert sein:

```bash
npm install @raptorforgestudio/raptorforge-os
```

Nach der Installation startet der Session Manager automatisch. Wenn nicht, starte ihn so:

```bash
npx raptorforge-os session
```

oder:

```bash
node raptorforge-os.js session
```

## Session erstellen

1. Starte den Session Manager.
2. Wähle `1` für Session erstellen.
3. Gib einen Namen für die Session ein, zum Beispiel `MeinBot`.
4. Gib den Bot-Token ein. Der Token wird nur in der Konsole eingegeben und automatisch in der Datei `.raptorforge-sessions/tokens.json` gespeichert. Teile den Token niemals im Chat oder auf GitHub.
5. Das System erkennt automatisch, welche Services es gibt, zum Beispiel Moderator, Musik, Tickets, Economy, Blacklist, Büro-Klingel, KI, Ankündigungen und Service.
6. Im Auswahlmenü kannst du mit den Zahlen die Features ein- und ausschalten. Mit `0` bist du fertig.

## Session starten

1. Starte den Session Manager.
2. Wähle `2` für Session starten.
3. Wähle deine Session aus. Der Bot läuft dann.

Alle Sessions auf einmal starten:

```bash
npx raptorforge-os session starten alle
```

## Session beenden

1. Starte den Session Manager.
2. Wähle `3` für Session beenden.
3. Wähle die Session aus. Der Bot wird gestoppt.

Alle Sessions auf einmal beenden:

```bash
npx raptorforge-os session beenden alle
```

## Session löschen

1. Starte den Session Manager.
2. Wähle `4` für Session löschen.
3. Wähle die Session aus. Sie wird gelöscht, auch ihr Token wird aus der Token-Datei entfernt.

## Features ein- und ausschalten

1. Starte den Session Manager.
2. Wähle `5` für Features ein-/ausschalten.
3. Wähle die Session und dann das Feature.

Oder direkt:

```bash
npx raptorforge-os session features MeinBot musik aus
npx raptorforge-os session features MeinBot musik an
```

Ist ein Feature ausgeschaltet, meldet der Bot bei diesem Service, dass er vom Host ausgeschaltet wurde.

## Sessions anzeigen

```bash
npx raptorforge-os session liste
```

## Wichtig

- Mehrere Bots können gleichzeitig laufen, jeder mit seiner eigenen Session und seinem eigenen Token.
- Alle Tokens stehen in `.raptorforge-sessions/tokens.json`. Diese Datei niemals hochladen oder teilen. Sie wird automatisch per `.gitignore` von GitHub ausgeschlossen.
- Node.js 22 oder neuer muss eingestellt sein.

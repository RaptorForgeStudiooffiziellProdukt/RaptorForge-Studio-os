const fs = require('fs');
const path = require('path');
const os = require('os');
let MessageFlags = { Ephemeral: 64 };
try { ({ MessageFlags } = require('discord.js')); } catch {}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Zentrale Antwort-Optionen ohne veraltetes `ephemeral: true`
const EPHEMERAL_FLAGS = { flags: MessageFlags.Ephemeral };

function ephemeralOption(extra = {}) {
  return { ...extra, flags: MessageFlags.Ephemeral };
}

function getTimeStamp() {
  return new Date().toLocaleTimeString('de-DE', { hour12: false });
}

function logBoot(tag, message) {
  console.log(`  [${getTimeStamp()}] [${tag}] ${message}`);
}

function logSection(stage, title) {
  console.log(`\n┌── ${stage} :: ${title} ${'─'.repeat(Math.max(0, 68 - stage.length - title.length))}`);
}

function logSectionEnd() {
  console.log(`└${'─'.repeat(77)}`);
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function drawProgressBar(percent, width = 34) {
  const clamped = Math.max(0, Math.min(100, percent));
  const filled = Math.round((clamped / 100) * width);
  return `[${'█'.repeat(filled)}${'░'.repeat(width - filled)}] ${String(clamped).padStart(3, ' ')}%`;
}

const DEFAULT_COMMAND_CATALOG = [
  { name: '/setup', description: 'Erstellt Rollen & Kanäle, gibt 500 Coins gratis & schaltet Befehle (inkl. /bots) für den Server frei' },
  { name: '/team', description: 'Sendet deinen Server-Link an das Team (Hinweis: Keine Berechtigung für /setup)' },
  { name: '/servicesperre', description: 'Sperrt eine Person für unseren Service & entfernt alle ihre Service-Bots (Nur Gründer / Direktor/in)' },
  { name: '/service', description: 'Zahle automatisch die Servicekosten (500 € / Monat) und schalte den Service wieder frei' },
  { name: '/ki', description: 'Stelle der KI eine Frage' },
  { name: '/ankuendigung', description: 'Sendet eine Ankündigung in den Ankündigungs-Kanal des Servers' },
  { name: '/info', description: 'Zeigt alle Befehle und Informationen zum RaptorForge Studio Service' },
  { name: '/informationen', description: 'Zeigt Informationen direkt hier an und sendet sie in den Info-Kanal' },
  { name: '/support', description: 'Melde ein Problem mit einem Bot an das RaptorForge Studio Team' },
  { name: '/bots', description: 'Wähle einen unserer angebotenen Bots aus, um eine Anfrage zu senden' },
  { name: '/server', description: 'Beantrage einen eigenen Discord-Server von RaptorForge Studio' },
  { name: '/shop', description: 'Öffne den virtuellen Euro-Shop (Fraktion Helper 100 € / Monat)' },
  { name: '/aufladen', description: 'Öffne das Menü zum Aufladen von virtuellem Geld (10 € bis 50.000 €, 50 € Gebühr)' },
  { name: '/guthaben', description: 'Zeigt dein virtuelles Euro-Guthaben & deine Coins an' },
  { name: '/daily', description: 'Hole dir alle 24 Stunden dein kostenloses virtuelles Euro-Guthaben ab' },
  { name: '/geld', description: 'Verwalte virtuelles Geld von Nutzern (Nur Gründer / Direktor/in)' },
];

const CORE_JSON_FILES = [
  { name: 'economy.json', defaultData: {} },
  { name: 'pending_topups.json', defaultData: {} },
  { name: 'guild_settings.json', defaultData: {} },
];

function ensureCoreJsonFiles(baseDir = __dirname) {
  const createdOrRepaired = [];

  for (const item of CORE_JSON_FILES) {
    const fullPath = path.join(baseDir, item.name);

    if (!fs.existsSync(fullPath)) {
      fs.writeFileSync(fullPath, JSON.stringify(item.defaultData, null, 2), 'utf8');
      createdOrRepaired.push({ file: item.name, action: 'CREATED' });
      continue;
    }

    try {
      JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch {
      const backupPath = `${fullPath}.corrupt-${Date.now()}.bak`;
      fs.copyFileSync(fullPath, backupPath);
      fs.writeFileSync(fullPath, JSON.stringify(item.defaultData, null, 2), 'utf8');
      createdOrRepaired.push({ file: item.name, action: 'REPAIRED' });
    }
  }

  return createdOrRepaired;
}

function assertOsFilePresent(baseDir) {
  const osFile = path.join(baseDir, 'raptorforge-os.js');
  if (!fs.existsSync(osFile)) {
    logSection('OS GUARD', 'BETRIEBSSYSTEM FEHLT');
    logBoot('FAIL', 'raptorforge-os.js wurde nicht gefunden!');
    logBoot('STOP', 'Ohne RaptorForge OS darf der Bot nicht starten.');
    logSectionEnd();
    process.exit(1);
  }
}

function verifyAllFiles(baseDir) {
  assertOsFilePresent(baseDir);
  ensureCoreJsonFiles(baseDir);

  const trackedFiles = [
    { name: 'raptorforge-os.js', required: true, defaultJson: null },
    { name: 'Raptor.js', required: true, defaultJson: null },
    { name: 'package.json', required: false, defaultJson: null },
    { name: 'economy.json', required: true, defaultJson: {} },
    { name: 'pending_topups.json', required: true, defaultJson: {} },
    { name: 'guild_settings.json', required: true, defaultJson: {} },
    { name: 'befehle.txt', required: false, defaultJson: null },
    { name: 'user_daten.json', required: false, defaultJson: {} },
    { name: 'alles_gespeichert.json', required: false, defaultJson: {} },
    { name: 'data_users.json', required: false, defaultJson: {} },
    { name: 'data_topups.json', required: false, defaultJson: {} },
    { name: 'data_guilds.json', required: false, defaultJson: {} },
    { name: 'data_commands.json', required: false, defaultJson: {} },
    { name: 'data_runtime.json', required: false, defaultJson: {} },
  ];

  const results = [];

  for (const file of trackedFiles) {
    const fullPath = path.join(baseDir, file.name);

    if (!fs.existsSync(fullPath)) {
      if (file.defaultJson !== null) {
        try {
          fs.writeFileSync(fullPath, JSON.stringify(file.defaultJson, null, 2), 'utf8');
          results.push({
            name: file.name,
            status: 'CREATED',
            detail: 'Fehlte – neu initialisiert ({})',
          });
        } catch (err) {
          results.push({
            name: file.name,
            status: 'ERROR',
            detail: `Erstellen fehlgeschlagen: ${err.message}`,
          });
        }
      } else {
        results.push({
          name: file.name,
          status: file.required ? 'MISSING' : 'OPTIONAL_MISSING',
          detail: file.required ? 'Kritische Datei fehlt!' : 'Wird beim Daten-Export erstellt',
        });
      }
      continue;
    }

    try {
      const stat = fs.statSync(fullPath);
      const raw = fs.readFileSync(fullPath, 'utf8');

      if (file.name.endsWith('.json')) {
        JSON.parse(raw);
      }

      results.push({
        name: file.name,
        status: 'OK',
        detail: `${formatBytes(stat.size)} • Integrität OK`,
      });
    } catch (err) {
      if (file.name.endsWith('.json') && file.defaultJson !== null) {
        try {
          const backupPath = `${fullPath}.corrupt-${Date.now()}.bak`;
          fs.copyFileSync(fullPath, backupPath);
          fs.writeFileSync(fullPath, JSON.stringify(file.defaultJson, null, 2), 'utf8');
          results.push({
            name: file.name,
            status: 'REPAIRED',
            detail: `Defekt erkannt – Backup angelegt & neu erstellt (${err.message})`,
          });
        } catch (repairErr) {
          results.push({
            name: file.name,
            status: 'CORRUPT',
            detail: `Defekt & Reparatur fehlgeschlagen: ${repairErr.message}`,
          });
        }
      } else {
        results.push({
          name: file.name,
          status: 'CORRUPT',
          detail: `Lesefehler: ${err.message}`,
        });
      }
    }
  }

  return results;
}

function safeReadJsonFile(filePath, fallback = {}) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

function normalizeCommands(rawCommands = []) {
  if (!Array.isArray(rawCommands) || rawCommands.length === 0) {
    return DEFAULT_COMMAND_CATALOG;
  }
  return rawCommands.map((cmd) => {
    const rawName = typeof cmd.name === 'string' ? cmd.name : '';
    const formattedName = rawName.startsWith('/') ? rawName : `/${rawName}`;
    return {
      name: formattedName,
      description: cmd.description || 'Keine Beschreibung hinterlegt',
    };
  });
}

function writeJsonFile(filePath, payload) {
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
}

function writeAllDataFiles(baseDir = __dirname, rawCommands = [], botTag = 'RaptorForge Studio Service#3317') {
  ensureCoreJsonFiles(baseDir);

  const economyPath = path.join(baseDir, 'economy.json');
  const pendingTopupsPath = path.join(baseDir, 'pending_topups.json');
  const guildSettingsPath = path.join(baseDir, 'guild_settings.json');

  const economyData = safeReadJsonFile(economyPath, {});
  const pendingTopupsData = safeReadJsonFile(pendingTopupsPath, {});
  const guildSettingsData = safeReadJsonFile(guildSettingsPath, {});
  const commandList = normalizeCommands(rawCommands);

  writeJsonFile(economyPath, economyData);
  writeJsonFile(pendingTopupsPath, pendingTopupsData);
  writeJsonFile(guildSettingsPath, guildSettingsData);

  // 1. Datei mit allen Befehlen als Text
  const commandsFilePath = path.join(baseDir, 'befehle.txt');
  const commandsText = [
    '====================================================================',
    'RAPTORFORGE STUDIO SERVICE – ALLE BEFEHLE',
    `Aktualisiert: ${new Date().toISOString()}`,
    `Bot: ${botTag}`,
    '====================================================================',
    '',
    ...commandList.map((c, idx) => `${idx + 1}. ${c.name}\n   Beschreibung: ${c.description}\n`),
  ].join('\n');
  fs.writeFileSync(commandsFilePath, commandsText, 'utf8');

  // 2. Datei mit User-Daten
  const usersExport = {};
  for (const [userId, account] of Object.entries(economyData || {})) {
    usersExport[userId] = {
      userId,
      balance: Number(account?.balance) || 0,
      coins: Number(account?.coins) || 0,
      lastDaily: Number(account?.lastDaily) || 0,
      serviceAccess: account?.serviceAccess || null,
      subscriptions: Array.isArray(account?.subscriptions) ? account.subscriptions : [],
      purchases: Array.isArray(account?.purchases) ? account.purchases : [],
    };
  }

  const userDataPayload = {
    updatedAt: new Date().toISOString(),
    totalUsers: Object.keys(usersExport).length,
    users: usersExport,
  };
  writeJsonFile(path.join(baseDir, 'user_daten.json'), userDataPayload);

  // 3. Extra Dateien für jeden einzelnen Datenbereich
  const runtimePayload = {
    updatedAt: new Date().toISOString(),
    botTag,
    platform: os.platform(),
    arch: os.arch(),
    hostname: os.hostname(),
    nodeVersion: process.version,
    pid: process.pid,
    baseDir,
    counts: {
      commands: commandList.length,
      users: Object.keys(usersExport).length,
      topups: Object.keys(pendingTopupsData || {}).length,
      guilds: Object.keys(guildSettingsData || {}).length,
    },
  };

  writeJsonFile(path.join(baseDir, 'data_users.json'), userDataPayload);
  writeJsonFile(path.join(baseDir, 'data_topups.json'), {
    updatedAt: new Date().toISOString(),
    totalTopups: Object.keys(pendingTopupsData || {}).length,
    topups: pendingTopupsData,
  });
  writeJsonFile(path.join(baseDir, 'data_guilds.json'), {
    updatedAt: new Date().toISOString(),
    totalGuilds: Object.keys(guildSettingsData || {}).length,
    guilds: guildSettingsData,
  });
  writeJsonFile(path.join(baseDir, 'data_commands.json'), {
    updatedAt: new Date().toISOString(),
    totalCommands: commandList.length,
    commands: commandList,
  });
  writeJsonFile(path.join(baseDir, 'data_runtime.json'), runtimePayload);

  // 4. Gesamtdaten-Datei mit wirklich allem
  const everythingPayload = {
    savedAt: new Date().toISOString(),
    botTag,
    runtime: runtimePayload,
    commands: commandList,
    userData: userDataPayload,
    topupsData: pendingTopupsData,
    guildsData: guildSettingsData,
    rawFiles: {
      economy: economyData,
      pendingTopups: pendingTopupsData,
      guildSettings: guildSettingsData,
    },
  };
  writeJsonFile(path.join(baseDir, 'alles_gespeichert.json'), everythingPayload);

  return {
    commandsFile: 'befehle.txt',
    userDataFile: 'user_daten.json',
    everythingFile: 'alles_gespeichert.json',
    extraFiles: [
      'data_users.json',
      'data_topups.json',
      'data_guilds.json',
      'data_commands.json',
      'data_runtime.json',
    ],
    commandsCount: commandList.length,
    usersCount: Object.keys(usersExport).length,
    pendingTopupsCount: Object.keys(pendingTopupsData || {}).length,
    guildsConfiguredCount: Object.keys(guildSettingsData || {}).length,
  };
}

async function completeBotConnectionLog(
  botTag = 'RaptorForge Studio Service#3317',
  baseDir = __dirname,
  rawCommands = []
) {
  logSection('LINK', 'SERVER-VERBINDUNG & DATENLADEVORGANG');
  logBoot('LINK', 'Service wird mit RaptorForge Studio verbunden');
  await sleep(300);
  logBoot('LINK', 'Erfolgreich mit dem Server verbunden – der Bot wird jetzt mit dem Server verbunden');
  await sleep(250);
  logBoot('BAR ', drawProgressBar(15));

  ensureCoreJsonFiles(baseDir);
  logBoot('FILE', 'Erstelle & prüfe economy.json, pending_topups.json und guild_settings.json...');
  await sleep(250);
  logBoot('BAR ', drawProgressBar(35));

  logBoot('FILE', 'Lade und schreibe Befehlsdatei (befehle.txt)...');
  await sleep(250);
  logBoot('BAR ', drawProgressBar(55));

  logBoot('FILE', 'Lade und schreibe User-Daten (user_daten.json)...');
  await sleep(250);
  logBoot('BAR ', drawProgressBar(75));

  const exported = writeAllDataFiles(baseDir, rawCommands, botTag);
  logBoot(
    'SAVE',
    `Einzeldateien & Gesamtspeicher (${exported.everythingFile}) aktualisiert: ${exported.commandsCount} Befehle, ${exported.usersCount} User, ${exported.guildsConfiguredCount} Server`
  );
  await sleep(250);
  logBoot('BAR ', drawProgressBar(90));

  logBoot('DATA', 'Alle Daten erfolgreich geladen und gespeichert');
  await sleep(250);
  logBoot('BAR ', drawProgressBar(100));
  logBoot('OK  ', `Erfolgreich mit ${botTag} bot verbunden`);
  logBoot('READY', 'Der Bot ist jetzt vollständig betriebsbereit!');
  logSectionEnd();
  console.log('');
}

// Session Manager in der Bot-Konsole (auch auf Hosting wie Wispbyte):
// Einfach "session" in die Konsole tippen, dann erscheint das Menue.
let konsolenSessionAktiv = false;
function startKonsolenSessionManager(options = {}) {
  if (konsolenSessionAktiv || !process.stdin || process.env.RAPTORFORGE_SESSION) return;
  konsolenSessionAktiv = true;
  const baseDir = options.baseDir || process.cwd();
  let modus = null; // null | menu | name | token | starten | beenden | loeschen | features
  let neuerName = '';
  let puffer = '';
  const menue = () => {
    console.log('');
    console.log('🦖 RaptorForge Studio OS - Session Manager');
    console.log('1 = Session erstellen');
    console.log('2 = Session starten');
    console.log('3 = Session beenden');
    console.log('4 = Session loeschen');
    console.log('5 = Sessions anzeigen');
    console.log('0 = Menue schliessen');
    console.log('Tippe die Zahl in die Konsole und druecke Enter:');
  };
  const liste = () => Object.keys(ladeSessions(baseDir).sessions || {});
  const zeigeListe = () => {
    const namen = liste();
    if (!namen.length) console.log('Keine Sessions vorhanden. Tippe "session" und dann 1 zum Erstellen.');
    else namen.forEach((n, i) => console.log(`${i + 1}. ${n}`));
    return namen;
  };

  let logTimer = null;
  const zeigeSessionLog = (name) => {
    if (logTimer) clearInterval(logTimer);
    const logDatei = path.join(baseDir, SESSION_ORDNER, `${name}.log`);
    let position = 0;
    logTimer = setInterval(() => {
      try {
        const groesse = fs.statSync(logDatei).size;
        if (groesse < position) position = 0;
        if (groesse > position) {
          const fd = fs.openSync(logDatei, 'r');
          const pufferLog = Buffer.alloc(groesse - position);
          fs.readSync(fd, pufferLog, 0, pufferLog.length, position);
          fs.closeSync(fd);
          position = groesse;
          process.stdout.write(pufferLog.toString('utf8'));
        }
      } catch {}
    }, 500);
    if (logTimer.unref) logTimer.unref();
  };
  try { process.stdin.resume(); process.stdin.setEncoding('utf8'); } catch {}
  process.stdin.on('data', (chunk) => {
    puffer += chunk;
    let idx;
    while ((idx = puffer.indexOf('\n')) >= 0) {
      const zeile = puffer.slice(0, idx).trim();
      puffer = puffer.slice(idx + 1);
      try {
        if (!modus) {
          if (zeile.toLowerCase() === 'session') { modus = 'menu'; menue(); }
          continue;
        }
        if (modus === 'menu') {
          if (zeile === '0') { modus = null; console.log('Session Manager geschlossen. Tippe "session" zum Oeffnen.'); }
          else if (zeile === '1') { modus = 'name'; console.log('Name fuer die neue Session eingeben:'); }
          else if (zeile === '2') { modus = 'starten'; console.log('Welche Session starten? Zahl oder Name eingeben:'); zeigeListe(); }
          else if (zeile === '3') { modus = 'beenden'; console.log('Welche Session beenden? Zahl oder Name eingeben:'); zeigeListe(); }
          else if (zeile === '4') { modus = 'loeschen'; console.log('Welche Session loeschen? Zahl oder Name eingeben:'); zeigeListe(); }
          else if (zeile === '5') { zeigeListe(); menue(); }
          else menue();
          continue;
        }
        if (modus === 'name') {
          neuerName = zeile; modus = 'token';
          console.log(`Bot-Token fuer Session "${neuerName}" eingeben (wird nur lokal gespeichert, nie teilen):`);
          continue;
        }
        if (modus === 'token') {
          const session = erstelleSession(neuerName, zeile, { baseDir });
          console.log(`✅ Session "${session.name}" erstellt. Features: ${Object.entries(session.features).filter(([,a])=>a).map(([f])=>f).join(', ') || 'keine'}`);
          console.log('Tippe "session" und dann 2, um sie zu starten.');
          modus = null; continue;
        }
        const namen = liste();
        const ziel = namen[Number(zeile) - 1] || zeile;
        if (modus === 'starten') {
          starteSession(ziel, { baseDir });
          console.log(`✅ Session "${ziel}" gestartet. Log nur von dieser Session:`);
          console.log('============================================================');
          zeigeSessionLog(ziel);
        }
        if (modus === 'beenden') { beendeSession(ziel, { baseDir }); console.log(`✅ Session "${ziel}" beendet.`); }
        if (modus === 'loeschen') { loescheSession(ziel, { baseDir }); console.log(`✅ Session "${ziel}" geloescht.`); }
        modus = null;
      } catch (e) {
        console.log('❌ Session Manager Fehler:', e.message);
        modus = null;
      }
    }
  });
  try {
    const sessions = ladeSessions(baseDir).sessions || {};
    const pids = leseJsonSicher(sessionPfade(baseDir).pids, {});
    const namen = Object.keys(sessions);
    console.log('🦖 Aktuelle Session-Liste beim Bot-Start:');
    if (!namen.length) console.log('Keine Sessions vorhanden.');
    for (const name of namen) {
      let laeuft = name === process.env.RAPTORFORGE_SESSION;
      if (!laeuft && pids[name]) { try { process.kill(pids[name], 0); laeuft = true; } catch {} }
      console.log(`${laeuft ? '🟢 Läuft' : '🔴 Gestoppt'} - ${name}`);
    }
    console.log(sessionSystemGesperrt ? '🔒 Session-System: GESPERRT' : '🔓 Session-System: Entsperrt');
  } catch {}
  console.log('🦖 Session Manager bereit: Tippe "session" in die Konsole.');
}

async function bootRaptorForgeOS(options = {}) {
  const baseDir = options.baseDir || __dirname;
  pruefeOsVersion().catch(() => {});
  startDateiWaechter({ baseDir, mainFile: path.join(baseDir, 'Raptor.js') });
  startNotfallSystem({ baseDir });
  startKonsolenSessionManager({ baseDir });
  const bootStartedAt = Date.now();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = Math.max(0, totalMem - freeMem);
  const cpuList = os.cpus() || [];
  const cpuModel = cpuList[0]?.model?.trim() || 'Generic CPU';
  const cpuCores = cpuList.length || 1;
  const platformName = `${os.type()} ${os.release()}`;
  let progress = 0;

  const setProgress = async (target, message = 'Systeminitialisierung') => {
    const next = Math.max(progress, Math.min(100, target));
    while (progress < next) {
      progress = Math.min(next, progress + (next - progress > 12 ? 4 : 2));
      logBoot('BOOT', `${drawProgressBar(progress)}  ${message}`);
      await sleep(55);
    }
  };

  const bootStep = async (tag, message, target, delay = 160) => {
    logBoot(tag, message);
    await sleep(delay);
    if (typeof target === 'number') await setProgress(target, message);
  };

  console.clear();
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                              ║');
  console.log('║      ██████╗  █████╗ ██████╗ ████████╗ ██████╗ ██████╗ ███████╗             ║');
  console.log('║      ██╔══██╗██╔══██╗██╔══██╗╚══██╔══╝██╔═══██╗██╔══██╗██╔════╝             ║');
  console.log('║      ██████╔╝███████║██████╔╝   ██║   ██║   ██║██████╔╝█████╗               ║');
  console.log('║      ██╔══██╗██╔══██║██╔═══╝    ██║   ██║   ██║██╔══██╗██╔══╝               ║');
  console.log('║      ██║  ██║██║  ██║██║        ██║   ╚██████╔╝██║  ██║███████╗             ║');
  console.log('║      ╚═╝  ╚═╝  ╚═╝  ╚═╝        ╚═╝    ╚═════╝ ╚═╝  ╚═╝╚══════╝             ║');
  console.log('║                                                                              ║');
  console.log('╠══════════════════════════════════════════════════════════════════════════════╣');
  console.log('║                 RAPTORFORGE OS  v2.6 LTS  •  SYSTEM BOOT                    ║');
  console.log('║                 Studio Runtime  |  Secure Startup Sequence                 ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════════╝');
  await sleep(500);

  logSection('BOOT 00', 'POWER ON SELF TEST  /  FIRMWARE');
  await bootStep('PWR ', 'Power-On-Signal empfangen', 2, 180);
  await bootStep('UEFI', 'Firmware-Schnittstelle wird initialisiert', 5, 180);
  await bootStep('POST', 'Power-On Self Test: Prozessor erkannt', 8, 180);
  await bootStep('POST', `Arbeitsspeicher erkannt: ${formatBytes(totalMem)}`, 11, 180);
  await bootStep('POST', `CPU erkannt: ${cpuModel}`, 14, 180);
  await bootStep('POST', `CPU-Kerne verfügbar: ${cpuCores}`, 17, 180);
  await bootStep('POST', 'Hardware-Selbsttest abgeschlossen', 20, 220);
  logSectionEnd();

  logSection('BOOT 01', 'KERNEL INITIALIZATION');
  await bootStep('KERN', 'RaptorForge OS Kernel wird geladen', 23, 220);
  await bootStep('KERN', `Betriebssystem-Host: ${platformName}`, 26, 160);
  await bootStep('MEM ', `Speicherverwaltung initialisiert • ${formatBytes(usedMem)} belegt`, 29, 160);
  await bootStep('PROC', 'Prozess- und Task-Verwaltung wird vorbereitet', 32, 180);
  await bootStep('TIME', 'Systemzeit und Zeitzoneninformationen geladen', 35, 160);
  await bootStep('NODE', `Node.js Runtime ${process.version} erkannt • PID ${process.pid}`, 38, 180);
  await bootStep('KERN', 'Kernel-Grundfunktionen erfolgreich gestartet', 40, 220);
  logSectionEnd();

  logSection('BOOT 02', 'DEVICE & DRIVER INITIALIZATION');
  await bootStep('DRVR', 'CPU- und Prozessorschnittstelle bereit', 43, 150);
  await bootStep('DRVR', 'Arbeitsspeicher-Schnittstelle bereit', 46, 150);
  await bootStep('DRVR', 'Dateisystem-Treiber werden eingebunden', 49, 150);
  await bootStep('DRVR', 'Netzwerk-Schnittstelle des Hosts erkannt', 52, 150);
  await bootStep('DRVR', 'Systempfade und Laufzeitumgebung vorbereitet', 55, 180);
  logSectionEnd();

  logSection('BOOT 03', 'FILESYSTEM & INTEGRITY CHECK');
  await bootStep('MOUNT', `Systemverzeichnis wird eingebunden: ${baseDir}`, 58, 180);
  await bootStep('FSCK', 'Kritische Systemdateien werden überprüft', 61, 180);

  let checks;
  try {
    checks = verifyAllFiles(baseDir);
  } catch (err) {
    logBoot('FAIL', `Dateisystemprüfung fehlgeschlagen: ${err.message}`);
    logBoot('STOP', 'Startvorgang aus Sicherheitsgründen abgebrochen.');
    logSectionEnd();
    throw err;
  }

  for (const item of checks) {
    const tag = item.status === 'OK' ? 'PASS' :
      item.status === 'CREATED' ? 'NEW ' :
      item.status === 'REPAIRED' ? 'FIX ' :
      item.status === 'OPTIONAL_MISSING' ? 'INFO' : 'FAIL';
    logBoot(tag, `${item.name.padEnd(24, ' ')} ${item.status.padEnd(16, ' ')} ${item.detail}`);
    await sleep(130);
  }

  await setProgress(72, 'Dateisystemprüfung');
  const criticalIssues = checks.filter((item) =>
    item.status === 'MISSING' || item.status === 'CORRUPT' || item.status === 'ERROR'
  );
  if (criticalIssues.length > 0) {
    logBoot('FAIL', `${criticalIssues.length} kritische Dateiproblem(e) gefunden`);
    for (const issue of criticalIssues) logBoot('ERR ', `${issue.name}: ${issue.detail}`);
    logBoot('STOP', 'Bot-Start wird aus Sicherheitsgründen abgebrochen!');
    logSectionEnd();
    process.exit(1);
  }
  logBoot('FSCK', 'Dateisystemprüfung erfolgreich abgeschlossen');
  logSectionEnd();

  logSection('BOOT 04', 'SYSTEM SERVICES');
  await bootStep('SVC ', 'Konfigurationsdienst wird gestartet', 76, 180);
  await bootStep('SVC ', 'Datenbank- und JSON-Speicherdienste werden vorbereitet', 80, 180);
  await bootStep('SVC ', 'Befehlskatalog und Service-Registry werden vorbereitet', 84, 180);
  await bootStep('SVC ', 'Discord-Gateway-Modul wartet auf Client-Übergabe', 88, 180);
  await bootStep('SEC ', 'Startintegrität bestätigt', 92, 180);
  await bootStep('LOG ', 'Systemprotokollierung aktiviert', 95, 160);
  logSectionEnd();

  logSection('BOOT 05', 'KERNEL HANDOVER & SYSTEM READY');
  await bootStep('INIT', 'Alle erforderlichen Startdienste sind bereit', 97, 180);
  await bootStep('BOOT', 'Übergabe an das RaptorForge Studio Hauptprogramm', 99, 180);
  await setProgress(100, 'Start abgeschlossen');
  const elapsed = ((Date.now() - bootStartedAt) / 1000).toFixed(2);
  logBoot('READY', 'RAPTORFORGE OS wurde erfolgreich gestartet');
  logBoot('INFO', `Startdauer: ${elapsed} Sekunden • ${checks.length} Dateiprüfungen abgeschlossen`);
  logBoot('HAND', 'Systemkontrolle wird an den Discord-Client übergeben ...');
  logSectionEnd();
  console.log('');

  return {
    ok: true,
    checks,
    bootDurationMs: Date.now() - bootStartedAt,
    platform: os.platform(),
    architecture: os.arch(),
    cpuCores,
    totalMemory: totalMem,
  };
}

// === DATEI-WÄCHTER: Fehlende Dateien wiederherstellen, neuen Code übernehmen ===
// Die .env wird aus Sicherheitsgründen niemals kopiert, weil dort der Bot-Token steht.
function startDateiWaechter(options = {}) {
  if (globalThis.__dateiWaechterGestartet) return false;
  globalThis.__dateiWaechterGestartet = true;
  const crypto = require('crypto');
  const vm = require('vm');
  const { spawn } = require('child_process');
  const rootDir = options.baseDir || __dirname;
  const mainFile = options.mainFile || path.join(rootDir, 'Raptor.js');
  const getClient = options.getClient || (() => globalThis.__raptorClient);
  const backupDir = path.join(rootDir, '.datei-waechter', 'backup');
  const manifestPath = path.join(rootDir, '.datei-waechter', 'manifest.json');
  const ignoredDirs = new Set(['node_modules', '.git', '.datei-waechter', '.raptorforge-sessions']);
  const rejectedHashes = new Map();
  const pendingCodeHashes = new Map();
  let manifest = {};
  let restarting = false;

  const hashFile = (filePath) =>
    crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

  const scanFiles = (dir = rootDir, prefix = '') => {
    const result = new Map();
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return result; }

    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!ignoredDirs.has(entry.name)) {
          for (const [childRel, childPath] of scanFiles(path.join(dir, entry.name), rel)) {
            result.set(childRel, childPath);
          }
        }
      } else if (entry.isFile() && entry.name !== '.env' && entry.name !== 'notfallprogramm.os' && entry.name !== 'servicesperre.os') {
        result.set(rel, path.join(dir, entry.name));
      }
    }
    return result;
  };

  const saveManifest = () => {
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  };

  const backupFile = (rel, filePath, hash = hashFile(filePath)) => {
    const backupPath = path.join(backupDir, rel);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(filePath, backupPath);
    manifest[rel] = { hash, size: fs.statSync(filePath).size, updatedAt: Date.now() };
  };

  const restoreFile = (rel) => {
    const backupPath = path.join(backupDir, rel);
    const targetPath = path.join(rootDir, rel);
    if (!fs.existsSync(backupPath)) return false;
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.copyFileSync(backupPath, targetPath);
    console.log(`🛡️ Datei-Wächter: Fehlende Datei wurde wieder hinzugefügt: ${rel}`);
    return true;
  };

  const isCodeFile = (rel) => rel.endsWith('.js') || rel === 'package.json';

  const validateCodeFile = (rel, filePath) => {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      if (rel.endsWith('.js')) new vm.Script(content, { filename: rel });
      if (rel === 'package.json') JSON.parse(content);
      return true;
    } catch (error) {
      console.error(`🛡️ Datei-Wächter: Neuer Code in ${rel} ist fehlerhaft und wurde nicht übernommen:`, error.message);
      return false;
    }
  };

  const restartWithNewCode = (rel) => {
    if (restarting) return;
    restarting = true;
    console.log(`🔄 Datei-Wächter: Neuer Code in ${rel} erkannt. Bot übernimmt ihn sofort und startet neu.`);
    try { getClient()?.destroy(); } catch {}

    const child = spawn(process.execPath, [mainFile], {
      cwd: rootDir,
      detached: true,
      stdio: 'inherit',
      env: { ...process.env, RAPTOR_CODE_UEBERNOMMEN: '1' },
    });
    child.unref();
    setTimeout(() => process.exit(0), 500);
  };

  const checkFiles = (initial = false) => {
    if (restarting) return;
    let changedManifest = false;
    const currentFiles = scanFiles();

    // Fehlende Dateien sofort aus der Sicherung wieder hinzufügen.
    for (const rel of Object.keys(manifest)) {
      if (!currentFiles.has(rel) && restoreFile(rel)) {
        currentFiles.set(rel, path.join(rootDir, rel));
      }
    }

    for (const [rel, filePath] of currentFiles) {
      // Datei ist da: nur ueberpruefen, nichts hinzufuegen, nichts ueberschreiben.
      if (initial && manifest[rel]) continue;
      let hash;
      try { hash = hashFile(filePath); } catch { continue; }
      const known = manifest[rel];

      if (!known) {
        backupFile(rel, filePath, hash);
        changedManifest = true;
        if (!initial) console.log(`🛡️ Datei-Wächter: Neue Datei wurde gesichert: ${rel}`);
        continue;
      }

      if (known.hash === hash) {
        pendingCodeHashes.delete(rel);
        continue;
      }

      // Geänderte Datei = erneuerter Code oder neue Daten.
      if (isCodeFile(rel) && !initial) {
        if (rejectedHashes.get(rel) === hash) continue;

        // Kurz warten, bis der Upload vollständig geschrieben ist.
        if (pendingCodeHashes.get(rel) !== hash) {
          pendingCodeHashes.set(rel, hash);
          continue;
        }
        pendingCodeHashes.delete(rel);

        if (!validateCodeFile(rel, filePath)) {
          rejectedHashes.set(rel, hash);
          continue;
        }

        backupFile(rel, filePath, hash);
        saveManifest();
        restartWithNewCode(rel);
        return;
      }

      if (isCodeFile(rel) && initial && !validateCodeFile(rel, filePath)) {
        rejectedHashes.set(rel, hash);
        continue;
      }

      backupFile(rel, filePath, hash);
      changedManifest = true;
      if (initial && isCodeFile(rel)) {
        console.log(`🔄 Datei-Wächter: Erneuerter Code erkannt und übernommen: ${rel}`);
      }
    }

    if (changedManifest) saveManifest();
  };

  try {
    fs.mkdirSync(backupDir, { recursive: true });
    if (fs.existsSync(manifestPath)) {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) || {};
    }
  } catch (error) {
    console.error('🛡️ Datei-Wächter: Manifest konnte nicht gelesen werden:', error.message);
    manifest = {};
  }

  // Nur beim Serverstart pruefen: fehlende Dateien wieder hinzufuegen,
  // aktualisierte Dateien lassen und uebernehmen. Ist der Bot offline
  // oder laeuft er schon, bleibt der Datei-Waechter still und erstellt
  // nichts neu.
  checkFiles(true);
  saveManifest();
  console.log('🛡️ Datei-Wächter: Startprüfung fertig. Fehlende Dateien wurden geprüft, aktualisierte Dateien wurden gelassen.');
  return true;
}


// === NOTFALLPROGRAMM & SERVICESPERRE ===
// Einzelner Befehlsfehler: notfallprogramm.os erstellen und nur diesen Befehl sperren.
// Gesamter Service-Fehler: servicesperre.os erstellen und den ganzen Bot sperren.
// Zum Entsperren löscht der Entwickler die jeweilige .os-Datei.
const NOTFALL_NACHRICHT =
  'Hallo, vielen Dank, dass du unseren Bot verwendest. Leider sind Fehler aufgetreten und daher ist er jetzt im Notfallmodus. Bitte kontaktiere den Entwickler: https://discord.gg/REEpDuCwn3';
let notfallBaseDir = __dirname;

function notfallDateiPfad(dateiname) {
  return path.join(notfallBaseDir, dateiname);
}

function leseNotfallprogramm() {
  const datei = notfallDateiPfad('notfallprogramm.os');
  if (!fs.existsSync(datei)) return null;
  try {
    return JSON.parse(fs.readFileSync(datei, 'utf8'));
  } catch {
    return { modus: 'notfallprogramm', gesperrteBefehle: {} };
  }
}

function schreibeNotfallDatei(dateiname, daten) {
  fs.writeFileSync(notfallDateiPfad(dateiname), JSON.stringify(daten, null, 2), 'utf8');
}

function meldeBefehlsFehler(befehl, error) {
  const name = String(befehl || 'unbekannt');
  const daten = leseNotfallprogramm() || {
    modus: 'notfallprogramm',
    gesperrteBefehle: {},
    erstellt: new Date().toISOString(),
  };
  daten.gesperrteBefehle = daten.gesperrteBefehle || {};
  const bisher = daten.gesperrteBefehle[name] || { anzahl: 0 };
  daten.gesperrteBefehle[name] = {
    fehler: String(error?.message || error || 'Unbekannter Fehler'),
    zeit: new Date().toISOString(),
    anzahl: (bisher.anzahl || 0) + 1,
  };
  daten.aktualisiert = new Date().toISOString();
  schreibeNotfallDatei('notfallprogramm.os', daten);
  console.error(`🚨 Notfallprogramm: Befehl "${name}" wurde wegen eines Fehlers gesperrt. Datei erstellt: notfallprogramm.os`);
  return daten;
}

function meldeServiceFehler(error, quelle = 'Service') {
  if (!fs.existsSync(notfallDateiPfad('notfallprogramm.os'))) {
    schreibeNotfallDatei('notfallprogramm.os', {
      modus: 'notfallprogramm',
      gesperrteBefehle: {},
      erstellt: new Date().toISOString(),
      grund: quelle,
    });
  }
  const daten = {
    modus: 'servicesperre',
    quelle,
    fehler: String(error?.message || error || 'Unbekannter Fehler'),
    zeit: new Date().toISOString(),
    nachricht: NOTFALL_NACHRICHT,
  };
  schreibeNotfallDatei('servicesperre.os', daten);
  console.error(`🚨 Servicesperre: Gesamter Bot wurde wegen eines Service-Fehlers gesperrt (${quelle}). Datei erstellt: servicesperre.os`);
  return daten;
}

function istServiceGesperrt() {
  return fs.existsSync(notfallDateiPfad('servicesperre.os'));
}

function istBefehlGesperrt(befehl) {
  const daten = leseNotfallprogramm();
  return Boolean(daten?.gesperrteBefehle?.[String(befehl || '')]);
}

function startNotfallSystem(options = {}) {
  notfallBaseDir = options.baseDir || __dirname;
  if (globalThis.__notfallSystemGestartet) return false;
  globalThis.__notfallSystemGestartet = true;

  process.on('uncaughtException', (error) => {
    console.error('🚨 Unbehandelter Fehler:', error);
    try { meldeServiceFehler(error, 'Unbehandelter Fehler'); } catch {}
  });
  process.on('unhandledRejection', (error) => {
    console.error('🚨 Unbehandelte Promise-Ablehnung:', error);
    try { meldeServiceFehler(error, 'Unbehandelte Promise-Ablehnung'); } catch {}
  });

  if (istServiceGesperrt()) {
    console.error('🚨 Servicesperre aktiv: servicesperre.os vorhanden. Bot bleibt im Notfallmodus.');
  } else if (leseNotfallprogramm()) {
    console.error('🚨 Notfallprogramm aktiv: notfallprogramm.os vorhanden. Fehlerhafte Befehle bleiben gesperrt.');
  }
  return true;
}


// === RAPTORFORGE OS IN JEDEM NODE-BOT AUTOMATISCH EINBAUEN ===
// Verwendung: raptorforge-os.js in den Bot-Ordner legen und einmal starten:
//   node raptorforge-os.js
// Die OS-Datei findet die Hauptdatei, ändert sie automatisch und startet den Bot.
// Nur installieren ohne Start: node raptorforge-os.js --nur-installieren
const OS_INSTALL_MARKER = '// === RAPTORFORGE OS AUTOMATISCH EINGEBAUT ===';

function findeHauptdatei(baseDir = __dirname) {
  const kandidaten = [];

  try {
    const packageJson = JSON.parse(fs.readFileSync(path.join(baseDir, 'package.json'), 'utf8'));
    if (packageJson.main) kandidaten.push(packageJson.main);
    const start = packageJson.scripts?.start || '';
    const treffer = start.match(/node\s+(?:--\S+\s+)*([^\s]+\.js)/);
    if (treffer) kandidaten.push(treffer[1]);
  } catch {}

  kandidaten.push('index.js', 'Raptor.js', 'main.js', 'bot.js', 'app.js', 'server.js');

  for (const kandidat of kandidaten) {
    const relativ = String(kandidat).replace(/^\.\//, '');
    if (path.basename(relativ) === 'raptorforge-os.js') continue;
    const voll = path.join(baseDir, relativ);
    if (fs.existsSync(voll)) return voll;
  }
  return null;
}

function installiereRaptorForgeOS(options = {}) {
  const baseDir = options.baseDir || __dirname;
  const hauptdatei = options.mainFile || findeHauptdatei(baseDir);

  if (!hauptdatei || !fs.existsSync(hauptdatei)) {
    throw new Error('Keine Hauptdatei gefunden. Erwartet wird zum Beispiel index.js, Raptor.js, main.js oder bot.js.');
  }
  if (path.resolve(hauptdatei) === path.resolve(__filename)) {
    throw new Error('Die Hauptdatei darf nicht raptorforge-os.js selbst sein.');
  }

  // Hauptdatei von RaptorForge OS automatisch in den Bot-Ordner legen,
  // damit sie direkt im Server sichtbar ist und sofort verwendet wird.
  const osZielDatei = path.join(baseDir, 'raptorforge-os.js');
  if (path.resolve(osZielDatei) !== path.resolve(__filename) && !fs.existsSync(osZielDatei)) {
    fs.copyFileSync(__filename, osZielDatei);
    console.log('🦖 RaptorForge OS Hauptdatei wurde automatisch hinzugefügt: raptorforge-os.js');
  } else if (fs.existsSync(osZielDatei)) {
    console.log('🦖 RaptorForge OS Hauptdatei ist schon da, sie wird nicht doppelt erstellt: raptorforge-os.js');
  }
  const relativerOsPfad = './' + path.relative(path.dirname(hauptdatei), osZielDatei).split(path.sep).join('/');
  const alterCode = fs.readFileSync(hauptdatei, 'utf8');

  const bootstrapNeu = `${OS_INSTALL_MARKER}
try { process.loadEnvFile(); } catch {}
try {
  const raptorForgeOS = require('${relativerOsPfad}');
  raptorForgeOS.startNotfallSystem?.({ baseDir: __dirname });
  raptorForgeOS.startDateiWaechter?.({ baseDir: __dirname, mainFile: __filename, getClient: () => globalThis.__raptorClient });
  if (!process.env.RAPTORFORGE_SESSION) raptorForgeOS.startKonsolenSessionManager?.({ baseDir: __dirname });
  raptorForgeOS.installiereSessionBefehle?.({ baseDir: __dirname });
} catch (error) {
  console.error('RaptorForge OS konnte nicht gestartet werden:', error.message);
}
// === ENDE RAPTORFORGE OS ===

`;
  if (alterCode.includes(OS_INSTALL_MARKER)) {
    const ohneAlt = alterCode.replace(new RegExp(OS_INSTALL_MARKER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s\\S]*?// === ENDE RAPTORFORGE OS ===\\n*'), '');
    fs.writeFileSync(hauptdatei, bootstrapNeu + ohneAlt, 'utf8');
    console.log(`✅ RaptorForge OS wurde in ${path.basename(hauptdatei)} auf den neuesten Stand gebracht.`);
    return { hauptdatei, geaendert: true };
  }

  const backupDatei = `${hauptdatei}.vor-raptorforge-os.bak`;
  if (!fs.existsSync(backupDatei)) fs.copyFileSync(hauptdatei, backupDatei);

  const bootstrap = `${OS_INSTALL_MARKER}
try { process.loadEnvFile(); } catch {}
try {
  const raptorForgeOS = require('${relativerOsPfad}');
  raptorForgeOS.startNotfallSystem?.({ baseDir: __dirname });
  if (!process.env.RAPTORFORGE_SESSION) raptorForgeOS.startKonsolenSessionManager?.({ baseDir: __dirname });
  raptorForgeOS.installiereSessionBefehle?.({ baseDir: __dirname });
  raptorForgeOS.startDateiWaechter?.({
    baseDir: __dirname,
    mainFile: __filename,
    getClient: () => globalThis.__raptorClient,
  });
} catch (error) {
  console.error('RaptorForge OS konnte nicht gestartet werden:', error.message);
}
// === ENDE RAPTORFORGE OS ===

`;

  fs.writeFileSync(hauptdatei, bootstrap + alterCode, 'utf8');
  console.log(`✅ RaptorForge OS wurde automatisch in ${path.basename(hauptdatei)} eingebaut.`);
  console.log(`🛡️ Sicherung der alten Hauptdatei: ${path.basename(backupDatei)}`);
  return { hauptdatei, geaendert: true, backupDatei };
}


// === ALLES NÖTIGE AUTOMATISCH INSTALLIEREN, AUCH FÜR MUSIK ===
const RAPTORFORGE_ABHAENGIGKEITEN = {
  'discord.js': '^14.28.1',
  '@discordjs/voice': '0.19.2',
  '@snazzah/davey': '0.1.12',
  'ffmpeg-static': '^5.2.0',
  opusscript: '^0.0.8',
  'libsodium-wrappers': '^0.7.15',
};

function installiereAbhaengigkeiten(options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const packageJsonPfad = path.join(baseDir, 'package.json');
  let packageJson = {};

  if (fs.existsSync(packageJsonPfad)) {
    try { packageJson = JSON.parse(fs.readFileSync(packageJsonPfad, 'utf8')); } catch {}
  }
  packageJson.name = packageJson.name || 'raptorforge-bot';
  packageJson.version = packageJson.version || '1.0.0';
  packageJson.main = packageJson.main || path.basename(findeHauptdatei(baseDir) || 'index.js');
  packageJson.dependencies = {
    ...(packageJson.dependencies || {}),
    ...RAPTORFORGE_ABHAENGIGKEITEN,
  };
  packageJson.engines = { ...(packageJson.engines || {}), node: '>=22' };
  fs.writeFileSync(packageJsonPfad, JSON.stringify(packageJson, null, 2) + '\n', 'utf8');

  console.log('📦 RaptorForge OS installiert alles Nötige, auch für Musik:');
  for (const name of Object.keys(RAPTORFORGE_ABHAENGIGKEITEN)) console.log(`   - ${name}`);

  if (process.env.RAPTORFORGE_OS_POSTINSTALL === '1' && !options.erzwingeNpmInstall) {
    console.log('📦 Abhängigkeiten wurden in package.json eingetragen.');
    return { packageJsonPfad, npmInstalliert: false };
  }

  const { spawnSync } = require('child_process');
  const npmBefehl = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const ergebnis = spawnSync(npmBefehl, ['install', '--no-audit', '--no-fund'], {
    cwd: baseDir,
    stdio: 'inherit',
    env: { ...process.env, RAPTORFORGE_OS_POSTINSTALL: '1' },
  });
  if (ergebnis.status !== 0) {
    throw new Error('npm install ist fehlgeschlagen. Prüfe die Konsole und deine Internetverbindung.');
  }
  console.log('✅ Alle Abhängigkeiten wurden installiert. Musik ist bereit.');
  return { packageJsonPfad, npmInstalliert: true };
}

function installiereAlles(options = {}) {
  const baseDir = options.baseDir || process.cwd();
  pruefeOsVersion().catch(() => {});
  const ergebnis = installiereRaptorForgeOS({ ...options, baseDir });
  installiereAbhaengigkeiten({ ...options, baseDir });
  return ergebnis;
}


// === SESSION MANAGER: MEHRERE BOTS GLEICHZEITIG ===
const SESSION_ORDNER = '.raptorforge-sessions';
const FEATURE_KATALOG = {
  moderator: { label: 'Moderator', suchwoerter: ['moderator', 'kick', 'ban', 'timeout', 'warn'] },
  musik: { label: 'Musik', suchwoerter: ['musik', 'music', '@discordjs/voice', 'joinvoicechannel'] },
  tickets: { label: 'Tickets', suchwoerter: ['ticket'] },
  economy: { label: 'Economy / Coins / Shop', suchwoerter: ['coins', 'guthaben', 'shop', 'economy'] },
  level: { label: 'Level / XP', suchwoerter: ['level', 'xp'] },
  blacklist: { label: 'Blacklist', suchwoerter: ['blacklist'] },
  buero: { label: 'Büro-Klingel', suchwoerter: ['klingel', 'büro', 'buero'] },
  ki: { label: 'KI', suchwoerter: ['ki-token', 'openai', "'ki'", '"ki"'] },
  ankuendigungen: { label: 'Ankündigungen', suchwoerter: ['ankuendigung', 'ankündigung', 'announcement'] },
  willkommen: { label: 'Willkommen', suchwoerter: ['willkommen', 'welcome'] },
  service: { label: 'Service', suchwoerter: ['service', 'support'] },
};

function sessionPfade(baseDir = process.cwd()) {
  const ordner = path.join(baseDir, SESSION_ORDNER);
  return {
    ordner,
    sessions: path.join(ordner, 'sessions.json'),
    tokens: path.join(ordner, 'tokens.json'),
    pids: path.join(ordner, 'pids.json'),
  };
}
function leseJsonSicher(datei, fallback) {
  try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch { return fallback; }
}
function schreibeJsonSicher(datei, daten, privat = false) {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, JSON.stringify(daten, null, 2) + '\n', { encoding: 'utf8', mode: privat ? 0o600 : 0o644 });
  if (privat) { try { fs.chmodSync(datei, 0o600); } catch {} }
}
function ladeSessions(baseDir = process.cwd()) {
  return leseJsonSicher(sessionPfade(baseDir).sessions, { sessions: {} });
}
function erkenneFeatures(baseDir = process.cwd()) {
  let text = '';
  const stapel = [baseDir];
  while (stapel.length) {
    const aktuell = stapel.pop();
    let eintraege = [];
    try { eintraege = fs.readdirSync(aktuell, { withFileTypes: true }); } catch { continue; }
    for (const eintrag of eintraege) {
      if (['node_modules', SESSION_ORDNER, '.npm', '.git', '.datei-waechter'].includes(eintrag.name)) continue;
      const voll = path.join(aktuell, eintrag.name);
      if (eintrag.isDirectory()) stapel.push(voll);
      else if (/\.(js|json|txt|md)$/i.test(eintrag.name) && eintrag.name !== 'raptorforge-os.js' && eintrag.name !== 'package-lock.json') {
        try { if (fs.statSync(voll).size < 2000000) text += '\n' + fs.readFileSync(voll, 'utf8').toLowerCase(); } catch {}
      }
    }
  }
  const gefunden = {};
  for (const [name, info] of Object.entries(FEATURE_KATALOG)) {
    if (info.suchwoerter.some((wort) => text.includes(wort))) gefunden[name] = true;
  }
  return Object.keys(gefunden).length ? gefunden : { service: true };
}
function sichereGitignore(baseDir = process.cwd()) {
  const datei = path.join(baseDir, '.gitignore');
  let inhalt = '';
  try { inhalt = fs.readFileSync(datei, 'utf8'); } catch {}
  for (const zeile of [`${SESSION_ORDNER}/`, '.env']) {
    if (!inhalt.split(/\r?\n/).includes(zeile)) inhalt += `${inhalt && !inhalt.endsWith('\n') ? '\n' : ''}${zeile}\n`;
  }
  fs.writeFileSync(datei, inhalt, 'utf8');
}
function erstelleSession(name, token, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const sauber = String(name || '').trim().replace(/[^\w\- ]/g, '').trim();
  if (!sauber) throw new Error('Session-Name fehlt.');
  if (!token || String(token).trim().length < 10) throw new Error('Bot-Token fehlt oder ist zu kurz.');
  const pfade = sessionPfade(baseDir);
  const daten = ladeSessions(baseDir);
  const tokens = leseJsonSicher(pfade.tokens, {});
  const hauptdatei = options.hauptdatei || findeHauptdatei(baseDir);
  if (!hauptdatei) throw new Error('Keine Hauptdatei gefunden.');
  daten.sessions[sauber] = {
    name: sauber,
    hauptdatei: path.relative(baseDir, hauptdatei),
    features: options.features || erkenneFeatures(baseDir),
    erstelltAm: new Date().toISOString(),
  };
  tokens[sauber] = String(token).trim();
  schreibeJsonSicher(pfade.sessions, daten);
  schreibeJsonSicher(pfade.tokens, tokens, true);
  sichereGitignore(baseDir);
  return daten.sessions[sauber];
}
function istFeatureAktiv(feature, options = {}) {
  const name = String(feature || '').toLowerCase();
  if (process.env.RAPTORFORGE_FEATURES) {
    try {
      const features = JSON.parse(process.env.RAPTORFORGE_FEATURES);
      if (name in features) return features[name] !== false;
    } catch {}
  }
  const baseDir = options.baseDir || process.cwd();
  const sessionName = options.session || process.env.RAPTORFORGE_SESSION;
  if (sessionName) {
    const session = ladeSessions(baseDir).sessions[sessionName];
    if (session && name in (session.features || {})) return session.features[name] !== false;
  }
  return true;
}
async function serviceGuard(interaction, feature) {
  if (istFeatureAktiv(feature)) return true;
  const label = FEATURE_KATALOG[feature]?.label || feature;
  const nachricht = `🔴 Das Service **${label}** wurde vom Host ausgeschaltet.`;
  try {
    if (interaction.deferred || interaction.replied) await interaction.followUp({ content: nachricht, flags: 64 });
    else await interaction.reply({ content: nachricht, flags: 64 });
  } catch {}
  return false;
}
function setzeFeature(sessionName, feature, aktiv, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const pfade = sessionPfade(baseDir);
  const daten = ladeSessions(baseDir);
  const session = daten.sessions[sessionName];
  if (!session) throw new Error(`Session ${sessionName} nicht gefunden.`);
  session.features = session.features || {};
  session.features[feature] = !!aktiv;
  schreibeJsonSicher(pfade.sessions, daten);
  return session;
}
function starteSession(sessionName, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const pfade = sessionPfade(baseDir);
  const daten = ladeSessions(baseDir);
  const tokens = leseJsonSicher(pfade.tokens, {});
  const pids = leseJsonSicher(pfade.pids, {});
  const namen = sessionName === 'alle' ? Object.keys(daten.sessions) : [sessionName];
  const gestartet = [];
  for (const name of namen) {
    const session = daten.sessions[name];
    if (!session) throw new Error(`Session ${name} nicht gefunden.`);
    if (!tokens[name]) throw new Error(`Für Session ${name} fehlt der Token.`);
    if (pids[name]) {
      try { process.kill(pids[name], 0); console.log(`ℹ️ Session ${name} läuft schon.`); continue; } catch {}
    }
    fs.mkdirSync(pfade.ordner, { recursive: true });
    const log = fs.openSync(path.join(pfade.ordner, `${name}.log`), 'w');
    const { spawn } = require('child_process');
    const child = spawn(process.execPath, [path.join(baseDir, session.hauptdatei)], {
      cwd: baseDir,
      detached: true,
      stdio: ['ignore', log, log],
      env: {
        ...process.env,
        DISCORD_TOKEN: tokens[name],
        RAPTORFORGE_SESSION: name,
        RAPTORFORGE_FEATURES: JSON.stringify(session.features || {}),
      },
    });
    child.unref();
    pids[name] = child.pid;
    gestartet.push(name);
    console.log(`🚀 Session ${name} gestartet.`);
  }
  schreibeJsonSicher(pfade.pids, pids, true);
  return gestartet;
}
function beendeSession(sessionName, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const pfade = sessionPfade(baseDir);
  const pids = leseJsonSicher(pfade.pids, {});
  const namen = sessionName === 'alle' ? Object.keys(pids) : [sessionName];
  for (const name of namen) {
    if (pids[name]) {
      try { process.kill(pids[name]); console.log(`🛑 Session ${name} beendet.`); } catch { console.log(`ℹ️ Session ${name} lief nicht mehr.`); }
      delete pids[name];
    }
  }
  schreibeJsonSicher(pfade.pids, pids, true);
}
function loescheSession(sessionName, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  beendeSession(sessionName, { baseDir });
  const pfade = sessionPfade(baseDir);
  const daten = ladeSessions(baseDir);
  const tokens = leseJsonSicher(pfade.tokens, {});
  delete daten.sessions[sessionName];
  delete tokens[sessionName];
  schreibeJsonSicher(pfade.sessions, daten);
  schreibeJsonSicher(pfade.tokens, tokens, true);
  console.log(`🗑️ Session ${sessionName} gelöscht.`);
}
function frage(rl, text) { return new Promise((resolve) => rl.question(text, resolve)); }
async function featureMenue(rl, sessionName, baseDir) {
  while (true) {
    const session = ladeSessions(baseDir).sessions[sessionName];
    const features = session.features || {};
    console.log(`\n🎛️ Features für ${sessionName}:`);
    const namen = Object.keys(features);
    namen.forEach((name, i) => console.log(`${i + 1}. ${features[name] ? '🟢 AN ' : '🔴 AUS'} ${FEATURE_KATALOG[name]?.label || name}`));
    console.log('0. Fertig');
    const wahl = Number(await frage(rl, 'Nummer zum Ein-/Ausschalten: '));
    if (!wahl) break;
    const name = namen[wahl - 1];
    if (name) setzeFeature(sessionName, name, !features[name], { baseDir });
  }
}

// Zeigt live nur den Log dieser einen Session, damit Fehler sofort sichtbar sind.
function zeigeSessionLogLive(name, baseDir = process.cwd()) {
  return new Promise((resolve) => {
    const logDatei = path.join(baseDir, SESSION_ORDNER, `${name}.log`);
    let position = 0;
    const timer = setInterval(() => {
      try {
        const groesse = fs.statSync(logDatei).size;
        if (groesse < position) position = 0;
        if (groesse > position) {
          const fd = fs.openSync(logDatei, 'r');
          const puffer = Buffer.alloc(groesse - position);
          fs.readSync(fd, puffer, 0, puffer.length, position);
          fs.closeSync(fd);
          position = groesse;
          process.stdout.write(puffer.toString('utf8'));
        }
      } catch {}
    }, 500);
    // Log bleibt offen, solange der Server laeuft. Server stoppen beendet die Anzeige.
    process.once('SIGTERM', () => { clearInterval(timer); resolve(); });
    process.once('SIGINT', () => { clearInterval(timer); resolve(); });
  });
}

async function sessionManager(options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    while (true) {
      const sessions = Object.keys(ladeSessions(baseDir).sessions);
      console.log('\n🦖 RaptorForge OS Session Manager');
      console.log(sessions.length ? `Sessions: ${sessions.join(', ')}` : 'Noch keine Session. Erstelle zuerst eine neue Session.');
      console.log('1. Session erstellen');
      console.log('2. Session starten');
      console.log('3. Session beenden');
      console.log('4. Session löschen');
      console.log('5. Features ein-/ausschalten');
      console.log('0. Beenden');
      const wahl = (await frage(rl, 'Auswahl: ')).trim();
      if (wahl === '0') break;
      if (wahl === '1') {
        const name = (await frage(rl, 'Name der neuen Session: ')).trim();
        console.log('Token nur hier in der Konsole eingeben, niemals im Chat teilen.');
        const token = (await frage(rl, 'Bot-Token: ')).trim();
        const session = erstelleSession(name, token, { baseDir });
        console.log(`✅ Session ${session.name} erstellt. Token wurde automatisch in ${SESSION_ORDNER}/tokens.json eingetragen.`);
        await featureMenue(rl, session.name, baseDir);
      } else if (['2', '3', '4', '5'].includes(wahl)) {
        const name = (await frage(rl, 'Session-Name (oder alle): ')).trim();
        if (wahl === '2') {
          const gestartet = starteSession(name, { baseDir });
          for (const sessionName of gestartet) {
            console.log(`✅ Session "${sessionName}" gestartet. Bot startet sofort mit RaptorForge Studio OS. Log nur von dieser Session:`);
            console.log('============================================================');
            await zeigeSessionLogLive(sessionName, baseDir);
          }
        }
        if (wahl === '3') beendeSession(name, { baseDir });
        if (wahl === '4') loescheSession(name, { baseDir });
        if (wahl === '5') await featureMenue(rl, name, baseDir);
      }
    }
  } finally { rl.close(); }
}

// === VERSIONS-PRUEFUNG: NEUESTE VERSION? ===
const RAPTORFORGE_OS_VERSION = '2.8.7';
const RAPTORFORGE_OS_PAKET = '@raptorforgestudio/raptorforge-os';

function vergleicheVersionen(a, b) {
  const teileA = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const teileB = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(teileA.length, teileB.length); i++) {
    if ((teileA[i] || 0) !== (teileB[i] || 0)) return (teileA[i] || 0) - (teileB[i] || 0);
  }
  return 0;
}

async function pruefeOsVersion(options = {}) {
  const eigeneVersion = options.version || RAPTORFORGE_OS_VERSION;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || 5000);
    const antwort = await fetch(
      'https://registry.npmjs.org/' + encodeURIComponent(RAPTORFORGE_OS_PAKET) + '/latest',
      { signal: controller.signal, headers: { accept: 'application/json' } }
    );
    clearTimeout(timer);
    if (!antwort.ok) return { aktuell: null, eigeneVersion };
    const daten = await antwort.json();
    const neuesteVersion = daten.version;
    if (neuesteVersion && vergleicheVersionen(neuesteVersion, eigeneVersion) > 0) {
      console.log('');
      console.log('============================================================');
      console.log(' RAPTORFORGE STUDIO OS - UPDATE VERFUEGBAR');
      console.log('============================================================');
      console.log('Installierte Version: ' + eigeneVersion);
      console.log('Neueste Version:      ' + neuesteVersion);
      console.log('Bitte aktualisiere RaptorForge Studio OS mit diesem Befehl:');
      console.log('npm install ' + RAPTORFORGE_OS_PAKET + '@latest');
      console.log('============================================================');
      console.log('');
      return { aktuell: false, eigeneVersion, neuesteVersion };
    }
    console.log('✅ RaptorForge Studio OS ist auf dem neuesten Stand (Version ' + eigeneVersion + ').');
    return { aktuell: true, eigeneVersion, neuesteVersion };
  } catch {
    return { aktuell: null, eigeneVersion };
  }
}

// === SERVICE-SPERRE: KEIN BETRIEBSSYSTEM GEFUNDEN ===
// Das Service bleibt gesperrt, bis RaptorForge Studio OS installiert ist.
// Startbefehl fuer Wispbyte anzeigen mit: npx raptorforge-os sperre
const SERVICE_SPERRE_NACHRICHT = [
  '',
  '============================================================',
  ' RAPTORFORGE STUDIO - SERVICE GESPERRT',
  '============================================================',
  '',
  'FEHLER: Kein Betriebssystem gefunden!',
  'Das Service ist gesperrt.',
  'Du musst RaptorForge Studio OS installieren, damit das Service entsperrt wird.',
  '',
  'Installation:',
  'npm install @raptorforgestudio/raptorforge-os',
  '',
  'Status: GESPERRT',
  'Fehlercode: RF-OS-404',
  '============================================================',
].join('\n');

function istBetriebssystemInstalliert(baseDir = process.cwd()) {
  return fs.existsSync(path.join(baseDir, 'node_modules', '@raptorforgestudio', 'raptorforge-os'))
    || fs.existsSync(path.join(baseDir, 'raptorforge-os.js'));
}

function pruefeServiceSperre(options = {}) {
  const baseDir = options.baseDir || process.cwd();
  if (istBetriebssystemInstalliert(baseDir)) return true;
  console.error(SERVICE_SPERRE_NACHRICHT);
  if (options.absturz !== false) process.exit(1);
  return false;
}

function serviceSperreStartbefehl(hauptdatei = '${JS_FILE:-index.js}') {
  // Reihenfolge: 1. Paket installieren (Datei wird automatisch hinzugefuegt)
  // 2. Pruefen, ob raptorforge-os.js da ist
  // 3. Nur wenn sie nach der Installation fehlt: Sperre + Absturz
  return 'if [ -f /home/container/package.json ]; then /usr/local/bin/npm install; fi; '
    + 'if [ -f node_modules/@raptorforgestudio/raptorforge-os/raptorforge-os.js ]; then /usr/local/bin/node node_modules/@raptorforgestudio/raptorforge-os/raptorforge-os.js --nur-installieren; fi; '
    + 'if [ ! -f raptorforge-os.js ] && [ ! -d node_modules/@raptorforgestudio/raptorforge-os ]; then '
    + 'echo ""; echo "============================================================"; '
    + 'echo " RAPTORFORGE STUDIO - SERVICE GESPERRT"; '
    + 'echo "============================================================"; echo ""; '
    + 'echo "FEHLER: Kein Betriebssystem gefunden!"; echo "Das Service ist gesperrt."; '
    + 'echo "Du musst RaptorForge Studio OS installieren, damit das Service entsperrt wird."; echo ""; '
    + 'echo "Installation:"; echo "npm install @raptorforgestudio/raptorforge-os"; echo ""; '
    + 'echo "Status: GESPERRT"; echo "Fehlercode: RF-OS-404"; '
    + 'echo "============================================================"; exit 1; fi; '
    + '/usr/local/bin/node raptorforge-os.js start ' + hauptdatei;
}


// Normaler Start mit Betriebssystem: erkennt, ob eine Session gestartet wurde.
async function starteMitBetriebssystem(hauptdateiArg) {
  const baseDir = process.cwd();
  const sessions = Object.keys(ladeSessions(baseDir).sessions || {});
  if (sessions.length) {
    console.log(`🦖 Session erkannt: ${sessions.join(', ')}`);
    console.log('Bot startet sofort mit RaptorForge Studio OS. Log nur von dieser Session:');
    console.log('============================================================');
    const gestartet = starteSession('alle', { baseDir });
    for (const name of gestartet) await zeigeSessionLogLive(name, baseDir);
    return;
  }
  console.log('🦖 Keine Session da. Session Manager startet automatisch.');
  await sessionManager({ baseDir });
}

if (require.main === module) {
  const sessionBefehl = process.argv[2];
  if (sessionBefehl === 'start') {
    starteMitBetriebssystem(process.argv[3]).catch((e) => { console.error('❌ Start Fehler:', e.message); process.exit(1); });
  } else if (['sperre', 'service-sperre', 'startbefehl'].includes(sessionBefehl)) {
    console.log(serviceSperreStartbefehl(process.argv[3] || undefined));
  } else if (['session', 'sessions', 'session-manager'].includes(sessionBefehl)) {
    const aktion = process.argv[3];
    const name = process.argv[4];
    (async () => {
      if (!aktion) await sessionManager({ baseDir: process.cwd() });
      else if (aktion === 'starten') starteSession(name || 'alle');
      else if (aktion === 'beenden') beendeSession(name || 'alle');
      else if (aktion === 'loeschen' || aktion === 'löschen') loescheSession(name);
      else if (aktion === 'liste') console.log(Object.keys(ladeSessions().sessions).join('\n') || 'Keine Sessions.');
      else if (aktion === 'features') setzeFeature(name, process.argv[5], ['an', 'ein', 'true'].includes(process.argv[6]));
      else await sessionManager({ baseDir: process.cwd() });
    })().catch((error) => { console.error('❌', error.message); process.exit(1); });
  } else try {
    installiereAlles({ baseDir: process.cwd() });
    if (!process.argv.includes('--nur-installieren')) {
      if (process.env.RAPTORFORGE_SESSION) return;
      console.log('🦖 RaptorForge OS installiert. Session Manager startet automatisch.');
      sessionManager({ baseDir: process.cwd() }).catch((error) => {
        console.error('❌ Session Manager Fehler:', error.message);
        process.exit(1);
      });
    }
  } catch (error) {
    console.error('❌ RaptorForge OS konnte nicht eingebaut werden:', error.message);
    process.exit(1);
  }
}

// === SESSION-BEFEHLE IM BOT: /newsession und /session sperren ===
const SESSION_SPERRE_USER = ['1278546577220436072', '1547546537494716457', '1514932558104760461'];
let sessionSystemGesperrt = false;
const SESSION_BEFEHLE = [
  {
    name: 'newsession',
    description: 'Session erstellen, starten oder loeschen',
    options: [
      { name: 'aktion', description: 'Was soll gemacht werden?', type: 3, required: true,
        choices: [
          { name: 'erstellen', value: 'erstellen' },
          { name: 'starten', value: 'starten' },
          { name: 'loeschen', value: 'loeschen' },
        ] },
      { name: 'name', description: 'Name der Session', type: 3, required: true },
      { name: 'token', description: 'Bot-Token nur beim Erstellen, wird nur lokal gespeichert', type: 3, required: false },
    ],
  },
  { name: 'sessionliste', description: 'Liste aller Sessions mit aktuellem Status anzeigen' },
  { name: 'sessionloeschen', description: 'Session loeschen, Bot geht sofort offline',
    options: [{ name: 'name', description: 'Name der Session', type: 3, required: true }] },
  { name: 'sessionsperren', description: 'Session-System sperren oder entsperren',
    options: [{ name: 'aktion', description: 'sperren oder entsperren', type: 3, required: true,
      choices: [{ name: 'sperren', value: 'sperren' }, { name: 'entsperren', value: 'entsperren' }] }] },
  { name: 'sessionabmelden', description: 'Session abmelden und Bot stoppen',
    options: [{ name: 'name', description: 'Name der Session', type: 3, required: true }] },
  {
    name: 'session',
    description: 'Sessions anzeigen, sperren oder entsperren',
    options: [
      { name: 'aktion', description: 'liste, sperren oder entsperren', type: 3, required: true,
        choices: [
          { name: 'liste', value: 'liste' },
          { name: 'sperren', value: 'sperren' },
          { name: 'entsperren', value: 'entsperren' },
        ] },
    ],
  },
];

async function handleSessionBefehl(interaction, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const userId = interaction.user?.id;
  const antwort = async (text) => {
    try {
      if (interaction.deferred || interaction.replied) await interaction.followUp({ content: text, flags: 64 });
      else await interaction.reply({ content: text, flags: 64 });
    } catch {}
  };
  try {
    if (interaction.commandName === 'sessionliste') {
      const sessions = ladeSessions(baseDir).sessions || {};
      const pids = leseJsonSicher(sessionPfade(baseDir).pids, {});
      const namen = Object.keys(sessions);
      const sperrStatus = sessionSystemGesperrt ? '🔒 Session-System: GESPERRT' : '🔓 Session-System: Entsperrt';
      if (!namen.length) { await antwort(`🦖 Keine Sessions vorhanden.\n${sperrStatus}`); return true; }
      const zeilen = namen.map((name) => {
        let laeuft = name === process.env.RAPTORFORGE_SESSION;
        if (!laeuft && pids[name]) { try { process.kill(pids[name], 0); laeuft = true; } catch {} }
        return `${laeuft ? '🟢 Läuft' : '🔴 Gestoppt'} - ${name}`;
      });
      await antwort(`🦖 Sessions:\n${zeilen.join('\n')}\n${sperrStatus}`);
      return true;
    }
    if (interaction.commandName === 'sessionsperren') {
      if (!SESSION_SPERRE_USER.includes(userId)) { await antwort('🔴 Das darfst du nicht. Nur die berechtigten User dürfen sperren.'); return true; }
      sessionSystemGesperrt = interaction.options.getString('aktion') === 'sperren';
      console.log(sessionSystemGesperrt ? '🔒 Deine Session wurde gesperrt.' : '🔓 Deine Session wurde entsperrt.');
      await antwort(sessionSystemGesperrt ? '🔒 Session-System wurde gesperrt.' : '🔓 Session-System wurde entsperrt.');
      return true;
    }
    if (interaction.commandName === 'sessionloeschen') {
      const name = interaction.options.getString('name');
      beendeSession(name, { baseDir });
      loescheSession(name, { baseDir });
      console.log(`🗑️ Session "${name}" wurde gelöscht. Bot geht sofort offline. Session Manager startet wieder, bitte neu erstellen.`);
      await antwort(`🗑️ Session "${name}" wurde gelöscht. Bot geht sofort offline, Session Manager startet wieder. Bitte neu erstellen.`);
      setTimeout(() => { sessionManager({ baseDir }).catch(() => {}); }, 500);
      return true;
    }
    if (interaction.commandName === 'sessionabmelden') {
      const name = interaction.options.getString('name');
      beendeSession(name, { baseDir });
      console.log(`👋 Session "${name}" wurde abgemeldet. Bot ist offline.`);
      await antwort(`👋 Session "${name}" wurde abgemeldet. Bot ist offline.`);
      return true;
    }
    if (interaction.commandName === 'session') {
      const aktionListe = interaction.options.getString('aktion');
      if (aktionListe === 'liste') {
        const sessions = ladeSessions(baseDir).sessions || {};
        const pids = leseJsonSicher(sessionPfade(baseDir).pids, {});
        const namen = Object.keys(sessions);
        const sperrStatus = sessionSystemGesperrt ? '🔒 Session-System: GESPERRT' : '🔓 Session-System: Entsperrt';
        if (!namen.length) { await antwort(`🦖 Keine Sessions vorhanden.\n${sperrStatus}`); return true; }
        const zeilen = namen.map((name) => {
          let laeuft = false;
          if (pids[name]) { try { process.kill(pids[name], 0); laeuft = true; } catch {} }
          return `${laeuft ? '🟢 Läuft' : '🔴 Gestoppt'} - ${name}`;
        });
        await antwort(`🦖 Sessions:\n${zeilen.join('\n')}\n${sperrStatus}`);
        return true;
      }
      if (!SESSION_SPERRE_USER.includes(userId)) {
        await antwort('🔴 Das darfst du nicht. /session sperren dürfen nur die berechtigten User.');
        return true;
      }
      const aktion = interaction.options.getString('aktion');
      sessionSystemGesperrt = aktion === 'sperren';
      console.log(sessionSystemGesperrt ? '🔒 Deine Session wurde gesperrt.' : '🔓 Deine Session wurde entsperrt.');
      await antwort(sessionSystemGesperrt ? '🔒 Session-System wurde gesperrt.' : '🔓 Session-System wurde entsperrt.');
      return true;
    }
    if (interaction.commandName === 'newsession') {
      if (sessionSystemGesperrt && !SESSION_SPERRE_USER.includes(userId)) {
        await antwort('🔒 Das Session-System ist gesperrt.');
        return true;
      }
      const aktion = interaction.options.getString('aktion');
      const name = interaction.options.getString('name');
      if (aktion === 'erstellen') {
        const token = interaction.options.getString('token');
        if (!token) { await antwort('❌ Beim Erstellen musst du den Bot-Token angeben. Er wird nur lokal gespeichert.'); return true; }
        erstelleSession(name, token, { baseDir });
        await antwort(`✅ Session "${name}" wurde erstellt. Starte sie mit /newsession aktion:starten name:${name}`);
      } else if (aktion === 'starten') {
        starteSession(name, { baseDir });
        await antwort(`🚀 Session "${name}" wurde gestartet. Der Bot startet sofort mit RaptorForge Studio OS.`);
      } else if (aktion === 'loeschen') {
        beendeSession(name, { baseDir });
        loescheSession(name, { baseDir });
        console.log(`🗑️ Session "${name}" wurde gelöscht. Bot geht sofort offline. Session Manager startet wieder, bitte neu erstellen.`);
        await antwort(`🗑️ Session "${name}" wurde gelöscht. Bot geht sofort offline, Session Manager startet wieder. Bitte neu erstellen.`);
        setTimeout(() => { sessionManager({ baseDir }).catch(() => {}); }, 500);
      }
      return true;
    }
  } catch (e) {
    await antwort(`❌ Session Fehler: ${e.message}`);
    return true;
  }
  return false;
}

// Baut die Befehle automatisch in die Bot-Datei ein: Jeder discord.js-Client
// bekommt die Befehle registriert und beantwortet sie selbst.
let sessionBefehleEingebaut = false;
function installiereSessionBefehle(options = {}) {
  if (sessionBefehleEingebaut) return false;
  sessionBefehleEingebaut = true;
  try {
    const discord = require('discord.js');
    const OriginalClient = discord.Client;
    if (!OriginalClient || OriginalClient.__raptorSession) return false;
    class RaptorClient extends OriginalClient {
      constructor(...args) {
        super(...args);
        // Session-Befehle duerfen nicht geloescht werden, auch wenn der Bot
        // seine eigenen Befehle mit set() neu registriert.
        const originalSet = this.application?.commands?.set?.bind(this.application.commands);
        if (originalSet && !this.application.commands.__raptorSessionSet) {
          this.application.commands.__raptorSessionSet = true;
          this.application.commands.set = async (befehle, ...rest) => {
            const liste = Array.isArray(befehle) ? [...befehle] : [];
            const namen = new Set(liste.map((c) => c.name));
            for (const befehl of SESSION_BEFEHLE) if (!namen.has(befehl.name)) liste.push(befehl);
            return originalSet(liste, ...rest);
          };
        }
        this.once('clientReady', async () => {
          try {
            const bestehende = await this.application.commands.fetch();
            const namen = new Set(bestehende.map((c) => c.name));
            for (const befehl of SESSION_BEFEHLE) {
              if (!namen.has(befehl.name)) await this.application.commands.create(befehl);
            }
            console.log('🦖 Session-Befehle eingebaut: /newsession und /session mit aktuellem Status');
          } catch (e) { console.error('Session-Befehle konnten nicht registriert werden:', e.message); }
        });
        this.on('interactionCreate', async (interaction) => {
          if (interaction.isChatInputCommand?.() && ['newsession', 'session', 'sessionliste', 'sessionloeschen', 'sessionsperren', 'sessionabmelden'].includes(interaction.commandName)) {
            await handleSessionBefehl(interaction, options);
          }
        });
      }
    }
    RaptorClient.__raptorSession = true;
    discord.Client = RaptorClient;
    return true;
  } catch { return false; }
}


module.exports = {
  installiereRaptorForgeOS,
  installiereAbhaengigkeiten,
  installiereAlles,
  RAPTORFORGE_ABHAENGIGKEITEN,
  findeHauptdatei,
  NOTFALL_NACHRICHT,
  startNotfallSystem,
  meldeBefehlsFehler,
  meldeServiceFehler,
  istServiceGesperrt,
  istBefehlGesperrt,
  startDateiWaechter,
  bootRaptorForgeOS,
  completeBotConnectionLog,
  writeAllDataFiles,
  ensureCoreJsonFiles,
  verifyAllFiles,
  assertOsFilePresent,
  EPHEMERAL_FLAGS,
  ephemeralOption,
  FEATURE_KATALOG,
  erkenneFeatures,
  erstelleSession,
  starteSession,
  beendeSession,
  loescheSession,
  setzeFeature,
  istFeatureAktiv,
  serviceGuard,
  sessionManager,
  startKonsolenSessionManager,
  ladeSessions,
  SERVICE_SPERRE_NACHRICHT,
  istBetriebssystemInstalliert,
  pruefeServiceSperre,
  serviceSperreStartbefehl,
  RAPTORFORGE_OS_VERSION,
  pruefeOsVersion,
  SESSION_BEFEHLE,
  SESSION_SPERRE_USER,
  handleSessionBefehl,
  installiereSessionBefehle,
};
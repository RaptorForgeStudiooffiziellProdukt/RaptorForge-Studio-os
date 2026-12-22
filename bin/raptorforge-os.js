#!/usr/bin/env node
const path = require('path');
const { spawn } = require('child_process');
const raptorForgeOS = require('../raptorforge-os.js');

(async () => {
  try {
    if (['session', 'sessions', 'session-manager'].includes(process.argv[2])) {
      const aktion = process.argv[3];
      const name = process.argv[4];
      if (!aktion) await raptorForgeOS.sessionManager({ baseDir: process.cwd() });
      else if (aktion === 'starten') raptorForgeOS.starteSession(name || 'alle');
      else if (aktion === 'beenden') raptorForgeOS.beendeSession(name || 'alle');
      else if (aktion === 'loeschen' || aktion === 'löschen') raptorForgeOS.loescheSession(name);
      else if (aktion === 'liste') console.log(Object.keys(raptorForgeOS.ladeSessions().sessions).join('\n') || 'Keine Sessions.');
      else if (aktion === 'features') raptorForgeOS.setzeFeature(name, process.argv[5], ['an', 'ein', 'true'].includes(process.argv[6]));
      else await raptorForgeOS.sessionManager({ baseDir: process.cwd() });
      return;
    }
    raptorForgeOS.installiereAlles({ baseDir: process.cwd() });
    if (!process.argv.includes('--nur-installieren')) {
      console.log('🦖 RaptorForge OS installiert. Session Manager startet automatisch.');
      await raptorForgeOS.sessionManager({ baseDir: process.cwd() });
    }
  } catch (error) {
    console.error('❌ RaptorForge OS Fehler:', error.message);
    process.exit(1);
  }
})();

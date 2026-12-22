const fs = require('fs');
const path = require('path');

(async () => {
  try {
    const baseDir = process.env.INIT_CWD || process.cwd();
    const packageDir = path.resolve(__dirname, '..');
    if (path.resolve(baseDir) === packageDir) return;
    if (!fs.existsSync(path.join(baseDir, 'package.json'))) return;

    const raptorForgeOS = require('../raptorforge-os.js');
    if (!raptorForgeOS.findeHauptdatei(baseDir)) return;
    raptorForgeOS.installiereAlles({ baseDir });
    console.log('🦖 RaptorForge OS installiert. Session Manager startet automatisch.');
    if (process.stdin.isTTY && process.stdout.isTTY) {
      await raptorForgeOS.sessionManager({ baseDir });
    } else {
      console.log('Session Manager starten mit: npx raptorforge-os');
    }
  } catch (error) {
    console.error('RaptorForge OS: Automatische Installation konnte nicht abgeschlossen werden:', error.message);
    console.error('Starte danach einmal: npx raptorforge-os');
  }
})();

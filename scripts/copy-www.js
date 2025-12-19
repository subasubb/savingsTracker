const fs = require('fs').promises;
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'www');

const EXCLUDE = new Set(['node_modules', '.git', '.github', 'android', 'www', 'package-lock.json', 'package.json']);

async function copy(src, dest) {
  const stat = await fs.stat(src);
  if (stat.isDirectory()) {
    await fs.mkdir(dest, { recursive: true });
    const entries = await fs.readdir(src);
    for (const entry of entries) {
      if (EXCLUDE.has(entry)) continue;
      await copy(path.join(src, entry), path.join(dest, entry));
    }
  } else if (stat.isFile()) {
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(src, dest);
  }
}

(async () => {
  try {
    // clean out www
    await fs.rm(OUT, { recursive: true, force: true });
    await copy(ROOT, OUT);
    console.log('www folder prepared at', OUT);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();

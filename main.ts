// Wildhollow hand-in (Node 22, standard library only): the game is this
// directory's game/ folder — plain static files a desktop browser loads offline
// — and this program hands it in. It copies game/ beside this file to /output,
// decodes the base64 screenshots from screenshots-b64/ into screenshots/, and
// writes /output/dossier.json with the vendored make.fun library. The run is
// deterministic: the same repository always writes the same bytes.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

// A screenshot's pixel size, from its own header — PNG IHDR or the first JPEG
// SOF marker — so a screenshot past the gate's 1280-by-480 bounds is refused
// here, before it is handed in, instead of by the scorer.
function imageSize(bytes) {
  if (bytes.subarray(0, 8).equals(PNG_MAGIC) && bytes.length >= 24) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes.subarray(0, 3).equals(JPEG_MAGIC)) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) break;
      const marker = bytes[i + 1];
      const len = bytes.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) };
      }
      i += 2 + len;
    }
  }
  return null;
}

// Every refusal this entry could draw from its screenshots, one line each.
function screenshotRefusals(dir) {
  const found = [];
  const shotsDir = join(dir, 'screenshots');
  const names = existsSync(shotsDir)
    ? readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort()
    : [];
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > CAPS.screenshots.max) {
    found.push(`dossier cap: screenshots/ has ${names.length} files (max ${CAPS.screenshots.max})`);
  }
  for (const name of names) {
    if (!IMAGE_NAME.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = readFileSync(join(shotsDir, name));
    if (bytes.length > CAPS.screenshots.max_bytes) {
      found.push(`dossier cap: screenshots/${name} is ${bytes.length} bytes (max ${CAPS.screenshots.max_bytes})`);
    }
    if (!bytes.subarray(0, 8).equals(PNG_MAGIC) && !bytes.subarray(0, 3).equals(JPEG_MAGIC)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

// Decode the screenshots: screenshots-b64/<name>.txt holds the base64 of the
// screenshot <name>. The names are validated before anything is written, so a
// bad name fails the run instead of handing in a refused entry.
const b64Dir = join(here, 'screenshots-b64');
const b64Files = existsSync(b64Dir)
  ? readdirSync(b64Dir).filter((f) => f.endsWith('.txt')).sort()
  : [];
if (b64Files.length < 3 || b64Files.length > 4) {
  console.error(`main.ts: screenshots-b64/ holds ${b64Files.length} screenshots (need 3 or 4)`);
  process.exitCode = 1;
} else {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  let bad = false;
  for (const file of b64Files) {
    const name = file.slice(0, -'.txt'.length);
    if (!IMAGE_NAME.test(name)) {
      console.error(`main.ts: screenshots-b64/${file} decodes to ${JSON.stringify(name)}, not a valid screenshot name`);
      bad = true;
      continue;
    }
    const text = readFileSync(join(b64Dir, file), 'utf8').trim();
    if (!/^[A-Za-z0-9+/=\r\n]+$/.test(text)) {
      console.error(`main.ts: screenshots-b64/${file} is not base64 text`);
      bad = true;
      continue;
    }
    const bytes = Buffer.from(text, 'base64');
    if (bytes.length > CAPS.screenshots.max_bytes) {
      console.error(`main.ts: screenshots/${name} is ${bytes.length} bytes (max ${CAPS.screenshots.max_bytes})`);
      bad = true;
      continue;
    }
    if (!bytes.subarray(0, 8).equals(PNG_MAGIC) && !bytes.subarray(0, 3).equals(JPEG_MAGIC)) {
      console.error(`main.ts: screenshots/${name} is neither a PNG nor a JPEG`);
      bad = true;
      continue;
    }
    const size = imageSize(bytes);
    if (size === null) {
      console.error(`main.ts: screenshots/${name} has no readable size header`);
      bad = true;
      continue;
    }
    if (Math.max(size.width, size.height) > 1280 || Math.min(size.width, size.height) < 480) {
      console.error(`main.ts: screenshots/${name} is ${size.width}x${size.height} (long side at most 1280, short side at least 480)`);
      bad = true;
      continue;
    }
    writeFileSync(join(out, 'screenshots', name), bytes);
  }
  if (bad) process.exitCode = 1;
}

if (process.exitCode !== 1) {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const found = screenshotRefusals(out);
    if (found.length === 0) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
    } else {
      console.error(
        [
          `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
          ...found.map((line) => `  ${line}`),
          `(buildDossier stopped at the first it met: ${err.message})`,
        ].join('\n'),
      );
    }
    process.exitCode = 1;
  }
}

import { copyFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const outputDir = path.join(root, 'licenses');
await mkdir(outputDir, { recursive: true });

const licenseFiles = [
  { sources: ['node_modules/@wokwi/elements/LICENSE', 'node_modules/@wokwi/elements/LICENSE.txt'], target: 'WOKWI_ELEMENTS_LICENSE.txt' },
  { sources: ['node_modules/monaco-editor/LICENSE.txt', 'node_modules/monaco-editor/LICENSE'], target: 'MONACO_EDITOR_LICENSE.txt' },
  { sources: ['node_modules/monaco-editor/ThirdPartyNotices.txt', 'node_modules/monaco-editor/THIRD-PARTY-NOTICES.txt'], target: 'MONACO_THIRD_PARTY_NOTICES.txt' },
  { sources: ['node_modules/@monaco-editor/react/LICENSE', 'node_modules/@monaco-editor/react/LICENSE.txt'], target: 'MONACO_REACT_LICENSE.txt' },
  { sources: ['node_modules/react/LICENSE', 'node_modules/react/LICENSE.txt'], target: 'REACT_LICENSE.txt' },
  { sources: ['node_modules/react-dom/LICENSE', 'node_modules/react-dom/LICENSE.txt'], target: 'REACT_DOM_LICENSE.txt' },
  { sources: ['node_modules/lucide-react/LICENSE', 'node_modules/lucide-react/LICENSE.txt'], target: 'LUCIDE_REACT_LICENSE.txt' },
  { sources: ['node_modules/electron/LICENSE', 'node_modules/electron/LICENSE.txt'], target: 'ELECTRON_LICENSE.txt' },
];

const missing = [];
for (const entry of licenseFiles) {
  let copied = false;
  for (const sourceRelative of entry.sources) {
    const source = path.join(root, sourceRelative);
    try {
      await access(source);
      await copyFile(source, path.join(outputDir, entry.target));
      console.log(`Collected ${entry.target}`);
      copied = true;
      break;
    } catch {
      // Try the next filename; some packages use LICENSE.txt instead of LICENSE.
    }
  }
  if (!copied) missing.push(entry.sources[0]);
}

if (missing.length) {
  console.warn('Some optional package license files were not found; committed fallback files are retained where provided:');
  for (const file of missing) console.warn(`  - ${file}`);
}

for (const required of ['WOKWI_ELEMENTS_LICENSE.txt', 'MONACO_EDITOR_LICENSE.txt', 'MONACO_REACT_LICENSE.txt', 'MONACO_THIRD_PARTY_NOTICES.txt']) {
  try {
    await access(path.join(outputDir, required));
  } catch {
    throw new Error(`Required license file is missing: licenses/${required}`);
  }
}

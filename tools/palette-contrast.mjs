// tools/palette-contrast.mjs — prints the palette's contrast: each text and control colour's lowest ratio on each
// surface it sits on, in both themes, as tools/palette-contrast-core.mjs measures it, and fails a pair under its floor.
//
//   node tools/palette-contrast.mjs

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { paletteThemes, contrastRows } from './palette-contrast-core.mjs';

export const PALETTE_CSS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'features', 'settings-panel', 'palette.css');

function main() {
    const themes = paletteThemes(readFileSync(PALETTE_CSS, 'utf8'));
    let failures = 0;
    for (const [name, theme] of Object.entries(themes)) {
        const rows = contrastRows(theme);
        console.log(`\n${name} theme — lowest ratio of each colour on each surface (floor 4.5 text, 3 graphic)`);
        for (const row of rows) {
            failures += row.holds ? 0 : 1;
            const use = row.use ? ` (${row.use})` : '';
            console.log(`  ${row.holds ? ' ' : '✗'} ${row.ratio.toFixed(2).padStart(5)}  ${row.ink}${use} on the ${row.surface}`);
        }
        console.log(`  lowest per colour: ${[...new Set(rows.map((row) => row.ink + (row.use ? ` (${row.use})` : '')))].map((key) => {
            const lowest = rows.filter((row) => row.ink + (row.use ? ` (${row.use})` : '') === key).reduce((a, b) => (a.ratio <= b.ratio ? a : b));
            return `${key} ${lowest.ratio.toFixed(1)} (${lowest.surface})`;
        }).join('; ')}`);
    }
    if (failures) {
        console.error(`\n[palette-contrast] FAIL — ${failures} pair(s) under their floor`);
        process.exit(1);
    }
    console.log('\n[palette-contrast] OK — every pair holds its floor');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

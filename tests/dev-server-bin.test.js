// tests/dev-server-bin.test.js — the dev server a game project runs through npx.
//
// THE GUARANTEE UNDER TEST: the template's `npm run dev` is `npx -y github:KritBlade/mvu-helper workspace`. npx runs
// the package's bin, and stops with "could not determine executable to run" when there is none or more than one. So
// package.json declares exactly one bin, it names tools/dev-server.mjs, and that file's first line is the node
// shebang: npm's shim reads it to run the file with node, on Windows as elsewhere.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

describe('the dev server is the package bin npx runs', () => {
    it('package.json declares exactly one bin, tools/dev-server.mjs', () => {
        expect(Object.values(packageJson.bin || {})).toEqual(['tools/dev-server.mjs']);
    });

    it('the bin file starts with the node shebang', () => {
        const firstLine = readFileSync(path.join(ROOT, 'tools', 'dev-server.mjs'), 'utf8').split(/\r?\n/)[0];
        expect(firstLine).toBe('#!/usr/bin/env node');
    });
});

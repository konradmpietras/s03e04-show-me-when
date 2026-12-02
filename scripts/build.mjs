import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const output = new URL('../dist/', import.meta.url);
await mkdir(output, { recursive: true });
await cp(new URL('../app/', import.meta.url), output, { recursive: true });
const index = new URL('index.html', output);
await writeFile(index, (await readFile(index, 'utf8')).replaceAll('development', sha));
console.log(`Built ${sha} in dist/`);

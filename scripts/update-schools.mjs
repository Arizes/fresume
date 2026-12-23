// Rebuilds src/data/schools.json from the open university list by Hipo (MIT license).
// Usage: node scripts/update-schools.mjs [path to a downloaded world_universities_and_domains.json]
import { readFileSync, writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json';
const list = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await (await fetch(SOURCE)).json();

const us = [];
const world = [];
for (const { name, domains, alpha_two_code } of list) {
  const label = name?.replace(/\s+/g, ' ').trim();
  const domain = domains?.[0]?.toLowerCase().trim();
  if (label && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain ?? '')) (alpha_two_code === 'US' ? us : world).push(`${label}\t${domain}`);
}
const out = {
  source: 'https://github.com/Hipo/university-domains-list',
  license: 'The MIT License (MIT), Copyright (c) 2014-2025 Hipo. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
  us: us.sort(),
  world: world.sort(),
};
writeFileSync(new URL('../src/data/schools.json', import.meta.url), JSON.stringify(out, null, 0).replaceAll('","', '",\n"') + '\n');
console.log(`${us.length} US and ${world.length} other schools`);

import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(projectRoot, 'dist', 'emerald-web', 'browser', 'runtime-config.json');

function readUrl(name, protocols) {
  const value = process.env[name]?.trim().replace(/\/+$/, '') ?? '';
  if (!value) return '';

  let url;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error(`${name} must be an absolute URL.`, { cause: error });
  }
  if (!protocols.includes(url.protocol) || url.search || url.hash) {
    throw new Error(`${name} must use ${protocols.join(' or ')} without a query or fragment.`);
  }
  return url.toString().replace(/\/+$/, '');
}

const config = {
  apiBaseUrl: readUrl('API_BASE_URL', ['http:', 'https:']),
  webSocketUrl: readUrl('WS_BASE_URL', ['ws:', 'wss:']),
};

await writeFile(outputPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
console.log(`Wrote runtime configuration to ${outputPath}`);

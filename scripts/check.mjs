import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function fail(message) {
  console.error(`CHECK FAILED: ${message}`);
  process.exit(1);
}

// 1. Node ESM syntax checks
const jsFiles = [
  'mcp/server.mjs',
  'mcp/src/board-view.js',
  'mcp/src/form-view.js',
  'mcp/src/quiz-set-view.js',
  'mcp/src/lab-view.js',
  'mcp/src/topo-view.js',
  'sidecars/panel/main.mjs',
  'sidecars/panel/state-manager.mjs',
  'scripts/build-app.mjs',
  'scripts/check.mjs',
  'scripts/sync-local.mjs',
];
for (const rel of jsFiles) {
  execFileSync(process.execPath, ['--check', path.join(ROOT, rel)], { stdio: 'inherit' });
}

// 2. plugin.json & mcp_config.json schema validation
const pluginJson = JSON.parse(readFileSync(path.join(ROOT, 'plugin.json'), 'utf8'));
const allowedPluginKeys = new Set([
  'name', 'displayName', 'version', 'logo', 'description',
  'suggestedPrompts', 'author', 'homepage', 'repository', 'disabled',
]);
for (const key of Object.keys(pluginJson)) {
  if (!allowedPluginKeys.has(key)) fail(`Unknown top-level key in plugin.json: ${key}`);
}
if (!pluginJson.name || !pluginJson.version || !pluginJson.description) {
  fail('plugin.json missing required fields (name, version, description)');
}
if (pluginJson.logo && !existsSync(path.join(ROOT, pluginJson.logo))) {
  fail(`plugin.json logo does not exist: ${pluginJson.logo}`);
}
JSON.parse(readFileSync(path.join(ROOT, 'mcp_config.json'), 'utf8'));

// 2b. Version parity across manifests, server, sidecar, and app-entry
const rootPkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const sidecarPkg = JSON.parse(readFileSync(path.join(ROOT, 'sidecars/panel/package.json'), 'utf8'));
const serverSrc = readFileSync(path.join(ROOT, 'mcp/server.mjs'), 'utf8');
const appEntrySrc = readFileSync(path.join(ROOT, 'mcp/src/app-entry.js'), 'utf8');
const serverVerMatch = serverSrc.match(/serverInfo:\s*\{\s*name:\s*['"][^'"]+['"],\s*version:\s*['"]([^'"]+)['"]/);
const appEntryVerMatch = appEntrySrc.match(/new App\(\{\s*name:\s*'AgyArtifacts',\s*version:\s*'([^']+)'/);
const expectedVer = rootPkg.version;
for (const [label, ver] of [
  ['plugin.json', pluginJson.version],
  ['sidecars/panel/package.json', sidecarPkg.version],
  ['mcp/server.mjs', serverVerMatch?.[1]],
  ['mcp/src/app-entry.js', appEntryVerMatch?.[1]],
]) {
  if (ver !== expectedVer) fail(`Version mismatch in ${label}: expected ${expectedVer}, got ${ver}`);
}

// 3. rules/AGENTS.md parity with sidecars/panel/state-manager.mjs
const agentsMd = readFileSync(path.join(ROOT, 'rules/AGENTS.md'), 'utf8').trim();
const stateManager = readFileSync(path.join(ROOT, 'sidecars/panel/state-manager.mjs'), 'utf8');
const match = stateManager.match(/automatic:\s*`([\s\S]*?)`,\n\s*'explicit-only'/);
if (!match) fail('Could not locate RULES_BY_MODE.automatic in sidecars/panel/state-manager.mjs');
const embedded = match[1].replace(/\\`/g, '`').trim();
if (agentsMd !== embedded) {
  fail('rules/AGENTS.md diverges from RULES_BY_MODE.automatic in sidecars/panel/state-manager.mjs');
}

// 4. Pre-built mcp/app.html sanity
const appHtmlPath = path.join(ROOT, 'mcp/app.html');
if (!existsSync(appHtmlPath) || statSync(appHtmlPath).size < 10_000) {
  fail('mcp/app.html is missing or unexpectedly small — run `npm run build`');
}

// 5. Kernel safety & theme-token purity checks
for (const cssRel of ['mcp/src/board.css', 'mcp/src/views-extra.css']) {
  const cssContent = readFileSync(path.join(ROOT, cssRel), 'utf8');
  if (/#[0-9a-f]{3,8}\b|rgb\(/i.test(cssContent)) {
    fail(`${cssRel} contains hardcoded hex/rgb color instead of theme tokens`);
  }
}
const forbiddenRuntimeRe = /\beval\s*\(|new Function|fetch\s*\(|XMLHttpRequest|\bparent\b|\btop\./;
for (const sub of ['mcp/src/kit/viz', 'mcp/src/kit/interact']) {
  for (const name of readdirSync(path.join(ROOT, sub))) {
    const full = path.join(ROOT, sub, name);
    const content = readFileSync(full, 'utf8');
    if (name.endsWith('-css.ts')) {
      if (/#[0-9a-f]{3,8}\b|rgb\(/i.test(content)) {
        fail(`${sub}/${name} contains hardcoded hex/rgb color instead of theme tokens`);
      }
    } else if (name.endsWith('.ts') && name !== 'index.ts') {
      const m = content.match(/String\.raw`([\s\S]*)`;/);
      if (m && forbiddenRuntimeRe.test(m[1])) {
        fail(`${sub}/${name} contains forbidden runtime token (eval/fetch/parent/top)`);
      }
    }
  }
}

// 6. Privacy leak scan (no hardcoded personal paths)
const personalPathRe = /\/(?:Users|home)\/[a-zA-Z0-9._-]+/;
function scanDir(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(full);
    } else if (entry.isFile()) {
      const rel = path.relative(ROOT, full);
      if (rel === 'scripts/check.mjs') continue;
      const text = readFileSync(full, 'utf8');
      const hit = text.match(personalPathRe);
      if (hit) fail(`Hardcoded personal path "${hit[0]}" found in ${rel}`);
    }
  }
}
scanDir(ROOT);

console.log('All checks passed: syntax, plugin manifest, rules parity, kernel safety, zero personal paths.');

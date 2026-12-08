import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const destFlagIdx = args.indexOf('--dest');
const destRoot =
  destFlagIdx >= 0 && args[destFlagIdx + 1]
    ? path.resolve(args[destFlagIdx + 1])
    : path.join(os.homedir(), '.gemini', 'config', 'plugins', 'agy_artifacts');
const skipRefresh = args.includes('--no-refresh');

mkdirSync(destRoot, { recursive: true });

// Static top-level runtime files
for (const file of ['plugin.json', 'README.md', 'LICENSE', 'mcp_config.json']) {
  cpSync(path.join(ROOT, file), path.join(destRoot, file));
}

// Static runtime directories (clean replace so removed files do not linger)
for (const dir of ['assets', 'mcp', 'sidecars']) {
  const target = path.join(destRoot, dir);
  rmSync(target, { recursive: true, force: true });
  cpSync(path.join(ROOT, dir), target, { recursive: true });
}

// Respect sidecar pause state: never overwrite .state.json, and update .paused/ if paused.
const isPaused =
  !existsSync(path.join(destRoot, 'rules', 'AGENTS.md')) &&
  existsSync(path.join(destRoot, '.paused', 'rules', 'AGENTS.md'));

const rulesTarget = isPaused ? path.join(destRoot, '.paused', 'rules') : path.join(destRoot, 'rules');
const skillsTarget = isPaused ? path.join(destRoot, '.paused', 'skills') : path.join(destRoot, 'skills');

rmSync(rulesTarget, { recursive: true, force: true });
cpSync(path.join(ROOT, 'rules'), rulesTarget, { recursive: true });

rmSync(skillsTarget, { recursive: true, force: true });
cpSync(path.join(ROOT, 'skills'), skillsTarget, { recursive: true });

// Ensure zero stray node_modules inside the installed plugin directory
rmSync(path.join(destRoot, 'node_modules'), { recursive: true, force: true });

console.log(`Synced runtime plugin files to ${destRoot}${isPaused ? ' (preserved paused state)' : ''}`);

// Optionally trigger live MCP reload when running inside an Antigravity environment
if (!skipRefresh && process.env.ANTIGRAVITY_CSRF_TOKEN) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS || 'localhost:5387';
  try {
    const res = await fetch(
      `http://${addr}/exa.language_server_pb.LanguageServerService/RefreshMcpServers`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-codeium-csrf-token': process.env.ANTIGRAVITY_CSRF_TOKEN,
        },
        body: JSON.stringify({ serverName: 'agy_artifacts_ui' }),
      },
    );
    console.log(`RefreshMcpServers agy_artifacts_ui: HTTP ${res.status}`);
  } catch (err) {
    console.warn(`RefreshMcpServers skipped (${err instanceof Error ? err.message : String(err)})`);
  }
}

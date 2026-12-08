import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MCP_DIR = path.join(ROOT, 'mcp');
const SRC_DIR = path.join(MCP_DIR, 'src');
const OUT_HTML = path.join(MCP_DIR, 'app.html');
const KIT_BUDGET_BYTES = 32 * 1024;

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'agy-artifacts-build-'));

try {
  // 1. Bundle standalone TypeScript rendering kernels to CJS in tmpDir and load exports.
  const kitBundlePath = path.join(tmpDir, 'kit.cjs');
  await esbuild.build({
    entryPoints: [path.join(SRC_DIR, 'kit', 'index.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: kitBundlePath,
    logLevel: 'silent',
  });

  const require = createRequire(import.meta.url);
  const kit = require(kitBundlePath);

  const kitScripts = {
    'kit.js': kit.buildArtifactKitV1Script(),
    'viz.js': kit.buildArtifactVizScript(),
    'interact.js': kit.buildArtifactInteractScript(),
  };

  for (const [name, src] of Object.entries(kitScripts)) {
    const bytes = Buffer.byteLength(src, 'utf8');
    if (bytes > KIT_BUDGET_BYTES) {
      throw new Error(`${name} exceeds ${KIT_BUDGET_BYTES} B budget (${bytes} B)`);
    }
    console.log(`  kernel ${name.padEnd(12)} ${String(bytes).padStart(6)} B / ${KIT_BUDGET_BYTES} B`);
  }

  const rawKitCss = [
    kit.buildArtifactKitCss(),
    kit.buildArtifactVizCss(),
    kit.buildArtifactInteractCss(),
  ].join('\n');
  const rawKitJs = Object.values(kitScripts).join('\n');

  // 2. Minify kit CSS/JS and app+board CSS, and bundle app-entry.js with @modelcontextprotocol/ext-apps.
  const appStyles = [
    readFileSync(path.join(SRC_DIR, 'app.css'), 'utf8'),
    readFileSync(path.join(SRC_DIR, 'board.css'), 'utf8'),
    readFileSync(path.join(SRC_DIR, 'views-extra.css'), 'utf8'),
  ].join('\n');
  const [kitCssMin, kitJsMin, appCssMin, appJsBundle] = await Promise.all([
    esbuild.transform(rawKitCss, { loader: 'css', minify: true }),
    esbuild.transform(rawKitJs, { loader: 'js', minify: true }),
    esbuild.transform(appStyles, { loader: 'css', minify: true }),
    esbuild.build({
      entryPoints: [path.join(SRC_DIR, 'app-entry.js')],
      bundle: true,
      format: 'iife',
      minify: true,
      write: false,
      logLevel: 'silent',
    }),
  ]);

  const appJs = appJsBundle.outputFiles[0]?.text;
  if (!appJs) throw new Error('Failed to bundle mcp/src/app-entry.js');

  // 3. Assemble self-contained single-file MCP App HTML.
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>agy_artifacts</title>
<style>${kitCssMin.code.trim()}\n${appCssMin.code.trim()}</style>
</head>
<body>
<main id="app"><div class="sa-empty">正在加载视图…</div></main>
<script>${appJs.trim()}</script>
<script>${kitJsMin.code.trim()}</script>
</body>
</html>
`;

  writeFileSync(OUT_HTML, html, 'utf8');
  console.log(`Built ${path.relative(ROOT, OUT_HTML)} (${Buffer.byteLength(html, 'utf8').toLocaleString()} B)`);
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

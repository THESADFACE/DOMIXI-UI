#!/usr/bin/env node
/**
 * Zero-dependency bundler concatenating modular OOP ES files from `web_client/src/`
 * into `web_client/dist/app.js` so `web_client/index.html` works over both file:// and http://.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const srcRoot = path.join(repoRoot, 'web_client', 'src');
const outFile = path.join(repoRoot, 'web_client', 'dist', 'app.js');

const orderedModules = [
  'core/result.mjs',
  'core/ui_ids.mjs',
  'localization/translations.mjs',
  'auth/auth_domain.mjs',
  'voice/edge_extractor_weights_v1.mjs',
  'voice/edge_audio_pipeline.mjs',
  'voice/audio_guard_and_replay.mjs',
  'journal/voice_journal_repository.mjs',
  'minigame/tree_streak_engine.mjs',
  'screening/health_screening_service.mjs',
  'screening/voice_insight_presenter.mjs',
  'presentation/language_slider.mjs',
  'presentation/botanical_tree_svg.mjs',
  'presentation/waveform_svg.mjs',
  'presentation/page_views.mjs',
  'presentation/app_view.mjs',
];

function stripImportsExports(code) {
  return code
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^\s*export\s+(?=(class|function|const|let|var)\b)/gm, '');
}

const chunks = orderedModules.map((rel) => {
  const full = path.join(srcRoot, rel);
  const raw = fs.readFileSync(full, 'utf8');
  return `// ---- ${rel} ----\n${stripImportsExports(raw).trim()}\n`;
});

const bundle = `(function () {\n'use strict';\n\n${chunks.join('\n')}\nif (typeof document !== 'undefined') {\n  if (document.readyState === 'loading') {\n    document.addEventListener('DOMContentLoaded', () => { window.__DOMIXI_APP__ = mountDomixiWebApp(); });\n  } else {\n    window.__DOMIXI_APP__ = mountDomixiWebApp();\n  }\n}\n})();\n`;

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, bundle, 'utf8');
console.log(`Built ${path.relative(repoRoot, outFile)} (${bundle.length} bytes)`);

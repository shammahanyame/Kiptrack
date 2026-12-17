#!/usr/bin/env node
/**
 * Writes config.js for the static catalog at build time.
 *
 * Netlify runs this with SUPABASE_URL and SUPABASE_ANON_KEY taken from the
 * site's environment variables, so the anon key never lives in git. The anon
 * key is a public key by design; it is still configuration, not source.
 *
 * Usage: node scripts/write-config.mjs [output-path]
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const defaultTarget = resolve(scriptDir, '../Kiptrack/kiptrack-web-web/config.js');
const target = process.argv[2] ? resolve(process.cwd(), process.argv[2]) : defaultTarget;

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const contents = `// Generated at build time by scripts/write-config.mjs — do not edit by hand.
window.KIPTRACK_CONFIG = ${JSON.stringify({ supabaseUrl, supabaseAnonKey }, null, 2)};
`;

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, contents, 'utf8');

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[kiptrack] SUPABASE_URL / SUPABASE_ANON_KEY are not set. The site will run on demo data.',
  );
} else {
  console.log(`[kiptrack] Wrote Supabase configuration to ${target}`);
}

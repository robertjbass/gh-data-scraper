#!/usr/bin/env node

/**
 * Wrapper script for pnpm fix command
 * Allows: pnpm fix [repo-name] and pnpm fix:dry-run [repo-name]
 *
 * Usage:
 *   pnpm fix                           - Fix all repos
 *   pnpm fix phaser-platformer         - Fix specific repo
 *   pnpm fix:dry-run                   - Dry run all repos
 *   pnpm fix:dry-run phaser-platformer - Dry run specific repo
 */

const { spawn } = require('child_process');
const path = require('path');

// Get args (skip node and script path)
const args = process.argv.slice(2);

// Check if --dry-run flag is present
const isDryRun = args.includes('--dry-run');
const otherArgs = args.filter(arg => arg !== '--dry-run');

// Build the tsx command
const tsxArgs = ['src/index.ts', '--fix'];

if (otherArgs.length > 0) {
  // Specific repo provided
  tsxArgs.push('--repo', otherArgs[0]);
} else {
  // No repo specified, fix all
  tsxArgs.push('--all');
}

if (isDryRun) {
  tsxArgs.push('--dry-run');
}

// Execute tsx
const tsx = spawn('tsx', tsxArgs, {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..')
});

tsx.on('close', (code) => {
  process.exit(code);
});

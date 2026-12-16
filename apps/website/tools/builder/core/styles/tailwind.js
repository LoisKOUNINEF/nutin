import { execFileSync } from 'child_process';
import * as fs from 'fs';
import path from 'path';
import { ensureDeps, packageDir, errorExit, UserError } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';
import { builderConfig } from '../../builder.config.js';
import { writeMarkdownTailwindInput } from '../markdown/markdown-tailwind-sources.js';

await ensureDeps({
  feature: 'Tailwind CSS (tailwind: true)',
  deps: [
    { name: 'tailwindcss', version: '^4.3.5' },
    { name: '@tailwindcss/cli', version: '^4.3.5' },
  ],
  isProd: builderConfig.isProd,
  origin: 'tailwind',
});

// Run the CLI's JS entry with node rather than node_modules/.bin/tailwindcss:
// .cmd shim on Windows that execFileSync can't launch without a shell.
function tailwindEntry() {
  // Where Node finds it: a workspace may have hoisted it to a parent folder's node_modules.
  const cliDir = packageDir('@tailwindcss/cli');
  const { bin } = JSON.parse(fs.readFileSync(path.join(cliDir, 'package.json'), 'utf-8'));
  return path.join(cliDir, typeof bin === 'string' ? bin : bin.tailwindcss);
}

let input = path.join(PATHS.source, 'styles', 'tailwind.css');
const output = path.join(PATHS.tempSource, 'tw-out.css');
const mainCss = path.join(PATHS.tempSource, 'main.css');

// With Markdown folders, a wrapper imports tailwind.css and adds their @source lines.
// Paths in tailwind.css stay relative to it.
const markdownInput = writeMarkdownTailwindInput({
  source: input,
  wrapper: path.join(PATHS.temp, 'tailwind-input.css'),
  sourceFolders: builderConfig.markdownSources?.sourceFolders,
  root: process.cwd(),
});
if (markdownInput) input = markdownInput;

const args = [tailwindEntry(), '-i', input, '-o', output, '--silent'];
if (builderConfig.isProd) args.push('--minify');

try {
  execFileSync(process.execPath, args, { stdio: 'inherit' });
} catch (err) {
  // Tailwind's own error is above (stdio inherited): the summary only.
  errorExit(err.status !== undefined ? new UserError(`Tailwind CSS failed (exit code ${err.status}): see its output above.`) : err, 'tailwind');
}
if (markdownInput) fs.rmSync(markdownInput, { force: true });

// Tailwind's @layer blocks always lose to unlayered SCSS in the cascade regardless of order,
// so prepending here is only for readable file ordering, not precedence.
const tailwindCss = fs.readFileSync(output, 'utf-8');
const existingCss = fs.readFileSync(mainCss, 'utf-8');
fs.writeFileSync(mainCss, tailwindCss + '\n' + existingCss);
fs.unlinkSync(output);

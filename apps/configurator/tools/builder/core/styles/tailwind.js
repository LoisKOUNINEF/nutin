import { execFileSync } from 'child_process';
import * as fs from 'fs';
import path from 'path';
import { ensureDeps, errorExit, UserError, print } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';
import { builderConfig } from '../../builder.config.js';
import * as sass from 'sass';
import { readWidgetTags } from '../widget/widget-tags.js';
import { widgetScope, compileScoped } from '../widget/widget-css.js';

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
  const cliDir = path.join(process.cwd(), 'node_modules', '@tailwindcss', 'cli');
  const { bin } = JSON.parse(fs.readFileSync(path.join(cliDir, 'package.json'), 'utf-8'));
  return path.join(cliDir, typeof bin === 'string' ? bin : bin.tailwindcss);
}

let input = path.join(PATHS.source, 'styles', 'tailwind.css');
const output = path.join(PATHS.tempSource, 'tw-out.css');
const mainCss = path.join(PATHS.tempSource, 'main.css');

const args = [tailwindEntry(), '-i', input, '-o', output, '--silent'];
if (builderConfig.isProd) args.push('--minify');

try {
  execFileSync(process.execPath, args, { stdio: 'inherit' });
} catch (err) {
  // Tailwind's own error is above (stdio inherited): the summary only.
  errorExit(err.status !== undefined ? new UserError(`Tailwind CSS failed (exit code ${err.status}): see its output above.`) : err, 'tailwind');
}

// Tailwind's @layer blocks always lose to unlayered SCSS in the cascade regardless of order,
// so prepending here is only for readable file ordering, not precedence.
// Under the widget's tags, like the SCSS (see sass.js); as it is in a shadow root.
const shadow = builderConfig.widget.encapsulation === 'shadow';
if (!shadow && /@layer base\b/.test(fs.readFileSync(output, 'utf-8'))) {
  print.warn('src/styles/tailwind.css imports Tailwind\'s preflight (@layer base): it targets the host page\'s html and body. Import only tailwindcss/theme.css and tailwindcss/utilities.css.');
}
const tailwindCss = shadow ? fs.readFileSync(output, 'utf-8') : await compileScoped(sass, output, widgetScope(readWidgetTags()));
const existingCss = fs.readFileSync(mainCss, 'utf-8');
fs.writeFileSync(mainCss, tailwindCss + '\n' + existingCss);
fs.unlinkSync(output);

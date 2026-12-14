// Build step, after the styles (once per mode, see builder.js). In light DOM: nothing in main.css reaches outside the widget's elements
// (see css-leaks.js). In shadow roots (widget.encapsulation: 'shadow'), only the rules a shadow root
// ignores can (@property, @font-face: their names must start with a tag). They move to document.css,
// after the elements' reset (sass.js), and the shell adds it to the page. entry.ts imports both: document.css stays empty in light DOM.
import fs from 'fs';
import path from 'path';
import { errorExit, UserError } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';
import { builderConfig } from '../../builder.config.js';
import { readWidgetTags } from './widget-tags.js';
import { findLeaks, findGlobalNameLeaks } from './css-leaks.js';
import { splitDocumentRules } from './widget-css.js';

const MAIN_CSS = path.join(PATHS.tempSource, 'main.css');
const DOCUMENT_CSS = path.join(PATHS.tempSource, 'document.css');

// With both modes, the light-DOM pass comes first: the styles follow its rules, for both files.
const BOTH_MODES_NOTE = builderConfig.widget.modes.length > 1
  ? '\nThe widget is built in both modes ("widget.encapsulation"): its styles follow the light-DOM rules, for both files.'
  : '';

function throwOnProblems(problems, note = '') {
  if (problems.length === 0) return;
  throw new UserError(`The widget's styles would reach the host page, or never apply (compiled CSS):\n  - ${problems.join('\n  - ')}${note}`);
}

try {
  const css = fs.readFileSync(MAIN_CSS, 'utf-8');
  const options = { tags: readWidgetTags(), tailwind: Boolean(builderConfig.tailwind) };
  if (builderConfig.widget.encapsulation === 'shadow') {
    const { document, shadow } = splitDocumentRules(css);
    // What goes to the page: its document-wide names (@font-face families, @property) are the host page's too.
    throwOnProblems(findGlobalNameLeaks(document, options));
    fs.writeFileSync(MAIN_CSS, shadow);
    fs.appendFileSync(DOCUMENT_CSS, document);
  } else {
    throwOnProblems(findLeaks(css, options), BOTH_MODES_NOTE);
  }
} catch (err) {
  errorExit(err, 'check-widget-css');
}

import * as sass from 'sass';
import * as fs from 'fs';
import path from 'path';
import { getFilesRecursive, errorExit, UserError } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';
import { builderConfig } from '../../builder.config.js';
import { readWidgetTags } from '../widget/widget-tags.js';
import { widgetScope, widgetReset, compileScoped } from '../widget/widget-css.js';

const stylesOutput = path.join(PATHS.tempSource, 'main.css');

// global styles (partials)
const stylesPath = path.join(PATHS.source, 'styles');
const scssOrigins = builderConfig.sass.paths;
const scssPath = (origin) => path.join(stylesPath, origin);
const stylesInput = scssOrigins.map(origin => scssPath(origin));
const pathsToLoad = [ ...stylesInput ];
// resolves `@use "pkg:<package>/<subpath>"` through node_modules (package exports)
const importers = [ new sass.NodePackageImporter() ];

try {
  // Every stylesheet is compiled under the widget's tags, so none of it reaches the host page.
  // Each file on its own, as below: a component's styles too.
  // In a shadow root (widget.encapsulation: 'shadow'), as written: nothing outside it can match.
  const tags = readWidgetTags();
  const scope = widgetScope(tags);
  const shadow = builderConfig.widget.encapsulation === 'shadow';
  const options = { loadPaths: [ ...pathsToLoad ], importers };
  const compileAsWritten = async (file) => (await sass.compileAsync(file, { ...options, style: 'compressed' })).css;
  const compileUnderTags = (file) => compileScoped(sass, file, scope, options);
  const compile = shadow ? compileAsWritten : compileUnderTags;
  // widget.reset: false leaves the host page's inherited styles (and in light DOM, its bare-element rules) in.
  // In light DOM, the reset comes first in main.css. With shadow roots, it's for the elements themselves,
  // in the page: document.css (see check-widget-css.js), and main.css starts without it.
  const reset = builderConfig.widget.reset ? widgetReset(tags, { shadow }) : '';
  const [documentReset, inlineReset] = shadow ? [reset, ''] : ['', reset];
  fs.writeFileSync(path.join(PATHS.tempSource, 'document.css'), documentReset);
  let css = inlineReset + await compile(path.join(stylesPath, 'main.scss'));

  const appInput = path.join(PATHS.source, 'app');
  // Partials (_name.scss) only exist to be @use'd — compiling them standalone would duplicate their CSS.
  const appStyles = getFilesRecursive(appInput, 'scss').filter((file) => !path.basename(file).startsWith('_'));
  for (const style of appStyles) css += await compile(style);

  fs.writeFileSync(stylesOutput, css);
} catch (err) {
  // A stylesheet error (sassMessage set): its message already shows the file and line, so no stack.
  errorExit(err.sassMessage ? new UserError(err.message) : err, 'sass');
}

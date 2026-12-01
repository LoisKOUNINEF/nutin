// The bundle's entry (tools/builder/core/prod-bundle/esbuild.js, out as widget.js):
// the app's elements, with the compiled styles inside, as text.
// Kept out of widget.ts, which tests import: Node can't import a .css file.
import css from '../../main.css';
// Empty, except in shadow roots: the rules they ignore (@property, @font-face), for the page.
import documentCss from '../../document.css';
import { registerWidgets, exposeWidgets } from './widget.js';
import { widgets } from '../../app/widgets.js';

const registered = registerWidgets(widgets, css, documentCss);
// nutin.config.js "widget.globalName": without one, this is left out of the build.
// Not when another copy of the script defined the elements: this copy's mount() can't configure theirs.
if (globalThis.__NUTIN_WIDGET_GLOBAL__ && registered) exposeWidgets(globalThis.__NUTIN_WIDGET_GLOBAL__, widgets);

// What shouldn't ship in dist/src (paths relative to it, with "/"), and a dev build's bundle.
// bundles: [{ file, content }], the files the build writes for nutin.config.js "widget.encapsulation"
// (widget.js, and widget.shadow.js with both modes), content null when it's missing.
export function checkShippedFiles(files, bundles) {
  const problems = [];
  for (const { file, content } of bundles) {
    if (content === null) problems.push(`no ${file}: run the production build first`);
    else if (content.includes('sourceMappingURL=')) problems.push(`${file} is a dev build: run the production build`);
  }
  for (const file of files) {
    if (file.endsWith('.map')) problems.push(`${file}: a source map`);
    else if (/^(app|core)\//.test(file)) problems.push(`${file}: a source file`);
    else if (file === 'main.css') problems.push('main.css: the styles are inside widget.js');
  }
  return problems;
}

const MODES_LABEL = { light: "'light'", shadow: "'shadow'" };
const modesLabel = (modes) => (modes.length > 1 ? "both, ['light', 'shadow']" : MODES_LABEL[modes[0]]);

// The modes dist/ was built in (dist/.widget-modes.json, null in a build from before it) against
// nutin.config.js "widget.encapsulation" now: a message when they differ (that build's widget.js may be
// the other mode's), else null.
export function checkBuiltModes(builtModes, modes) {
  if (!Array.isArray(builtModes) || builtModes.join() === modes.join()) return null;
  return `dist/ was built with "widget.encapsulation" ${modesLabel(builtModes)}, and nutin.config.js now has ${modesLabel(modes)}`;
}

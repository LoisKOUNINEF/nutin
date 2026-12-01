// What shouldn't ship in dist/src (paths relative to it, with "/"), and a dev build's widget.js.
export function checkShippedFiles(files, widgetJs) {
  const problems = [];
  if (!files.includes('widget.js')) problems.push('no widget.js: run the production build first');
  for (const file of files) {
    if (file.endsWith('.map')) problems.push(`${file}: a source map`);
    else if (/^(app|core)\//.test(file)) problems.push(`${file}: a source file`);
    else if (file === 'main.css') problems.push('main.css: the styles are inside widget.js');
  }
  if (widgetJs && widgetJs.includes('sourceMappingURL=')) problems.push('widget.js is a dev build: run the production build');
  return problems;
}

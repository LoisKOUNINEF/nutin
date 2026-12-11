import { writeFile } from 'fs/promises';

/**
 * The demo page's script tag: widget.js, a classic deferred script, as a host page includes it (it carries
 * its styles). For a widget built in both modes (`modes`, see widget-config.js), a loader that picks
 * widget.shadow.js when the page's URL has ?shadow (/?shadow), else widget.js. Inserted from a script, so
 * it runs as soon as it's loaded: the elements upgrade then, as with defer.
 */
export function widgetScriptTag(modes = ['light']) {
  if (modes.length < 2) return '<script src="/widget.js" defer></script>';
  const src = "new URLSearchParams(location.search).has('shadow') ? '/widget.shadow.js' : '/widget.js'";
  return `<script>document.head.append(Object.assign(document.createElement('script'), { src: ${src} }));</script>`;
}

export async function addTags(htmlContent, filePath, { modes } = {}) {
  const tags = [
    { type: 'script', tag: widgetScriptTag(modes), position: 'head' }
  ];

  let modifiedHtml = htmlContent;
  
  for (const tag of tags) {
    modifiedHtml = addTag(modifiedHtml, tag);
  }

  await writeFile(filePath, modifiedHtml, "utf8");

  return modifiedHtml;
}

function addTag(htmlContent, { type, tag, position }) {
  if (type !== 'script') return htmlContent;

  const positionMap = {
    body: { regex: /<\/body>/i, replacement: (tag) => `${tag}</body>` },
    head: { regex: /<\/head>/i, replacement: (tag) => `${tag}</head>`, fallback: /<title>/i }
  };

  const pos = positionMap[position];

  if (pos.regex.test(htmlContent)) {
    return htmlContent.replace(pos.regex, pos.replacement(tag));
  } else if (pos.fallback && pos.fallback.test(htmlContent)) {
    return htmlContent.replace(pos.fallback, `${tag}<title>`);
  }
  
  return htmlContent + tag;
}

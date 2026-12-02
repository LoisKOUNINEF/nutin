import { writeFile } from 'fs/promises';

export async function addTags(htmlContent, filePath) {
  // widget.js carries its styles. A classic deferred script, as a host page includes it.
  const tags = [
    { type: 'script', src: 'widget.js', position: 'head' }
  ];

  let modifiedHtml = htmlContent;
  
  for (const tag of tags) {
    modifiedHtml = addTag(modifiedHtml, tag);
  }

  await writeFile(filePath, modifiedHtml, "utf8");

  return modifiedHtml;
}

function addTag(htmlContent, { type, src, href, position }) {
  if (type !== 'stylesheet' && type !== 'script') return htmlContent;

  const tagMap = {
    script: `<script src="/${src}" defer></script>`,
    stylesheet: `<link rel="stylesheet" href="/${href}">`
  };

  const positionMap = {
    body: { regex: /<\/body>/i, replacement: (tag) => `${tag}</body>` },
    head: { regex: /<\/head>/i, replacement: (tag) => `${tag}</head>`, fallback: /<title>/i }
  };

  const tag = tagMap[type];
  const pos = positionMap[position];

  if (pos.regex.test(htmlContent)) {
    return htmlContent.replace(pos.regex, pos.replacement(tag));
  } else if (pos.fallback && pos.fallback.test(htmlContent)) {
    return htmlContent.replace(pos.fallback, `${tag}<title>`);
  }
  
  return htmlContent + tag;
}

// The starter tag a `--type widget` project gets from its name: the CLI's widgetTagOf()
// (packages/nutin/lib/src/common/project-types.mjs). `foo` → `foo-widget`, `3d` → `x-3d`.

const RESERVED_ELEMENT_NAMES = ['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph'];

export function widgetTagOf(projectName: string): string {
  let tag = projectName.replace(/^@[^/]*\//, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  if (!/^[a-z]/.test(tag)) tag = `x-${tag}`;
  if (!tag.includes('-') || RESERVED_ELEMENT_NAMES.includes(tag)) tag = `${tag}-widget`;
  return tag;
}

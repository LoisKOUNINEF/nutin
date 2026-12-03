// The root element gets a class under the widget's prefix, so the host page's own classes never match it.
export const htmlTemplate = (name, prefix) => `<div class="${prefix}__${name.kebab}">${name.pascal} works !</div>
`;

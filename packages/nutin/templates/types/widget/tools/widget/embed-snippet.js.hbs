// The snippet validate:widget prints for a host page: --url and --sri, and the <script> tag with the
// widget's first element.
import crypto from 'crypto';
import { UserError } from '../utils/index.js';
import { takeOption } from '../utils/cli-options.js';

// The snippet's URL without --url.
export const PLACEHOLDER_URL = 'https://your-cdn.example.com/widget.js';

// A URL that looks like its file never changes once published: a version or a content hash in it
// (/v1/, /1.2.3/, @1.2.3, widget.0123abcd.js). Only a hint to add --sri: a path can hold numbers
// that aren't versions (/sites/42/), so this never adds an integrity hash by itself.
export function isVersionedUrl(url) {
  return /\/v?\d+(\.\d+)*\//.test(url) || /@\d+(\.\d+)*/.test(url) || /\.[0-9a-f]{8,}\.js(\?|$)/.test(url);
}

export function sriHash(content) {
  return `sha384-${crypto.createHash('sha384').update(content).digest('base64')}`;
}

// validate:widget's options: `--url <url>` (or `--url=<url>`), an absolute http(s) URL, and `--sri`.
// { url, sri, placeholder }: placeholder when no --url was given.
export function parseSnippetArgs(argv) {
  const sri = argv.includes('--sri');
  const value = takeOption([...argv], '--url');
  if (value === undefined) {
    if (sri) throw new UserError('--sri needs --url <where widget.js is served>: the hash pins that URL\'s file.');
    return { url: PLACEHOLDER_URL, sri, placeholder: true };
  }
  return { url: parseHttpUrl(value), sri, placeholder: false };
}

// Another file in the folder of `url` (the widget's: assets/ resolve against it), such as widget.shadow.js
// next to widget.js. The query and hash are dropped.
export function siblingUrl(url, file) {
  return new URL(file, url).href;
}

function parseHttpUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new UserError(`--url needs an absolute URL, like https://cdn.example.com/v1/widget.js (got "${value}").`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new UserError(`--url must be an http(s) URL (got "${value}").`);
  }
  return url.href;
}

// For a double-quoted HTML attribute.
function escapeAttribute(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

// What a host page pastes. With `sri`, an integrity hash, and the crossorigin it needs: only for a URL
// whose file never changes once published. A stable widget.js changes on each deploy, and a pasted
// integrity hash would then block it.
export function embedSnippet(url, tags, content, { sri = false } = {}) {
  const integrity = sri ? ` integrity="${sriHash(content)}" crossorigin="anonymous"` : '';
  return `<script src="${escapeAttribute(url)}"${integrity} defer></script>\n<${tags[0]}></${tags[0]}>`;
}

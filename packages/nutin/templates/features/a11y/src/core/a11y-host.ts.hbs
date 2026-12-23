// a11y-elements on this app's own sanitizer.
// The build points a11y-elements' host module ("a11y-elements/core/host") here (a11y-host-plugin.js), and so does
// testin-nutin (a11y-host-hook.js). Content given to a11y-elements (notify(), h(), confirmDialog(), ...) is then:
// - sanitized like the app's own markup, at nutin.config.js "a11y.trustLevel";
// - parsed through the app's one Trusted Types policy;
// - written with html`` and raw() from core, as well as a11y-elements' own raw()/trustedRaw().
// trustedRaw() keeps the ids and names raw() drops, but is sanitized too: nothing is inserted as is.
import { SafeHtml, raw as nutinRaw, trustedRaw as nutinTrustedRaw } from './base-classes/base-component/helpers/html.helper.js';
import { sanitizeToNodes } from './base-classes/base-component/helpers/security.helper.js';
// Not for its exports: imported here, core is reachable from a11y-elements' lazy chunks as a whole,
// so esbuild keeps it in one chunk. Without it, the helpers above (needed by a11y-elements) would
// split from the rest of core into a chunk of their own, which every page then loads.
import './index.js';
// Each export's type is the host module's own, so a change to that contract fails the typecheck.
import type * as A11yHost from 'a11y-elements/core/host';

// html``, raw() and trustedRaw() results are markup wherever a11y-elements takes content.
declare module 'a11y-elements/core/host' {
  interface HostMarkup {
    nutin: SafeHtml;
  }
}

// How a11y-elements brands its raw()/trustedRaw() values. Shared by every copy of the library
// (dist/browser loaded next to the aliased one), so markup made by any copy is recognized here.
const RAW = Symbol.for('a11y-elements/raw');
const SOURCE = Symbol.for('a11y-elements/raw-source');
const TRUSTED = Symbol.for('a11y-elements/raw-trusted');

type Branded = Record<symbol, unknown>;

export const raw: typeof A11yHost.raw = nutinRaw;

export const trustedRaw: typeof A11yHost.trustedRaw = nutinTrustedRaw;

export const isRaw: typeof A11yHost.isRaw = (value): value is A11yHost.Markup =>
  value instanceof SafeHtml || (typeof value === 'object' && value !== null && (value as Branded)[RAW] === true);

// Detached nodes, parsed with `parent` as context. `parent` is never touched.
export const rawNodes: typeof A11yHost.rawNodes = (value, parent) =>
  sanitizeToNodes(value instanceof SafeHtml ? value : fromBrand(value), parent, globalThis.__NUTIN_A11Y_TRUST_LEVEL__ ?? 'normal');

// Another copy's raw()/trustedRaw(), rebuilt with core's from its source. A copy too old to have one
// gives its markup through String().
function fromBrand(value: object): SafeHtml {
  const brand = value as Branded;
  const source = typeof brand[SOURCE] === 'string' ? brand[SOURCE] : String(value);
  return brand[TRUSTED] === true ? nutinTrustedRaw(source) : nutinRaw(source);
}

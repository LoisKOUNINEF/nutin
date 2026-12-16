import { UserError } from '../../../utils/index.js';

const TRUST_LEVELS = ['strict', 'normal', 'trusted'];

/**
 * nutin.config.js "a11y.trustLevel": how markup given to a11y-elements (html``, raw(), trustedRaw())
 * is sanitized. Undefined when it's not set: core/a11y-host.ts then uses 'normal'.
 * Throws a UserError for anything but an object with one of TRUST_LEVELS.
 */
export function resolveA11yTrustLevel(a11y) {
  if (a11y === undefined) return undefined;
  if (a11y === null || typeof a11y !== 'object' || Array.isArray(a11y)) {
    throw new UserError(`nutin.config.js "a11y" must be an object, such as { trustLevel: 'normal' } (got ${JSON.stringify(a11y)}).`);
  }
  const { trustLevel } = a11y;
  if (trustLevel !== undefined && !TRUST_LEVELS.includes(trustLevel)) {
    throw new UserError(`nutin.config.js "a11y.trustLevel" must be one of ${TRUST_LEVELS.map((level) => `'${level}'`).join(', ')} (got ${JSON.stringify(trustLevel)}).`);
  }
  return trustLevel;
}

import { UserError } from '../../../utils/index.js';

export const WIDGET_DEFAULTS = { globalName: false, reset: true, encapsulation: 'light', budget: false };

// In build order: a widget in both modes passes the light-DOM checks first.
const ENCAPSULATION_MODES = ['light', 'shadow'];
const BUDGET_SIZES =['min', 'gzip', 'brotli'];
// What the budget counts besides widget.js's JS: its bundled CSS, the files in assets/.
const BUDGET_INCLUDES = ['css', 'assets'];

// nutin.config.js "widget", checked: each key missing (or the whole block, in a project from before
// it) takes its default. Throws a UserError naming the invalid key.
export function resolveWidgetConfig(widget = {}) {
  if (widget === null || typeof widget !== 'object' || Array.isArray(widget)) {
    throw new UserError(`nutin.config.js "widget" must be an object (got ${JSON.stringify(widget)}).`);
  }
  const {
    globalName = WIDGET_DEFAULTS.globalName,
    reset = WIDGET_DEFAULTS.reset,
    encapsulation = WIDGET_DEFAULTS.encapsulation,
    budget = WIDGET_DEFAULTS.budget,
  } = widget;
  if (globalName !== false && (typeof globalName !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(globalName))) {
    throw new UserError(`nutin.config.js "widget.globalName" must be false or a JavaScript identifier, like "ShopWidgets" (got ${JSON.stringify(globalName)}).`);
  }
  if (typeof reset !== 'boolean') {
    throw new UserError(`nutin.config.js "widget.reset" must be true or false (got ${JSON.stringify(reset)}).`);
  }
  const modes = encapsulationModes(encapsulation);
  checkBudget(budget);
  // encapsulation: the first mode (each build pass sets its own, see builder.config.js).
  return { globalName, reset, encapsulation: modes[0], modes, budget };
}

// "widget.encapsulation" as the modes the build writes a file for, light first: 'light' or 'shadow',
// or both in an array (['light', 'shadow']: widget.js and widget.shadow.js).
function encapsulationModes(encapsulation) {
  const list = Array.isArray(encapsulation) ? encapsulation : [encapsulation];
  const valid = list.length > 0 && list.every((mode) => ENCAPSULATION_MODES.includes(mode)) && new Set(list).size === list.length;
  if (!valid) {
    throw new UserError(`nutin.config.js "widget.encapsulation" must be 'light', 'shadow' or both, ['light', 'shadow'] (got ${JSON.stringify(encapsulation)}).`);
  }
  return ENCAPSULATION_MODES.filter((mode) => list.includes(mode));
}

// The bundle's name for a mode, without .js: widget.js, or widget.shadow.js for the shadow-DOM file of a
// widget built in both modes. A widget in one mode always ships widget.js.
export function widgetFileOf(mode, modes) {
  return modes.length > 1 && mode === 'shadow' ? 'widget.shadow' : 'widget';
}

// false (no budget), or any of min, gzip and brotli, in bytes, and what it includes.
function checkBudget(budget) {
  if (budget === false) return;
  const valid = 'false or an object with any of min, gzip and brotli, in bytes, like { gzip: 10240 }, and an optional include';
  if (budget === null || typeof budget !== 'object' || Array.isArray(budget)) {
    throw new UserError(`nutin.config.js "widget.budget" must be ${valid} (got ${JSON.stringify(budget)}).`);
  }
  const { include, ...sizes } = budget;
  if (include !== undefined) checkBudgetInclude(include);
  for (const [name, value] of Object.entries(sizes)) {
    if (!BUDGET_SIZES.includes(name)) {
      throw new UserError(`nutin.config.js "widget.budget" has an unknown size "${name}": it must be ${valid}.`);
    }
    if (!Number.isInteger(value) || value <= 0) {
      throw new UserError(`nutin.config.js "widget.budget.${name}" must be a positive number of bytes (got ${JSON.stringify(value)}).`);
    }
  }
}

// "widget.budget.include": what the budget counts besides the JS.
function checkBudgetInclude(include) {
  if (Array.isArray(include) && include.every((item) => BUDGET_INCLUDES.includes(item))) return;
  throw new UserError(`nutin.config.js "widget.budget.include" must be an array of ${BUDGET_INCLUDES.map((item) => `'${item}'`).join(' and ')} (got ${JSON.stringify(include)}).`);
}

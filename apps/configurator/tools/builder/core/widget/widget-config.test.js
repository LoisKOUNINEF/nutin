import { resolveWidgetConfig, widgetFileOf, WIDGET_DEFAULTS } from './widget-config.js';

describe('widget-config', () => {
  it('resolveWidgetConfig gives the defaults for a missing block or key', () => {
    expect(resolveWidgetConfig()).toEqual({ ...WIDGET_DEFAULTS, modes: ['light'] });
    expect(resolveWidgetConfig({})).toEqual({ globalName: false, reset: true, encapsulation: 'light', modes: ['light'], budget: false });
    expect(resolveWidgetConfig({ reset: false }).reset).toBe(false);
    expect(resolveWidgetConfig({ globalName: 'ShopWidgets' }).globalName).toBe('ShopWidgets');
    expect(resolveWidgetConfig({ encapsulation: 'shadow' }).encapsulation).toBe('shadow');
    expect(resolveWidgetConfig({ budget: { gzip: 10240 } }).budget).toEqual({ gzip: 10240 });
    expect(resolveWidgetConfig({ budget: { gzip: 10240, include: ['css', 'assets'] } }).budget.include).toEqual(['css', 'assets']);
  });

  it('resolveWidgetConfig rejects an invalid block, global name or reset', () => {
    expect(() => resolveWidgetConfig(null)).toThrow('"widget" must be an object');
    expect(() => resolveWidgetConfig([])).toThrow('"widget" must be an object');
    expect(() => resolveWidgetConfig({ globalName: 'shop-widgets' })).toThrow('"widget.globalName" must be false or a JavaScript identifier');
    expect(() => resolveWidgetConfig({ globalName: true })).toThrow('(got true)');
    expect(() => resolveWidgetConfig({ globalName: '' })).toThrow('(got "")');
    expect(() => resolveWidgetConfig({ reset: 'no' })).toThrow('"widget.reset" must be true or false');
    expect(() => resolveWidgetConfig({ encapsulation: 'closed' })).toThrow('"widget.encapsulation" must be \'light\', \'shadow\' or both, [\'light\', \'shadow\'] (got "closed")');
  });

  it('resolveWidgetConfig takes both modes in an array, light first', () => {
    expect(resolveWidgetConfig({ encapsulation: 'shadow' }).modes).toEqual(['shadow']);
    const both = resolveWidgetConfig({ encapsulation: ['shadow', 'light'] });
    expect(both.modes).toEqual(['light', 'shadow']);
    expect(both.encapsulation).toBe('light');
    // One mode in an array is that mode.
    expect(resolveWidgetConfig({ encapsulation: ['shadow'] })).toEqual(resolveWidgetConfig({ encapsulation: 'shadow' }));
    expect(() => resolveWidgetConfig({ encapsulation: [] })).toThrow('(got [])');
    expect(() => resolveWidgetConfig({ encapsulation: ['light', 'light'] })).toThrow('(got ["light","light"])');
    expect(() => resolveWidgetConfig({ encapsulation: ['light', 'closed'] })).toThrow('(got ["light","closed"])');
  });

  it('widgetFileOf names the shadow-DOM bundle only for a widget in both modes', () => {
    expect(widgetFileOf('light', ['light'])).toBe('widget');
    expect(widgetFileOf('shadow', ['shadow'])).toBe('widget');
    expect(widgetFileOf('light', ['light', 'shadow'])).toBe('widget');
    expect(widgetFileOf('shadow', ['light', 'shadow'])).toBe('widget.shadow');
  });

  it('resolveWidgetConfig rejects an invalid budget', () => {
    expect(() => resolveWidgetConfig({ budget: 10240 })).toThrow('"widget.budget" must be false or an object');
    expect(() => resolveWidgetConfig({ budget: null })).toThrow('(got null)');
    expect(() => resolveWidgetConfig({ budget: { size: 1 } })).toThrow('unknown size "size"');
    expect(() => resolveWidgetConfig({ budget: { gzip: 0 } })).toThrow('"widget.budget.gzip" must be a positive number of bytes');
    expect(() => resolveWidgetConfig({ budget: { min: '25 KB' } })).toThrow('(got "25 KB")');
    expect(() => resolveWidgetConfig({ budget: { gzip: 1, include: 'css' } })).toThrow('"widget.budget.include" must be an array of \'css\' and \'assets\'');
    expect(() => resolveWidgetConfig({ budget: { gzip: 1, include: ['js'] } })).toThrow('(got ["js"])');
  });
});

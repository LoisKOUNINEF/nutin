import { A11yDemoOverlaysComponent } from '#root/dist/src/app/components/a11y-elements/a11y-demo-overlays/a11y-demo-overlays.component.js';
import { I18nService, Navigation } from '#root/dist/src/core/index.js';

const t = (key) => I18nService.translate(`a11y-demo-overlays.${key}`);

const OVERLAYS = [
  'a11y-blocking-loader', 'a11y-context-menu', 'a11y-drawer', 'a11y-dropdown', 'a11y-emergency-dialog', 'a11y-floating',
  'a11y-modal', 'a11y-notification-banner', 'a11y-popover', 'a11y-snackbar', 'a11y-tooltip',
];

function mount() {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const component = new A11yDemoOverlaysComponent(target);
  component.render();
  return component;
}

describe('A11yDemoOverlaysComponent', () => {
  beforeAll(() => {
    setupJsdom();
  });

  it('showcases every overlay', () => {
    const component = mount();
    for (const tag of OVERLAYS) {
      expect(document.querySelector(tag)).toBeTruthy();
    }
    component.destroy();
  });

  it('opens an overlay through its open attribute and closes it from a [data-a11y-demo-close] child', () => {
    const component = mount();
    const emergency = document.getElementById('a11y-demo-emergency');

    component.element.querySelector('[data-event="click:openOverlay:a11y-demo-emergency"]').click();
    expect(emergency.hasAttribute('open')).toBe(true);

    emergency.querySelector('[data-a11y-demo-close]').click();
    expect(emergency.hasAttribute('open')).toBe(false);
    component.destroy();
  });

  it('describes the emergency dialog by its message', () => {
    const component = mount();
    const emergency = document.getElementById('a11y-demo-emergency');
    const message = emergency.querySelector(`#${emergency.getAttribute('dialog-description')}`);
    expect(message.textContent).toBe(t('emergency-body'));
    component.destroy();
  });

  it('toggles the popover from its anchor', () => {
    const component = mount();
    const popover = document.getElementById('a11y-demo-popover');
    const anchor = document.getElementById('a11y-demo-popover-anchor');

    anchor.click();
    expect(popover.hasAttribute('open')).toBe(true);
    anchor.click();
    expect(popover.hasAttribute('open')).toBe(false);
    component.destroy();
  });

  it('removes overlays portaled to <body> when destroyed', () => {
    const component = mount();
    // What a11y-elements does on connect once its bundle is loaded.
    const modal = document.getElementById('a11y-demo-modal');
    const snackbar = document.getElementById('a11y-demo-snackbar');
    document.body.appendChild(modal);
    document.body.appendChild(snackbar);

    component.destroy();
    expect(document.getElementById('a11y-demo-modal')).toBeFalsy();
    expect(document.getElementById('a11y-demo-snackbar')).toBeFalsy();
    expect(document.querySelector('a11y-drawer')).toBeFalsy();
  });

  it('closes the blocking loader after its demo duration', () => {
    useFakeTimers();
    try {
      const component = mount();
      const loader = document.getElementById('a11y-demo-blocking-loader');

      component.element.querySelector('[data-event="click:openBlockingLoader"]').click();
      expect(loader.hasAttribute('open')).toBe(true);

      advanceTimersByTime(2500);
      expect(loader.hasAttribute('open')).toBe(false);
      component.destroy();
    } finally {
      useRealTimers();
    }
  });

  it('routes its back link through the SPA router', () => {
    const navigateSpy = spyOn(Navigation, 'navigateTo').andCallFake(() => {});
    const component = mount();
    try {
      component.element.querySelector('.a11y-demo__back').click();
    } finally {
      navigateSpy.restore();
    }
    expect(navigateSpy.lastCall[0]).toBe('/a11y-elements');
    component.destroy();
  });

  it('shows each snackbar variant, including the undo action', () => {
    const component = mount();
    const calls = [];
    // The elements aren't defined under jsdom, so stand in for the upgraded element's API.
    document.getElementById('a11y-demo-snackbar').notify = (message, options) => calls.push([message, options]);

    ['info', 'success', 'error'].forEach((type) => component.element.querySelector(`[data-event="click:showSnackbar:${type}"]`).click());
    expect(calls.map(([message, options]) => [message, options.type])).toEqual([
      [t('snackbar-info'), 'info'],
      [t('snackbar-success'), 'success'],
      [t('snackbar-error'), 'error'],
    ]);

    component.element.querySelector('[data-event="click:showSnackbarWithAction"]').click();
    const [message, options] = calls[3];
    expect(message).toBe(t('snackbar-deleted'));
    expect(options.actionText).toBe(t('snackbar-undo'));

    options.onAction();
    expect(calls[4]).toEqual([t('snackbar-restored'), { position: 'bottom', maxStack: 3, type: 'success' }]);
    component.destroy();
  });

  it('shows each banner variant and dismisses them all on destroy', () => {
    const component = mount();
    const banner = document.getElementById('a11y-demo-banner');
    const shown = [];
    let dismissed = 0;
    banner.notify = (message, options) => shown.push([message, options.type]);
    banner.dismissAll = () => { dismissed += 1; };

    ['info', 'success', 'error'].forEach((type) => component.element.querySelector(`[data-event="click:showBanner:${type}"]`).click());
    expect(shown).toEqual([[t('banner-info'), 'info'], [t('banner-success'), 'success'], [t('banner-error'), 'error']]);

    component.destroy();
    expect(dismissed).toBe(1);
  });

  it('shows a banner with an action and one with onClose, both reporting through the snackbar', () => {
    const component = mount();
    const shown = [];
    const notified = [];
    document.getElementById('a11y-demo-banner').notify = (message, options) => shown.push([message, options]);
    document.getElementById('a11y-demo-snackbar').notify = (message, options) => notified.push([message, options]);

    component.element.querySelector('[data-event="click:showBannerWithAction"]').click();
    const [actionMessage, actionOptions] = shown[0];
    expect(actionMessage).toBe(t('banner-update'));
    expect(actionOptions.actionText).toBe(t('banner-reload'));
    expect(actionOptions.onClose).toBeUndefined();
    actionOptions.onAction();
    expect(notified[0]).toEqual([t('banner-reloaded'), { position: 'bottom', maxStack: 3, type: 'success' }]);

    component.element.querySelector('[data-event="click:showBannerWithClose"]').click();
    const [closeMessage, closeOptions] = shown[1];
    expect(closeMessage).toBe(t('banner-cookies'));
    expect(closeOptions.type).toBe('warning');
    expect(closeOptions.onAction).toBeUndefined();
    closeOptions.onClose();
    expect(notified[1]).toEqual([t('banner-closed'), { position: 'bottom', maxStack: 3 }]);
    component.destroy();
  });

  it('shows a toast with onClose that reports through another toast', () => {
    const component = mount();
    const calls = [];
    document.getElementById('a11y-demo-snackbar').notify = (message, options) => calls.push([message, options]);

    component.element.querySelector('[data-event="click:showSnackbarWithClose"]').click();
    const [message, options] = calls[0];
    expect(message).toBe(t('snackbar-closable'));
    expect(options.type).toBe('warning');
    expect(options.onAction).toBeUndefined();

    options.onClose();
    expect(calls[1]).toEqual([t('snackbar-closed'), { position: 'bottom', maxStack: 3 }]);
    component.destroy();
  });

  it("doesn't notify from the onClose toast when the snackbar's removal runs it on destroy", () => {
    const component = mount();
    const snackbar = document.getElementById('a11y-demo-snackbar');
    const notified = [];
    let onClose;
    snackbar.notify = (message, options) => { notified.push(message); onClose = options.onClose; };
    // Removing the upgraded region calls dismissAll(), which runs onClose.
    const remove = snackbar.remove.bind(snackbar);
    snackbar.remove = () => { onClose?.(); remove(); };

    component.element.querySelector('[data-event="click:showSnackbarWithClose"]').click();
    component.destroy();
    expect(typeof onClose).toBe('function');
    expect(notified).toEqual([t('snackbar-closable')]);
  });

  it('shows toasts and banners at the position picked in their selects', () => {
    const component = mount();
    const notified = [];
    const shown = [];
    document.getElementById('a11y-demo-snackbar').notify = (message, options) => notified.push(options.position);
    document.getElementById('a11y-demo-banner').notify = (message, options) => shown.push(options.position);
    const snackbarSelect = component.element.querySelector('select[name="a11y-demo-snackbar-position"]');
    const bannerSelect = component.element.querySelector('select[name="a11y-demo-banner-position"]');
    expect([...snackbarSelect.options].map((option) => option.value))
      .toEqual(['top-left', 'top', 'top-right', 'bottom-right', 'bottom', 'bottom-left']);
    expect([...bannerSelect.options].map((option) => option.value)).toEqual(['top', 'bottom']);

    component.element.querySelector('[data-event="click:showSnackbar:info"]').click();
    component.element.querySelector('[data-event="click:showBanner:info"]').click();
    snackbarSelect.value = 'top-right';
    bannerSelect.value = 'bottom';
    component.element.querySelector('[data-event="click:showSnackbarWithAction"]').click();
    component.element.querySelector('[data-event="click:showBannerWithClose"]').click();
    component.element.querySelector('[data-event="click:showBannerWithAction"]').click();

    expect(notified).toEqual(['bottom', 'top-right']);
    expect(shown).toEqual(['top', 'bottom', 'bottom']);
    component.destroy();
  });

  it('passes the max stacking items picked in their selects', () => {
    const component = mount();
    const notified = [];
    const shown = [];
    document.getElementById('a11y-demo-snackbar').notify = (message, options) => notified.push(options.maxStack);
    document.getElementById('a11y-demo-banner').notify = (message, options) => shown.push(options.maxStack);
    const snackbarSelect = component.element.querySelector('select[name="a11y-demo-snackbar-max-stack"]');
    const bannerSelect = component.element.querySelector('select[name="a11y-demo-banner-max-stack"]');
    expect([...snackbarSelect.options].map((option) => option.value)).toEqual(['1', '2', '3', '4', '5']);
    expect([...bannerSelect.options].map((option) => option.value)).toEqual(['1', '2', '3', '4', '5']);

    component.element.querySelector('[data-event="click:showSnackbar:info"]').click();
    component.element.querySelector('[data-event="click:showBanner:info"]').click();
    snackbarSelect.value = '1';
    bannerSelect.value = '5';
    component.element.querySelector('[data-event="click:showSnackbar:error"]').click();
    component.element.querySelector('[data-event="click:showBanner:error"]').click();

    expect(notified).toEqual([3, 1]);
    expect(shown).toEqual([3, 5]);
    component.destroy();
  });

  it("doesn't notify from the onClose banner when dismissAll() runs it on destroy", () => {
    const component = mount();
    const banner = document.getElementById('a11y-demo-banner');
    const notified = [];
    let onClose;
    banner.notify = (message, options) => { onClose = options.onClose; };
    banner.dismissAll = () => onClose?.();
    document.getElementById('a11y-demo-snackbar').notify = (message) => notified.push(message);

    component.element.querySelector('[data-event="click:showBannerWithClose"]').click();
    component.destroy();
    expect(typeof onClose).toBe('function');
    expect(notified).toEqual([]);
  });

  it("doesn't notify from the help launcher's onClose when its removal collapses it on destroy", () => {
    const component = mount();
    const help = document.getElementById('a11y-demo-floating-help');
    const notified = [];
    document.getElementById('a11y-demo-snackbar').notify = (message) => notified.push(message);
    // Removed while expanded, the upgraded element calls onClose('collapse') synchronously.
    const remove = help.remove.bind(help);
    help.remove = () => { help.onClose('collapse'); remove(); };

    component.destroy();
    expect(notified).toEqual([]);
  });

  it('removes a pending confirmDialog() modal on destroy', () => {
    const component = mount();
    // confirmDialog() appends its modal to <body>, outside the component's overlays.
    const confirm = document.createElement('a11y-modal');
    confirm.className = 'a11y-confirm';
    document.body.appendChild(confirm);

    component.destroy();
    expect(confirm.isConnected).toBe(false);
  });

  it('notifies the selected menu item, but not a disabled one', () => {
    const component = mount();
    const calls = [];
    document.getElementById('a11y-demo-snackbar').notify = (message) => calls.push(message);
    const items = [...document.getElementById('a11y-demo-dropdown').querySelectorAll('[role="menuitem"]')];
    const enabled = items.find((item) => item.getAttribute('aria-disabled') !== 'true');
    const disabled = items.find((item) => item.getAttribute('aria-disabled') === 'true');

    enabled.click();
    disabled.click();
    document.getElementById('a11y-demo-dropdown').click();
    // html``: the item's name in bold.
    expect(calls.map((message) => message.value)).toEqual([`${t('menu-selected')} <strong>${enabled.textContent.trim()}</strong>`]);
    component.destroy();
  });

  it('shows each hidden floating example and collapses the help panel from its close button', () => {
    const component = mount();
    const ids = ['a11y-demo-floating-menu', 'a11y-demo-floating-bubble', 'a11y-demo-floating-help'];
    expect(ids.every((id) => document.getElementById(id).hidden)).toBe(true);

    ids.forEach((id) => component.element.querySelector(`[data-event="click:showFloating:${id}"]`).click());
    expect(ids.some((id) => document.getElementById(id).hidden)).toBe(false);

    const help = document.getElementById('a11y-demo-floating-help');
    let collapsed = 0;
    // The elements aren't defined under jsdom, so stand in for the upgraded element's API.
    help.collapse = () => collapsed++;
    help.querySelector('[data-a11y-demo-close]').click();
    expect(collapsed).toBe(1);
    expect(help.hasAttribute('hidden')).toBe(false);
    component.destroy();
  });

  it('removes floating elements moved to <body> when destroyed', () => {
    const component = mount();
    // What <a11y-floating> does on connect: it moves into a body-level stack.
    const stack = document.createElement('div');
    stack.className = 'a11y-floating-stack';
    document.body.appendChild(stack);
    stack.appendChild(document.getElementById('a11y-demo-floating-help'));

    component.destroy();
    expect(document.querySelector('a11y-floating')).toBeFalsy();
    stack.remove();
  });

  it('restarts the blocking loader timer when reopened before it closes', () => {
    useFakeTimers();
    try {
      const component = mount();
      const loader = document.getElementById('a11y-demo-blocking-loader');
      const button = component.element.querySelector('[data-event="click:openBlockingLoader"]');

      button.click();
      advanceTimersByTime(2000);
      button.click();
      advanceTimersByTime(2000);
      expect(loader.hasAttribute('open')).toBe(true);
      advanceTimersByTime(500);
      expect(loader.hasAttribute('open')).toBe(false);

      button.click();
      component.destroy();
    } finally {
      useRealTimers();
    }
  });

  it('toggles the modal non-dismissible live from its switch, and closes it from Close either way', () => {
    const component = mount();
    const modal = document.getElementById('a11y-demo-modal');
    const input = modal.querySelector('[data-a11y-demo-non-dismissible]');
    modal.setAttribute('open', '');

    input.checked = true;
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
    expect(modal.hasAttribute('non-dismissible')).toBe(true);

    input.checked = false;
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
    expect(modal.hasAttribute('non-dismissible')).toBe(false);

    input.checked = true;
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
    modal.querySelector('[data-a11y-demo-close]').click();
    expect(modal.hasAttribute('open')).toBe(false);
    component.destroy();
  });

  it('removes the tooltip inside the modal once portaled to <body>, on destroy', () => {
    const component = mount();
    const tooltip = document.getElementById('a11y-demo-modal-tooltip');
    expect(tooltip.getAttribute('anchor')).toBe('a11y-demo-modal-tooltip-anchor');
    document.body.appendChild(tooltip);
    component.destroy();
    expect(document.getElementById('a11y-demo-modal-tooltip')).toBeFalsy();
  });

  it('reports the help launcher onClose reason through the snackbar', () => {
    const component = mount();
    const calls = [];
    document.getElementById('a11y-demo-snackbar').notify = (message) => calls.push(message);
    const help = document.getElementById('a11y-demo-floating-help');
    expect(help.hasAttribute('dismissible')).toBe(true);

    help.onClose('collapse');
    help.onClose('dismiss');
    expect(calls).toEqual([t('floating-closed-collapse'), t('floating-closed-dismiss')]);
    component.destroy();
  });

  it('names the popover with its label attribute', () => {
    const component = mount();
    expect(document.getElementById('a11y-demo-popover').getAttribute('label')).toBe(t('popover-label'));
    component.destroy();
  });
});

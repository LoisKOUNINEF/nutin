import type { LiveRegionElement } from 'a11y-elements/components/live-region/element';
import type { ReorderDetail } from 'a11y-elements/components/reorder';
import type { TabsElement } from 'a11y-elements/components/tabs/element';
import type { TreeElement } from 'a11y-elements/components/tree/element';
import type { ValueElement } from 'a11y-elements/core';
import { Component, I18nService, Navigation, html } from '../../../../core/index.js';
import { loadAnnounce } from '../../../helpers/a11y-elements/load-a11y-elements.helper.js';

// Text rendered inside (or as attributes of) an <a11y-*> element is
// interpolated here rather than through data-i18n: data-i18n replaces an
// element's textContent after render, wiping the markup the element builds.
const translate = (key: string) => I18nService.translate(`a11y-demo-components.${key}`);

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

// The value elements shown in the "getValue() / setValue()" section, by id, with
// the value each one starts with in the template (what Reset restores).
const VALUE_ELEMENTS: ReadonlyArray<readonly [id: string, initial: unknown]> = [
  ['a11y-demo-toppings', []],
  ['a11y-demo-plan', 'basic'],
  ['a11y-demo-framework', 'nutin'],
  ['a11y-demo-notifications', true],
];

const ORDER_DURATION = 2500;

type DemoValueElement = HTMLElement & Partial<ValueElement<unknown>>;
type DemoTreeElement = HTMLElement & Partial<Pick<TreeElement, 'onToggle' | 'onActivate' | 'onChange' | 'expandAll' | 'collapseAll'>>;
type DemoLiveRegionElement = HTMLElement & Partial<Pick<LiveRegionElement, 'announce'>>;

// The files tree's lazy folder: its children are only rendered when it first opens.
interface LazyNode {
  name: string;
  children?: LazyNode[];
}
const LAZY_FOLDER = 'src/assets';
const LAZY_CHILDREN: LazyNode[] = [{ name: 'images', children: [{ name: 'favicon.ico' }] }];

export class A11yDemoComponentsComponent extends Component {
  private focusableClicks = 0;
  private cardLinkButtonClicks = 0;
  private cartItems = 0;
  private orderTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(mountTarget: HTMLElement) {
    super({templateFn, mountTarget});
  }

  protected override onAfterRender(): void {
    // A plain property, not an attribute: since 0.2.0, properties set before
    // the element is upgraded are kept, so load order doesn't matter here.
    const username = this.element.querySelector('#a11y-demo-username') as (HTMLElement & { validators?: unknown }) | null;
    if (username) username.validators = [(value: string) => (/\s/.test(value) ? translate('input-username-no-spaces') : null)];

    // Called on user changes only: not by select() or `selected`.
    const tabs = this.element.querySelector('#a11y-demo-tabs') as (HTMLElement & Partial<Pick<TabsElement, 'onChange'>>) | null;
    if (tabs) tabs.onChange = (name) => this.setText('#a11y-demo-tabs-status', `${translate('tabs-selected')} ${name}`);

    // Called on user changes only: setValue() (the Reset button) is silent.
    for (const [id] of VALUE_ELEMENTS) {
      const element = this.valueElement(id);
      if (element) element.onChange = (value) => this.setText('#a11y-demo-values-change', `${element.localName}: ${JSON.stringify(value)}`);
    }
    this.setUpReorder();
    this.setUpTrees();
    this.setUpToolbarSizeMenu();
    super.onAfterRender();
  }

  // The size menu portals itself to <body> once its chunk defines it (possibly during
  // this render), so it's looked up in the whole document and its clicks are handled
  // here rather than through data-event. Its items' aria-checked is the page's to keep.
  private setUpToolbarSizeMenu(): void {
    const menu = this.toolbarSizeMenu();
    if (!menu) return;
    const onClick = (event: Event): void => {
      const item = (event.target as HTMLElement).closest<HTMLElement>('[role="menuitemradio"]');
      if (!item) return;
      for (const radio of menu.querySelectorAll('[role="menuitemradio"]')) radio.setAttribute('aria-checked', String(radio === item));
      this.toolbarNote()?.classList.toggle('a11y-demo__toolbar-note--large', item.dataset.size === 'large');
    };
    menu.addEventListener('click', onClick);
    this.eventListeners.push([menu, 'click', onClick]);
  }

  // A portaled menu lives outside this.element, so destroy() wouldn't remove it.
  protected override onBeforeDestroy(): void {
    if (this.orderTimer) clearTimeout(this.orderTimer);
    this.toolbarSizeMenu()?.remove();
    super.onBeforeDestroy();
  }

  // The button's states follow the checkbox and the pending order. Through attributes,
  // which also work before <a11y-button> is upgraded.
  private syncOrder(): void {
    const order = this.element.querySelector('#a11y-demo-order');
    const terms = this.element.querySelector<HTMLInputElement>('#a11y-demo-order-terms');
    if (!order || !terms) return;
    const busy = this.orderTimer !== null;
    order.toggleAttribute('busy', busy);
    if (terms.checked) order.removeAttribute('disabled-reason');
    else order.setAttribute('disabled-reason', translate('button-reason'));

    const heard = busy ? 'button-busy' : terms.checked ? 'button-heard-available' : 'button-heard-unavailable';
    this.setText('#a11y-demo-order-heard', translate(heard));
    this.setText('#a11y-demo-order-status', ''); // the previous order's
  }

  // No guard needed: <a11y-button> stops the clicks while it's unavailable or busy.
  private placeOrder(): void {
    this.orderTimer = setTimeout(() => {
      this.orderTimer = null;
      this.syncOrder();
      this.setText('#a11y-demo-order-status', translate('button-ordered'));
    }, ORDER_DURATION);
    this.syncOrder();
  }

  private toolbarSizeMenu(): HTMLElement | null {
    return document.getElementById('a11y-demo-toolbar-size-menu');
  }

  private toolbarNote(): HTMLElement | null {
    return this.element.querySelector('#a11y-demo-toolbar-note');
  }

  private toggleFormat(format: string, button: HTMLElement): void {
    const pressed = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(pressed));
    this.toolbarNote()?.classList.toggle(`a11y-demo__toolbar-note--${format}`, pressed);
  }

  // The attribute rather than the property: it also works before the element is upgraded.
  private toggleToolbarOrientation(button: HTMLElement): void {
    const vertical = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(vertical));
    const toolbar = this.element.querySelector('#a11y-demo-toolbar');
    if (vertical) toolbar?.setAttribute('orientation', 'vertical');
    else toolbar?.removeAttribute('orientation');
  }

  // <a11y-reorder> never moves the items itself: render each order it reports
  // (moving the nodes is enough here). The order to keep comes with `change`.
  private setUpReorder(): void {
    const reorder = this.element.querySelector('#a11y-demo-reorder');
    if (!reorder) return;
    const render = (event: Event): void => {
      const { order } = (event as CustomEvent<ReorderDetail>).detail;
      const list = reorder.querySelector('ul');
      if (!list) return;
      for (const key of order) {
        const item = list.querySelector(`[data-reorder-item="${key}"]`);
        if (item) list.append(item);
      }
    };
    reorder.addEventListener('a11y-reorder-move', render);
    reorder.addEventListener('a11y-reorder-cancel', render);
    reorder.addEventListener('a11y-reorder-change', (event) => {
      render(event);
      this.setText('#a11y-demo-reorder-order', (event as CustomEvent<ReorderDetail>).detail.order.join(', '));
    });
  }

  private setUpTrees(): void {
    const files = this.element.querySelector('#a11y-demo-tree-files') as DemoTreeElement | null;
    if (files) {
      files.onToggle = (item, expanded) => {
        if (expanded && item.dataset.treeItem === LAZY_FOLDER && !item.querySelector('[data-tree-group]')) {
          item.append(this.lazyGroup(LAZY_FOLDER, LAZY_CHILDREN));
        }
      };
      files.onActivate = (item) => this.setText('#a11y-demo-tree-files-status', `${translate('tree-activated')} ${item.dataset.treeItem}`);
    }
    // Called on user changes only: not by `selected` or `selectedKeys`.
    const toppings = this.element.querySelector('#a11y-demo-tree-toppings') as DemoTreeElement | null;
    if (toppings) toppings.onChange = (_key, selected) => this.setText('#a11y-demo-tree-toppings-status', selected.join(', '));
  }

  // Built node by node, not from an HTML string: the site enforces Trusted Types.
  // Keys extend the parent's (src/assets/images), as in the markup; a folder gets a toggle and its own group.
  private lazyGroup(parentKey: string, nodes: LazyNode[]): HTMLUListElement {
    const group = document.createElement('ul');
    group.setAttribute('data-tree-group', '');
    for (const node of nodes) {
      const key = `${parentKey}/${node.name}`;
      const item = document.createElement('li');
      item.dataset.treeItem = key;
      const label = document.createElement('span');
      label.setAttribute('data-tree-label', '');
      if (node.children) {
        const toggle = document.createElement('span');
        toggle.setAttribute('data-tree-toggle', '');
        label.append(toggle, `${node.name}/`);
        item.append(label, this.lazyGroup(key, node.children));
      } else {
        label.textContent = node.name;
        item.append(label);
      }
      group.append(item);
    }
    return group;
  }

  private treeElement(): DemoTreeElement | null {
    return this.element.querySelector('#a11y-demo-tree-files');
  }

  // Opens every rendered parent, assets/ included: opening it renders images/, which starts
  // closed (a11y-tree's rule for children added later), so a second call opens images/ too.
  private expandFiles(): void {
    this.treeElement()?.expandAll?.();
  }

  private collapseFiles(): void {
    this.treeElement()?.collapseAll?.();
  }

  // The region's announce() has the text read even when it's unchanged ("Announce again").
  private announceCart(): void {
    const region = this.element.querySelector('#a11y-demo-live-region') as DemoLiveRegionElement | null;
    region?.announce?.(translate(this.cartItems === 1 ? 'live-region-item' : 'live-region-items').replace('{count}', String(this.cartItems)));
  }

  private addToCart(): void {
    this.cartItems++;
    this.announceCart();
  }

  private repeatCart(): void {
    this.announceCart();
  }

  private announceCopied(): void {
    void loadAnnounce().then(({ announce }) => announce(translate('announce-copied')));
  }

  private announceConnectionLost(): void {
    void loadAnnounce().then(({ announce }) => announce(translate('announce-connection-lost'), { politeness: 'assertive' }));
  }

  private valueElement(id: string): DemoValueElement | null {
    return this.element.querySelector(`#${id}`);
  }

  private setText(selector: string, text: string): void {
    const output = this.element.querySelector(selector);
    if (output) output.textContent = text;
  }

  // Optional calls: the methods only exist once the element is upgraded.
  private readValues(): void {
    const lines = VALUE_ELEMENTS.map(([id]) => {
      const element = this.valueElement(id);
      return `${element?.localName ?? id}: ${JSON.stringify(element?.getValue?.())}`;
    });
    this.setText('#a11y-demo-values-output', lines.join('\n'));
  }

  private resetValues(): void {
    for (const [id, initial] of VALUE_ELEMENTS) this.valueElement(id)?.setValue?.(initial);
    this.readValues();
  }

  private _navigateTo(href: string): void {
    Navigation.navigateTo(href);
  }

  private stepProgress(): void {
    const progress = this.element.querySelector('#a11y-demo-progress');
    if (!progress) return;
    const value = Number(progress.getAttribute('value') ?? 0);
    progress.setAttribute('value', String(value >= 100 ? 0 : value + 20));
  }

  // Only reached once every field is valid: an invalid submit is blocked
  // natively, and a11y-input shows its errors and focuses the first one.
  private submitDemoForm(event: SubmitEvent): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    form.reset();
    const status = this.element.querySelector('#a11y-demo-form-status');
    if (status) status.textContent = translate('input-submitted');
  }

  private countFocusable(): void {
    const output = this.element.querySelector('#a11y-demo-focusable-count');
    if (output) output.textContent = String(++this.focusableClicks);
  }

  // A control inside an <a11y-card-link> keeps its own click: the card doesn't forward it to the link.
  private countCardLinkButton(): void {
    const output = this.element.querySelector('#a11y-demo-card-link-count');
    if (output) output.textContent = String(++this.cardLinkButtonClicks);
  }
}

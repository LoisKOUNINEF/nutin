import { WidgetComponent, html } from '../../../core/index.js';

// The attributes the host page sets: <nutin-configurator name="Ada">. Each type parses its value:
// 'string', 'number', 'boolean' (present and not "false") or 'json'. A missing one is undefined.
export const helloAttributes = { name: 'string' } as const;
type HelloConfig = Nutin.WidgetConfig<typeof helloAttributes>;

const templateFn = (config: HelloConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// The root of each <nutin-configurator>, mounted inside it. When the host changes an attribute,
// onConfigChanged() takes the new config and re-renders (override it to patch instead).
export class HelloComponent extends WidgetComponent<HelloConfig> {
  constructor(mountTarget: HTMLElement, config: HelloConfig) {
    super({ templateFn, mountTarget, config });
  }

  // DOM events out: the host page listens on the element (element.addEventListener('greet', ...)).
  // composed: true lets it out of a shadow root (widget.encapsulation: 'shadow').
  protected _greet(): void {
    this.element.dispatchEvent(new CustomEvent('greet', { bubbles: true, composed: true, detail: { name: this.config.name ?? 'world' } }));
  }
}

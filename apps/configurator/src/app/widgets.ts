import { defineWidgets } from '../core/index.js';
import { HelloComponent, helloAttributes } from './components/hello/hello.component.js';

// The custom elements this widget defines: tag → root component, and the attributes the host page sets.
// Tags are lowercase, with a hyphen, and unique: start them with your project's name, so they can't
// clash with the host page's own elements.
// An element with attributes needs a WidgetComponent root (it gets the new config when they change).
// One without takes any component class as it is: 'my-badge': BadgeComponent.
// Every element shares the page's Services: per-element state belongs in its components.
export const widgets = defineWidgets({
  'nutin-configurator': { component: HelloComponent, attributes: helloAttributes },
});

import { defineWidgets } from '../core/index.js';
import { ConfiguratorComponent, configuratorAttributes } from './components/configurator/configurator.component.js';

// <nutin-configurator>: a Nutin project configurator, embedded on nutin.dev's home page.
export const widgets = defineWidgets({
  'nutin-configurator': { component: ConfiguratorComponent, attributes: configuratorAttributes },
});

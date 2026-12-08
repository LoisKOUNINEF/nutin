import { HomeView } from './views/home/home.view.js';
import { NotFoundView } from './views/not-found/not-found.view.js';
import { markdownRoutes } from './markdown/markdown-routes.js';

const a11yElementsView: Nutin.ViewFactory = () => import('./views/a11y-elements/a11y-elements.view.js').then((m) => new m.A11yElementsView());
// /a11y-elements/demo without a known page redirects to the index (/a11y-elements).
// The components demo used to be /a11y-elements/demo/elements (still linked from the a11y-elements README).
const a11yDemoExists: Nutin.RouteGuard = ({ page }) =>
  page === 'elements' ? '/a11y-elements/demo/components' : page === 'components' || page === 'overlays' || '/a11y-elements';

// The a11y-elements README (1.2.0 and earlier) links to the demos at /a11y-elements/elements|overlays.
// Can go once a11y-elements releases > 1.2.0.
const legacyA11yDemoRedirect: Nutin.RouteGuard = ({ slug }) =>
  slug === 'elements' ? '/a11y-elements/demo/components' : slug === 'overlays' ? '/a11y-elements/demo/overlays' : true;

// The bare /articles would show the first article (Why Nutin): only /articles/<slug> exists.
const articlePageOnly: Nutin.RouteGuard = ({ slug }) => !!slug || '/404';

// docs, changelog, tutorial, articles, guides, a11y-elements: see nutin.config.js "markdownSources".
const docsRoutes = markdownRoutes({
  view: (id) => import('./views/markdown-page/markdown-page.view.js').then((m) => new m.MarkdownPageView(id)),
});
// Runs a guard of the site's before a generated Markdown route's own page-exists guard.
function guardFirst(path: string, guard: Nutin.RouteGuard): void {
  const route = docsRoutes[path];
  if (route && typeof route !== 'function') {
    docsRoutes[path] = { ...route, guards: [guard, ...(route.guards ?? [])] };
  }
}
guardFirst('/a11y-elements/:slug?', legacyA11yDemoRedirect);
guardFirst('/articles/:slug?', articlePageOnly);

// Home and 404 are in the main bundle; every other view is lazy.
export const appRoutes: Nutin.Routes = {
  '/': () => new HomeView(),
  // Before the Markdown routes: "a11y-elements" source's '/a11y-elements/:slug?' would also match the bare /a11y-elements.
  '/a11y-elements': a11yElementsView,
  '/a11y-elements/demo/:page?': { view: a11yElementsView, guards: [a11yDemoExists] },
  ...docsRoutes,
  '/404': () => new NotFoundView(),
}

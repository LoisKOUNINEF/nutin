import { HomeView } from './views/home/home.view.js';
import { NotFoundView } from './views/not-found/not-found.view.js';
import { markdownRoutes } from './markdown/markdown-routes.js';

const a11yElementsView: Nutin.ViewFactory = () => import('./views/a11y-elements/a11y-elements.view.js').then((m) => new m.A11yElementsView());
// /a11y-elements/demo without a known page redirects to the index (/a11y-elements).
const a11yDemoExists: Nutin.RouteGuard = ({ page }) => page === 'elements' || page === 'overlays' || '/a11y-elements';

// Current a11y-elements README (1.2.0 and earlier) link to the demos at their old URLs.
// Can go once a11y-elements releases > 1.2.0.
const legacyA11yDemoRedirect: Nutin.RouteGuard = ({ slug }) =>
  slug === 'elements' || slug === 'overlays' ? `/a11y-elements/demo/${slug}` : true;

// docs, changelog, tutorial, articles, guides, a11y-elements: see nutin.config.js "markdownSources".
const docsRoutes = markdownRoutes({
  view: (id) => import('./views/markdown-page/markdown-page.view.js').then((m) => new m.MarkdownPageView(id)),
});
const a11yDocsRoute = docsRoutes['/a11y-elements/:slug?'];
if (a11yDocsRoute && typeof a11yDocsRoute !== 'function') {
  docsRoutes['/a11y-elements/:slug?'] = { ...a11yDocsRoute, guards: [legacyA11yDemoRedirect, ...(a11yDocsRoute.guards ?? [])] };
}

// Home and 404 are in the main bundle; every other view is lazy.
export const appRoutes: Nutin.Routes = {
  '/': () => new HomeView(),
  // Before the Markdown routes: "a11y-elements" source's '/a11y-elements/:slug?' would also match the bare /a11y-elements.
  '/a11y-elements': a11yElementsView,
  '/a11y-elements/demo/:page?': { view: a11yElementsView, guards: [a11yDemoExists] },
  ...docsRoutes,
  '/articles-index': () => import('./views/articles-index/articles-index.view.js').then((m) => new m.ArticlesIndexView()),
  '/404': () => new NotFoundView(),
}

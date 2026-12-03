// `--type extension --surface <surface>`: what the app is in the browser. The first surface is the default.
export const EXTENSION_SURFACES = ['side-panel', 'popup'];

/* DEPRECATED: Will be removed in the next major version. */
// The legacy template layout's exclusions (templates/ with no types/ folder, before 3.2.0): base
// templates an extension project didn't get. nutin-update still builds an older version's tree with them.
// The current layout puts these files in templates/types/webapp/, and the type map (project-types.mjs)
// lists what else a type leaves out.
export const NOT_IN_EXTENSIONS = [
  'src/app/routes.ts.hbs',
  'src/app/guards.ts.hbs',
  'src/app/views/',          // home and not-found
  'src/assets/images/',      // the logos those views show
  'tools/dev/',              // serve, dev-serve and the watcher
  'config/',                 // seo.json, the router's page titles: no router, and SEO is off
  'tools/builder/core/seo/', // SEO pages, robots.txt, sitemap.xml and their prerendering (ssr/)
  'tools/builder/core/i18n/', // locale bundling
  'tools/builder/core/prod-bundle/compress-files.js.hbs', // .gz/.br copies
  'tools/builder/core/prod-bundle/hash-data-files.js.hbs', // hashed locales/markdown URLs, for nginx's cache
  'tools/builder/core/app/validate-routes.js.hbs', // no routes (route-keys.js stays: validate-html uses it)
];


export default {
  // Nutin options
  tailwind: false,         // Enable Tailwind CSS v4
  i18n: ['en'],            // Supported languages, default first (`['en', 'fr']`). `[]` means disabled.
  generateSEOFiles: true,  // Generate per-route HTML, robots.txt and sitemap.xml; configure SEO data in config/seo.json
  trustedTypes: ['nutin-configurator', 'nutin-configurator-loader'], // Parse HTML through a Trusted Types policy named "nutin", for a CSP with `require-trusted-types-for 'script'`. The array names the page's other policies, for the Docker CSP: the configurator widget's and its script loader's (load-configurator.helper.ts)

  // Nutin features
  a11y: {                  // a11y-elements, on this app's own sanitizer and Trusted Types policy
    trustLevel: 'normal',  // how markup given to a11y-elements is sanitized: 'strict', 'normal' or 'trusted'
  },
  markdownSources: {       // Markdown folders compiled to /generated/<name>.<lang>.json at build time
    sourceFolders: [
      {
        folder: '../../resources/docs',
        routePrefix: 'docs',
        landing: { title: 'Documentation' },
        hubFiles: ['CLI.md', 'API.md', 'OPTIONS_AND_FEATURES.md', 'TESTING.md', 'TOOLS.md'],
        sectionInPath: true,
        prefixReplacements: [['HOWDOI_', ''], ['WHATARE_', 'what-are-'], ['WHATIS_', 'what-is-'], ['WHAT_', 'what-']],
      },
      { folder: '../../resources/changelog', routePrefix: 'changelog', hubFiles: ['CHANGELOG.md'] },
      { folder: '../../resources/tutorial', routePrefix: 'tutorial', hubFiles: ['TUTORIAL.md'] },
      { folder: '../../resources/articles', routePrefix: 'articles', hubFiles: ['ARTICLES.md'], sidebars: { pages: false } },
      { folder: '../../resources/guides', routePrefix: 'guides', hubFiles: ['GUIDES.md'], landing: { title: 'Guides' }, sidebars: { pages: false } },
      // The a11y-elements reference: the hub links to the installed package's README (the npm
      // tarball, at the version package-lock pins), so the page can't drift. README → /a11y-elements/docs.
      {
        folder: '../../resources/a11y-elements',
        routePrefix: 'a11y-elements',
        hubFiles: ['A11Y_ELEMENTS.md'],
        prefixReplacements: [['README', 'docs']],
        ogImage: '/assets/images/og-covers/og-cover-guides-a11y.jpg',
        sidebars: { pages: false },
      },
    ],
  },
  dockerPorts: [9090, 9091],     // Ports the Docker container exposes/listens on — edit as needed
  
  // Components / Views scaffolding
  generator: {
    generateStylesheet: true, // Generate a .scss file alongside each component or view
    generateLocales: true,    // Generate locale files alongside components and views (requires i18n)
    generateTest: true,       // Generate test files alongside components, views and services (requires testinNutin.includeApp)
  },

  // Build pipeline
  builder: {
    sass: {
      paths: [
        'base',
      ], // Directories in styles/ to include in the Sass load path
    },

    esbuild: {
      bundle: true,
      minify: true,
      sourcemap: false,
      target: ['es2020'],
      drop: ['console', 'debugger'],
    },
  },

  // Testing toolkit
  // `npm run testin-nutin`
  testinNutin: {
    includeFramework: true,  // Test Nutin source: src/core
    includeTools: false,     // Test tools/ (builder, testin-nutin, etc.)
    includeApp: true,        // Include application tests: src/app
    isolate: {
      loadTimeout: 30,       // Seconds each isolated file may take to load before it's reported as failed
      files: [],             // Test files (path substrings) that each run in their own worker and jsdom window
    },

    coverage: {
      enabled: true,        // Include coverage in the normal test command
      threshold: 85,         // Fail if any global coverage metric falls below this threshold
      reportUncovered: true, // Generate a report of uncovered lines, functions and branches
    },

    jsdomOptions: {
      runScripts: false,
      resources: false,
      freezeGlobals: false,
      pretendToBeVisual: true,
    },
  },
}

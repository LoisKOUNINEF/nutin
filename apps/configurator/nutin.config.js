export default {
  // Nutin options
  tailwind: false,         // Enable Tailwind CSS v4
  trustedTypes: true,      // Parse HTML through a Trusted Types policy named "nutin-configurator": a host page whose CSP has `require-trusted-types-for 'script'` lists it in `trusted-types`

  // Nutin features
  dockerPorts: [9093],     // Ports the Docker container exposes/listens on — edit as needed

  // Widget: how host pages use it
  widget: {
    globalName: false,     // A global for host pages that mount from script: window.<name>.mount(tag, element, config). false: none
    reset: true,           // Stop the host page's inherited styles on each element; false lets the host's fonts and styles apply
    encapsulation: 'light', // 'shadow' renders each element in a shadow root: the host page's styles can't reach in
    budget: { min: 58000, gzip: 18200, brotli: 16400, include: ['css'] }, // validate:widget fails above it, in bytes: any of { min, gzip, brotli }, for the JS only; include: ['css', 'assets'] counts more. false: no limit. Configurator: ~15% over the 12-02 build (50,252 / 15,817 / 14,248 B)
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
    includeTools: true,      // Test tools/ (builder, testin-nutin, etc.)
    includeApp: true,        // Include application tests: src/app
    isolate: {
      loadTimeout: 30,       // Seconds each isolated file may take to load before it's reported as failed
      files: [],             // Test files (path substrings) that each run in their own worker and jsdom window
    },

    coverage: {
      enabled: false,        // Include coverage in the normal test command
      threshold: 90,         // Fail if any global coverage metric falls below this threshold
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

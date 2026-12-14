// Sets the theme class on <body> before the first paint, so a stored choice that differs from the
// OS preference doesn't flash the other theme until bundle.js (deferred) runs. ThemeToggler takes
// over from there: keep the storage key and class names in sync with theme-toggler.service.ts.
// A file, not an inline script: the Docker CSP's script-src has no 'unsafe-inline'.
(function () {
  var theme;
  try { theme = localStorage.getItem('preferred-theme'); } catch (e) { /* blocked storage */ }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.body.classList.add(theme + '-theme');
})();

// The project configurator: a Nutin widget (apps/configurator), served from its own origin.
// Production and staging share one image, so both load the production widget. A dev build loads
// the configurator's dev server (npm run dev -w nutin-configurator, port 9093).
export const CONFIGURATOR_URL = globalThis.__NUTIN_PROD__
  ? 'https://widgets.nutin.dev/configurator/widget.js'
  : 'http://127.0.0.1:9093/widget.js';

let loading: Promise<void> | undefined;

// Adds widget.js once, as a classic script: never import() it, which would bundle it into the site
// and lose document.currentScript (the widget resolves its files against it). Resolves when the
// script ran; a failed load removes the script, so the next call tries again.
// (The site's CSP lists the widget's path, https://widgets.nutin.dev/configurator/, in script-src and connect-src. Trusted Types are off:
// with them on, src would need a TrustedScriptURL.)
export function loadConfigurator(): Promise<void> {
  if (customElements.get('nutin-configurator')) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CONFIGURATOR_URL;
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => {
      script.remove();
      loading = undefined;
      reject(new Error(`Couldn't load ${CONFIGURATOR_URL}`));
    });
    document.head.appendChild(script);
  });
  return loading;
}

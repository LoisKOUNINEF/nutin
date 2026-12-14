import { parseHTML } from 'linkedom';
import path from 'path';
import { PATHS } from '../../app/paths.js';
import { installGlobals } from './ssr-polyfills.js';
import { print, UserError } from '../../../../utils/index.js';

let renderIndex = 0;

/**
 * Reads the real app's route paths (the keys of `appRoutes`) without rendering anything —
 * used to warn about app routes that have no matching config/seo.json entry.
 */
export async function getAppRoutePaths(bundleUrl, lang, pageUrl) {
  // Same reasoning as renderRoute() below:
  // A location-less window crashes as soon as the bundle's module-load instantiate I18n.getInstance().
  const { window } = parseHTML('<!doctype html><html><body></body></html>', { location: new URL(pageUrl) });
  installGlobals(window, { lang, localesDir: path.join(PATHS.tempSource, 'locales') });
  const bundle = await import(`${bundleUrl}?ssr=routes-check`);
  return Object.keys(bundle.appRoutes);
}

/**
 * Renders one (route, lang) pair by running the route's guards, then instantiating the real
 * View via appRoutes and calling .render(). Returns `{ html }`, or `{ blocked, redirectTo }`
 * when a guard refuses the route. Fresh linkedom window + cache-busted
 * dynamic import per call, so no singleton state (I18nService, etc.) leaks between renders.
 */
export async function renderRoute({ bundleUrl, appRoutesKey, mockParams, mockFetch, lang, pageUrl, i18nEnabled }) {
  // Passing a real URL instance as `location` gives `.pathname`/`.href`
  // which is what I18n's getLocaleFromUrl() actually reads.
  // <main id="app"> mirrors index.html's real mount target.
  // View defaults to mounting there (view.ts), so the rendered tree is attached to `document` as in the browser.
  const { window } = parseHTML('<!doctype html><html><body><main id="app"></main></body></html>', { location: new URL(pageUrl) });
  const { trackedFetches } = installGlobals(window, {
    lang,
    mockFetch: mockFetch ?? {},
    localesDir: path.join(PATHS.tempSource, 'locales'),
    staticDir: PATHS.tempSource,
  });

  let Service;
  let constructorName = appRoutesKey;

  try {
    const bundle = await import(`${bundleUrl}?ssr=${renderIndex++}`);
    ({ Service } = bundle);
    const { appRoutes, I18nService, RouteGuardsManager, SecurityHelper, registerPipes, NavbarComponent, FooterComponent } = bundle;

    const routeConfig = appRoutes[appRoutesKey];
    if (!routeConfig) {
      throw new UserError(
        `No appRoutes entry found for "${appRoutesKey}" — check that config/seo.json's route "path" ` +
        `matches a real key in src/app/routes.ts.`
      );
    }

    registerPipes();

    if (i18nEnabled) await I18nService.setCurrentLanguage(lang);

    // The route's guards run as they would for an anonymous first visit (empty storage, no session):
    // a blocked or redirected route must not ship as public static HTML.
    // Running them in this bundle instance also keeps what loader guards fetched available
    // to the view rendered below. Guards get the route's params (seo.json's mockParams) and an
    // empty query, as processRouteGuards(routeConfig, params, query) does in the router.
    const guardResult = await RouteGuardsManager.processRouteGuards(routeConfig, mockParams ?? {}, {});
    if (!guardResult.allowed) {
      return { blocked: true, redirectTo: guardResult.redirectTo };
    }

    // A lazy route's factory returns a Promise (its import() is inlined in this bundle).
    const view = await guardResult.viewConstructor();
    constructorName = view.constructor.name;

    if (mockParams) view.setRouteParams(mockParams);

    const element = view.render();

    await Promise.all(trackedFetches);
    await Promise.resolve();

    // Website: the navbar/footer globals are prerendered around #app. They're static/i18n-only,
    // so rendering them per (route, lang) is safe. Their ids match registerGlobals' mount(),
    // which removes this static markup before mounting the live copy on boot.
    const navbarElement = new NavbarComponent('body').render();
    navbarElement.id = 'navbar';
    const footerElement = new FooterComponent('body').render();
    footerElement.id = 'footer';

    // Nothing binds a prerendered page (the app re-renders it on load): Nutin's binding
    // attributes (data-event, data-i18n, ...) are dropped, on the DOM so text is untouched.
    [element, navbarElement, footerElement].forEach((el) => {
      SecurityHelper.stripBindingsFrom(el);
      escapeForReparse(el);
    });

    return { html: element.outerHTML, navbar: navbarElement.outerHTML, footer: footerElement.outerHTML };
  } catch (err) {
    // A configuration problem (UserError) stays one: no stack. Anything the view threw keeps it.
    const Wrapped = err instanceof UserError ? UserError : Error;
    throw new Wrapped(
      `[ssr] Failed to render route "${appRoutesKey}" (lang "${lang}", view "${constructorName}"): ${err.message}${hintForError(err)}`,
      { cause: err }
    );
  } finally {
    if (Service) {
      try {
        await Service.destroyAll();
      } catch (cleanupErr) {
        print.grayError(`[ssr] destroyAll cleanup failed: ${cleanupErr.message}`);
      }
    }
  }
}

/**
 * Makes linkedom's serialization safe to parse again in a browser, in place. linkedom writes
 * attribute values without escaping `<`/`>`, and the text of an HTML <title>/<textarea> as it is.
 * Data in them that holds a closing tag (`<noscript><p title="</noscript><img onerror=…>">`, a
 * data-bind textarea value `</textarea><img onerror=…>`) would end that element in the
 * prerendered page and turn the rest into markup, at every trust level.
 * linkedom writes what this sets as it is, and the browser decodes it back to the same value.
 * `&` is left alone: linkedom keeps a parsed <textarea>'s entities undecoded, so escaping it would
 * show `&lt;` as text. Walks childNodes, which also reaches linkedom's <template> children.
 */
export function escapeForReparse(el) {
  for (const { name, value } of Array.from(el.attributes)) {
    if (/[<>]/.test(value)) el.setAttribute(name, value.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  }
  // An SVG <title> is an SVGElement, whose text linkedom already escapes: told apart the way
  // linkedom's serializer does.
  if ((el.localName === 'title' || el.localName === 'textarea') && !('ownerSVGElement' in el)) {
    if (el.textContent.includes('<')) el.textContent = el.textContent.replace(/</g, '&lt;');
    return;
  }
  for (const child of el.childNodes) {
    if (child.nodeType === 1) escapeForReparse(child);
  }
}

function hintForError(err) {
  if (err instanceof ReferenceError && /is not defined$/.test(err.message)) {
    return (
      `\n  Hint: this usually means the component tree touches an unguarded browser global ` +
      `(e.g. "window", "navigator", "matchMedia") that isn't polyfilled for SSR — see ` +
      `tools/builder/core/seo/ssr/ssr-polyfills.js.`
    );
  }
  return '';
}

import * as host from '#root/dist/src/core/a11y-host.js';
import { html, raw, SafeHtml } from '#root/dist/src/core/base-classes/base-component/helpers/html.helper.js';
import { runHostContract } from 'a11y-elements/core/host-contract';
// Through testin-nutin's hook (tools/testin-nutin/a11y-host-hook.js), as the build's alias does.
import { h, raw as a11yRaw } from 'a11y-elements/core';

// What a11y-elements relies on from its host module.
runHostContract(host, { describe, it, expect }, { trustedRawSanitized: true });

// The markup rawNodes() gives for `value`, inserted under a <div>.
function markupOf(value, level) {
  const previous = globalThis.__NUTIN_A11Y_TRUST_LEVEL__;
  globalThis.__NUTIN_A11Y_TRUST_LEVEL__ = level;
  try {
    const div = document.createElement('div');
    div.append(...host.rawNodes(value, div));
    return div.innerHTML;
  } finally {
    globalThis.__NUTIN_A11Y_TRUST_LEVEL__ = previous;
  }
}

describe('a11y host', () => {
  it('renders html`` as markup, its values as text', () => {
    expect(markupOf(html`<b>${'x<y'}</b>`)).toBe('<b>x&lt;y</b>');
  });

  it('keeps the author\'s ids in html``, and drops the bindings and clobbering ids of raw() inside it', () => {
    const value = html`<h2 id="title">${raw('<i id="body" data-event="click:remove">i</i>')}</h2>`;
    expect(markupOf(value)).toBe('<h2 id="title"><i>i</i></h2>');
  });

  it('sanitizes at a11y.trustLevel (nutin.config.js), "normal" by default', () => {
    const value = raw('<iframe src="/frame"></iframe><a href="data:text/html,x">a</a>');
    expect(markupOf(value, 'strict')).toBe('<a>a</a>');
    expect(markupOf(value)).toBe(markupOf(value, 'normal'));
    expect(markupOf(value).includes('<iframe')).toBe(true);
  });

  it('sanitizes an older copy\'s raw(), which gives its markup through String()', () => {
    const older = { [Symbol.for('a11y-elements/raw')]: true, toString: () => '<b onclick="alert(1)">b</b>' };
    expect(host.isRaw(older)).toBe(true);
    expect(markupOf(older)).toBe('<b>b</b>');
  });

  it('is what a11y-elements runs on: its raw() is core\'s, and its h() takes html``', () => {
    expect(a11yRaw('<b>x</b>') instanceof SafeHtml).toBe(true);

    const el = h('p', {}, html`<b>${'x<y'}</b>`, raw('<img src="x" onerror="alert(1)">'));
    expect(el.innerHTML).toBe('<b>x&lt;y</b><img src="x">');
  });
});

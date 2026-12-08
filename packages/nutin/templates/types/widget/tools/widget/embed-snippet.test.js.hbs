import { isVersionedUrl, sriHash, embedSnippet, parseSnippetArgs, siblingUrl, PLACEHOLDER_URL } from './embed-snippet.js';

describe('embed-snippet', () => {
  it('isVersionedUrl (the --sri hint): a version or a content hash in the URL', () => {
    expect(isVersionedUrl('https://cdn.example.com/my-widget/v1/widget.js')).toBe(true);
    expect(isVersionedUrl('https://cdn.example.com/my-widget/1.2.3/widget.js')).toBe(true);
    expect(isVersionedUrl('https://cdn.jsdelivr.net/npm/my-widget@1.2.3/widget.js')).toBe(true);
    expect(isVersionedUrl('https://example.com/widget.0123abcd.js')).toBe(true);
    expect(isVersionedUrl('https://widgets.example.com/widget.js')).toBe(false);
  });

  it('embedSnippet: an integrity hash only when asked for (--sri)', () => {
    const content = Buffer.from('console.log(1)');
    const pinned = embedSnippet('https://cdn.example.com/v2/widget.js', ['my-widget'], content, { sri: true });
    expect(pinned).toBe(`<script src="https://cdn.example.com/v2/widget.js" integrity="${sriHash(content)}" crossorigin="anonymous" defer></script>\n<my-widget></my-widget>`);
    // A versioned-looking URL alone doesn't add one: /sites/42/ may be a tenant, not a version.
    expect(embedSnippet('https://cdn.example.com/sites/42/widget.js', ['my-widget'], content))
      .toBe('<script src="https://cdn.example.com/sites/42/widget.js" defer></script>\n<my-widget></my-widget>');
    expect(embedSnippet('https://example.com/widget.js?a=1&b=2', ['my-widget'], content))
      .toBe('<script src="https://example.com/widget.js?a=1&amp;b=2" defer></script>\n<my-widget></my-widget>');
    expect(sriHash(content).startsWith('sha384-')).toBe(true);
  });

  it('parseSnippetArgs: --url <url>, --url=<url> and --sri', () => {
    expect(parseSnippetArgs([])).toEqual({ url: PLACEHOLDER_URL, sri: false, placeholder: true });
    expect(parseSnippetArgs(['--url', 'https://cdn.example.com/v1/widget.js', '--sri']))
      .toEqual({ url: 'https://cdn.example.com/v1/widget.js', sri: true, placeholder: false });
    expect(parseSnippetArgs(['--url=https://cdn.example.com/widget.js']).url).toBe('https://cdn.example.com/widget.js');
    // new URL() encodes what would break the attribute.
    expect(parseSnippetArgs(['--url', 'https://cdn.example.com/a"b<c/widget.js']).url).toBe('https://cdn.example.com/a%22b%3Cc/widget.js');
  });

  it('parseSnippetArgs: refuses a missing, relative or non-http URL, and --sri without --url', () => {
    expect(() => parseSnippetArgs(['--url'])).toThrow('absolute URL');
    expect(() => parseSnippetArgs(['--url', '--sri'])).toThrow('absolute URL');
    expect(() => parseSnippetArgs(['--url', '/v1/widget.js'])).toThrow('absolute URL');
    expect(() => parseSnippetArgs(['--url', 'javascript:alert(1)'])).toThrow('http(s)');
    expect(() => parseSnippetArgs(['--sri'])).toThrow('--sri needs --url');
  });

  it('siblingUrl: a file next to the URL\'s, such as widget.shadow.js', () => {
    expect(siblingUrl('https://cdn.example.com/my-widget/v1.2.0/widget.js', 'widget.shadow.js')).toBe('https://cdn.example.com/my-widget/v1.2.0/widget.shadow.js');
    expect(siblingUrl('https://cdn.example.com/w/widget.js?v=3#x', 'widget.shadow.js')).toBe('https://cdn.example.com/w/widget.shadow.js');
    expect(siblingUrl(PLACEHOLDER_URL, 'widget.shadow.js')).toBe('https://your-cdn.example.com/widget.shadow.js');
  });
});

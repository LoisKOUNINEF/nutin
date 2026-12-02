// widget.js's sizes: the build's report (tools/widget/write-sizes.js), and what this page transferred.

export interface Sizes {
  min: number;
  gzip: number;
  brotli: number;
}

export interface SizesReport {
  widgetJs: Sizes;
  split: boolean;
  js: Sizes;
  css: Sizes;
  assets: Sizes & { files: number };
}

// What Resource Timing says about widget.js on this page:
// - missing: no entry (the browser dropped it, or the page loaded the script some other way);
// - hidden: a cross-origin entry without Timing-Allow-Origin, whose sizes all read 0;
// - cache: served from the browser's cache (nothing transferred);
// - network: transferred (transferSize includes the response headers).
export type Transfer =
  | { kind: 'missing' | 'hidden' }
  | { kind: 'cache' | 'network'; transferred: number; encoded: number; decoded: number };

export function transferOf(entry: PerformanceResourceTiming | undefined): Transfer {
  if (!entry) return { kind: 'missing' };
  const { transferSize: transferred, encodedBodySize: encoded, decodedBodySize: decoded } = entry;
  if (encoded === 0) return { kind: 'hidden' };
  return { kind: transferred === 0 ? 'cache' : 'network', transferred, encoded, decoded };
}

export function bytes(count: number): string {
  return `${count.toLocaleString('en-US')} B`;
}

export function transferText(transfer: Transfer): string {
  switch (transfer.kind) {
    case 'missing': return 'Not recorded by this page.';
    case 'hidden': return 'Not available: the server doesn\'t send Timing-Allow-Origin.';
    case 'cache': return `From the browser's cache: nothing transferred (${bytes(transfer.encoded)} compressed, ${bytes(transfer.decoded)} decoded).`;
    case 'network': return `${bytes(transfer.transferred)} transferred, headers included (${bytes(transfer.encoded)} compressed, ${bytes(transfer.decoded)} decoded).`;
  }
}

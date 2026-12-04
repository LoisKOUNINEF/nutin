// widget.js's sizes, from the build's report (tools/widget/write-sizes.js).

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
}

export function formatBytes(count: number): string {
  return `${count.toLocaleString('en-US')} B`;
}

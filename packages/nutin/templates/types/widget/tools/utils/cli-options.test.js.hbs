import { takeOption } from './cli-options.js';

describe('cli-options', () => {
  it('takeOption: --name value and --name=value, removed from the args', () => {
    const args = ['component', '--class-prefix', 'shop', 'cart'];
    expect(takeOption(args, '--class-prefix')).toBe('shop');
    expect(args).toEqual(['component', 'cart']);
    const inline = ['--url=https://cdn.example.com/widget.js', '--sri'];
    expect(takeOption(inline, '--url')).toBe('https://cdn.example.com/widget.js');
    expect(inline).toEqual(['--sri']);
  });

  it('takeOption: undefined without the option, \'\' when it has no value', () => {
    expect(takeOption(['--sri'], '--url')).toBe(undefined);
    expect(takeOption(['--url'], '--url')).toBe('');
    expect(takeOption(['--url='], '--url')).toBe('');
    // Another option that merely starts with the name isn't it.
    expect(takeOption(['--urls', 'x'], '--url')).toBe(undefined);
  });
});

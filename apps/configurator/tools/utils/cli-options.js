// Command-line options of the widget's own scripts (generate's --class-prefix, validate:widget's --url).

// Removes `--name value` or `--name=value` from args, and returns the value: undefined without the
// option, '' when it has none.
export function takeOption(args, name) {
  const at = args.findIndex((arg) => arg === name || arg.startsWith(`${name}=`));
  if (at === -1) return undefined;
  const [flag] = args.splice(at, 1);
  if (flag !== name) return flag.slice(name.length + 1);
  return args.splice(at, 1)[0] ?? '';
}

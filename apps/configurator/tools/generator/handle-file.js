import fs from 'fs';
import { print } from '../utils/index.js';

export function generateFile({
  name,
  targetPath,
  templateFn,
  suffix,
  extension = 'ts',
  dryRun = false,
}) {
  const template = templateFn(name, targetPath, suffix);
  const filePath = `${targetPath}/${name.kebab}.${suffix}.${extension}`;

  if (fs.existsSync(filePath)) {
    print.boldError(`\nThe file already exists: ${filePath}.`);
    process.exit(1);
  }

  // --dry-run: the same checks, nothing written.
  if (!dryRun) {
    fs.mkdirSync(targetPath, { recursive: true });
    fs.writeFileSync(filePath, template);
  }
  return filePath;
}

import { readFile } from 'fs/promises';
import path from 'path';
import { print, errorExit } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';
import { addTags } from './add-tags.js';

async function validateHtml() {
  const filePath = path.join(PATHS.tempSource, 'index.html');

  let htmlContent;
  try {
    htmlContent = await readFile(filePath, 'utf-8');
  } catch {
    errorExit(`Failed to read ${filePath}.`, 'validate-html');
  }

  htmlContent = await addTags(htmlContent, filePath).catch(err => errorExit(err.message, 'validate-html'));

  if (!/<script[^>]*src=["']\/widget\.js["']/.test(htmlContent)) {
    errorExit('No widget.js script found in index.html.', 'validate-html');
  }
}

validateHtml().catch((err) => {
  errorExit(err, 'validate-html');
});

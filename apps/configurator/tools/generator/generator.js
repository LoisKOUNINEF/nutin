#!/usr/bin/env node

import path from "path";
import { allFormats, getLastWord, print, errorExit, isDryRun } from "../utils/index.js";
import fs from "fs";
import { generateFile } from "./handle-file.js";
import { serviceTemplate, componentTemplate, htmlTemplate, scssTemplate, testTemplate } from "./templates/index.js";
import nutinConfig from "../../nutin.config.js";
import { takeOption } from "../utils/cli-options.js";

// Creator Mapping
const creators = {
  service: async (name, targetPath) => {
    const suffix = 'service';
    print.section(`Generating service: ${name.pascal}`);
    try {
      file({ name, targetPath, templateFn: serviceTemplate, suffix: suffix });
      await generateTest({ name, targetPath, suffix: suffix });
    } catch (err) {
      handleError("Failed to generate service", err);
    }
  },
  component: async (name, targetPath) => {
    const suffix = 'component';
    print.section(`Generating component: ${name.pascal}`);

    try {
      file({ name, targetPath, templateFn: componentTemplate, suffix: suffix });
      file({ name, targetPath, templateFn: (name) => htmlTemplate(name, classPrefix), suffix: suffix, extension: 'html' });
      generateStylesheet({ name, targetPath, templateFn: (name) => scssTemplate(name, classPrefix), suffix: suffix });
      await generateTest({ name, targetPath, suffix });
    } catch (err) {
      handleError("Failed to generate component", err);
    }
  },
};

// Constants and Setup
// --dry-run: the same checks, then the list of files it would create.
// isDryRun() also covers "npm run generate <type> <path> --dry-run" without "--".
const dryRun = isDryRun();
// A leading "--" is pnpm passing on npm's form (pnpm run generate -- component x).
const args = process.argv.slice(2);
const positionals = (args[0] === '--' ? args.slice(1) : args).filter((arg) => arg !== '--dry-run');
// --class-prefix <name>: the prefix of a component's root class (default: the widget's starter tag).
const classPrefix = takeOption(positionals, '--class-prefix') ?? 'nutin-configurator';
if (!/^[a-zA-Z][\w-]*$/.test(classPrefix)) {
  showUsageAndExit(`--class-prefix needs a class name: a letter, then letters, digits, "_" or "-" (got "${classPrefix}").`);
}
const [rawType, rawFullPath] = positionals;
// Every file written, or that would be with --dry-run.
const filePaths = [];

if (!rawType || !rawFullPath) {
  showUsageAndExit("Missing arguments.");
  process.exit(1);
}

const type = allFormats(rawType);
const fullPath = allFormats(rawFullPath);
const name = allFormats(getLastWord(fullPath.kebab));
const targetPath = path.join('src', 'app', fullPath.kebab);

// Main Execution
const create = creators[type.kebab];

if (create) {
  // Folder names carry no type suffix, so two generated elements with the same path would
  // share one folder: refuse before writing anything.
  if (fs.existsSync(targetPath) && fs.readdirSync(targetPath).length > 0) {
    print.boldError(`\nA folder with this name already exists: ${targetPath}`);
    print.warn("Pick another path, e.g. user/user-service and user/user-card.");
    process.exit(1);
  }
  if (dryRun && fs.existsSync(targetPath)) print.gray(`The folder already exists, empty: the files would go into it (${targetPath}).`);
  await create(name, targetPath);
  if (dryRun) {
    print.section(`\nWould create (${filePaths.length}):`);
    filePaths.forEach((filePath) => print.section(`  - ${filePath}`));
    print.boldSuccess('\nDry run: nothing was written.\n');
  } else {
    print.boldSuccess(`\n${type.capitalized} ${name.pascal} generated in ${targetPath}.\n`)
  }
} else {
  showUsageAndExit(`Unsupported type: "${type.kebab}".`);
  process.exit(1);
}

// Helper Functions
function file(options) {
  filePaths.push(generateFile({ ...options, dryRun }));
}

async function generateTest({ targetPath, name, suffix }) {
  if (nutinConfig.testinNutin.includeApp) file({ targetPath, name, templateFn: testTemplate, extension: 'test.js', suffix: suffix });
}

// With Tailwind (nutin.config.js "tailwind"), styles are utilities in the template: no stylesheet.
function generateStylesheet(options) {
  if (!nutinConfig.tailwind) file({ ...options, extension: 'scss' });
}


function showUsageAndExit(message) {
  print.boldError(`\n${message}`);
  print.warn("Usage: npm run generate <type> <path> [--class-prefix <name>] [--dry-run]");
  print.warn(`Supported types: ${Object.keys(creators).join(", ")}`);
  process.exit(1);
}

function handleError(context, error) {
  errorExit(error instanceof Error ? Object.assign(error, { message: `${context}: ${error.message}` }) : `${context}: ${error}`, 'generator');
}

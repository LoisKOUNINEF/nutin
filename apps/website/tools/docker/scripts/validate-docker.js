import fs from 'fs';
import path from 'path';
import { errorExit, isDryRun } from '../../utils/index.js';
import nutinConfig from '../../../nutin.config.js';
import { validateDockerPorts } from './docker-ports.js';
import { renderTemplate, renderFromTemplate } from './render-docker-template.js';
import { markdownSourcesCopy } from './markdown-sources-copy.js';
import { rootRedirect } from './root-redirect.js';
import { trustedTypesPolicies } from '../../builder/core/prod-bundle/bundle-options.js';

const DOCKER_DIR = path.join(process.cwd(), 'tools', 'docker');
const PLACEHOLDER = '__PORTS_PLACEHOLDER__';
const ROOT_REDIRECT_PLACEHOLDER = '__ROOT_REDIRECT_PLACEHOLDER__';
const MARKDOWN_SOURCES_PLACEHOLDER = '__MARKDOWN_SOURCES_PLACEHOLDER__';
const TRUSTED_TYPES_PLACEHOLDER = '__TRUSTED_TYPES_PLACEHOLDER__';

// docker:build --dry-run (NUTIN_DRY_RUN): everything is checked, but Dockerfile and nginx.conf aren't rewritten.
const DRY_RUN = isDryRun();

function render(templateName, outputName, replacements) {
  return DRY_RUN
    ? renderTemplate(DOCKER_DIR, templateName, replacements)
    : renderFromTemplate(DOCKER_DIR, templateName, outputName, replacements);
}

async function validateDocker() {
  let ports;
  try {
    ports = validateDockerPorts(nutinConfig.dockerPorts);
  } catch (err) {
    errorExit(err.message, 'validate-docker');
  }

  // Website: the monorepo Dockerfile.template copies resources/ itself and has no
  // markdown placeholder, so the (outside-the-project) markdown folders are only
  // resolved into COPY lines when a template actually asks for them.
  const dockerTemplate = fs.readFileSync(path.join(DOCKER_DIR, 'Dockerfile.template'), 'utf-8');
  let markdownCopy = '';
  if (dockerTemplate.includes(MARKDOWN_SOURCES_PLACEHOLDER)) {
    try {
      markdownCopy = markdownSourcesCopy(nutinConfig.markdownSources?.sourceFolders);
    } catch (err) {
      errorExit(err.message, 'validate-docker');
    }
  }

  await render('Dockerfile.template', 'Dockerfile', [
    [PLACEHOLDER, ports.join(' ')],
    ['__PRIMARY_PORT_PLACEHOLDER__', String(ports[0])],
    [MARKDOWN_SOURCES_PLACEHOLDER, markdownCopy],
  ]).catch((err) => errorExit(err.message, 'validate-docker'));

  let redirects;
  try {
    redirects = rootRedirect();
  } catch (err) {
    errorExit(err.message, 'validate-docker');
  }

  await render('nginx.conf.template', 'nginx.conf', [
    [PLACEHOLDER, ports.map((port) => `listen ${port};`).join('\n    ')],
    [ROOT_REDIRECT_PLACEHOLDER, redirects],
    [TRUSTED_TYPES_PLACEHOLDER, trustedTypesDirectives()],
  ]).catch((err) => errorExit(err.message, 'validate-docker'));
}

// nutin.config.js "trustedTypes": the CSP enforces the policy core parses HTML through, plus the
// page's other policies the array names.
function trustedTypesDirectives() {
  let names;
  try {
    names = trustedTypesPolicies(nutinConfig.trustedTypes);
  } catch (err) {
    errorExit(err, 'validate-docker');
  }
  return names.length ? ` require-trusted-types-for 'script'; trusted-types ${names.join(' ')};` : '';
}

validateDocker().catch((err) => {
  errorExit(err, 'validate-docker');
});

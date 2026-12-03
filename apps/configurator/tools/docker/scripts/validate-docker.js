import path from 'path';
import { errorExit, isDryRun } from '../../utils/index.js';
import nutinConfig from '../../../nutin.config.js';
import { validateDockerPorts } from './docker-ports.js';
import { renderTemplate, renderFromTemplate } from './render-docker-template.js';
import { trustedTypesPolicies } from '../../builder/core/prod-bundle/bundle-options.js';

const DOCKER_DIR = path.join(process.cwd(), 'tools', 'docker');
const PLACEHOLDER = '__PORTS_PLACEHOLDER__';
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

  await render('Dockerfile.template', 'Dockerfile', [
    [PLACEHOLDER, ports.join(' ')],
    ['__PRIMARY_PORT_PLACEHOLDER__', String(ports[0])],
  ]).catch((err) => errorExit(err.message, 'validate-docker'));

  await render('nginx.conf.template', 'nginx.conf', [
    [PLACEHOLDER, ports.map((port) => `listen ${port};`).join('\n    ')],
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

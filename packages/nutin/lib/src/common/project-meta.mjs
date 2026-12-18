import path from 'path';
import { FEATURES } from './feature-registry.mjs';
import { META_FILE_NAME } from './package-data.mjs';
import { realWriter } from './project-writer.mjs';
import { buildTypeContext, typeMetaOf } from './project-types.mjs';

function metaPath(projectPath) {
  return path.join(projectPath, META_FILE_NAME);
}

function extractFeatures(context) {
  const features = {};
  for (const feature of FEATURES) {
    features[feature.key] = Boolean(context[feature.key]);
  }
  return features;
}

// The .nutin-meta.json content for a generation context (or a rebuilt meta's answers).
export function buildProjectMeta(context) {
  // `extension` (the surface, or false) stays next to `type`: older nutin versions read it.
  const { extension } = buildTypeContext(context);
  const { type, ...typeKeys } = typeMetaOf(context);
  return {
    version: context.version,
    packageManager: context.packageManager,
    lang: context.lang ?? 'ts',
    type,
    extension,
    // What the type records (a widget's starter tag): see typeMetaOf().
    ...typeKeys,
    features: extractFeatures(context),
  };
}

// writer: see project-writer.mjs (a dry run records the write instead).
export async function saveProjectMeta(projectPath, meta, writer = realWriter) {
  await writer.writeJSON(metaPath(projectPath), meta);
  return meta;
}

export async function writeProjectMeta(projectPath, context, writer = realWriter) {
  return saveProjectMeta(projectPath, buildProjectMeta(context), writer);
}

export async function readProjectMeta(projectPath, writer = realWriter) {
  const file = metaPath(projectPath);
  if (!(await writer.pathExists(file))) {
    return null;
  }
  return writer.readJSON(file);
}

export async function updateProjectMeta(projectPath, patch, writer = realWriter) {
  const existing = (await readProjectMeta(projectPath, writer)) ?? {};

  const merged = {
    ...existing,
    ...patch,
    features: {
      ...(existing.features ?? {}),
      ...(patch.features ?? {}),
    },
  };

  await writer.writeJSON(metaPath(projectPath), merged);
  return merged;
}

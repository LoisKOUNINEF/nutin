#!/bin/bash
# Lists the npm workspaces whose tests a pull request can affect, as a JSON array.
# Runs on the pull request's merge commit: its first parent is the target branch.

set -euo pipefail

changed_files="$(git diff --name-only --no-renames HEAD^1 HEAD)"
workspaces=()

# add_if_changed <workspace> <path regex>
add_if_changed() {
  if grep -qE "^($SHARED_PATHS|$2)" <<< "$changed_files"; then
    workspaces+=("\"$1\"")
  fi
}

# Dependencies and the workflow itself: every suite runs
SHARED_PATHS='package\.json$|package-lock\.json$|\.github/workflows/tests\.yml$|\.github/workflows/scripts/jobs/get-changed-workspaces\.sh$'

add_if_changed "@nutin/cli" 'packages/nutin/'
# its markdown pages are generated from resources/
add_if_changed "website" 'apps/website/|resources/'
add_if_changed "tutorial" 'apps/tutorial/'
# cli-options.test.js compares its options with the CLI's
add_if_changed "nutin-configurator" 'apps/configurator/|packages/nutin/'

json="[$(IFS=,; echo "${workspaces[*]-}")]"
echo "Workspaces to test: $json"
echo "workspaces=$json" >> "$GITHUB_OUTPUT"

#!/usr/bin/env bash
# Replaces "uses: owner/repo@v4" with the exact commit, so a moved tag can't change a release build.
set -euo pipefail
cd "$(dirname "$0")/.."

grep -rhoE 'uses: [A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+@[A-Za-z0-9_.-]+' .github/workflows | sed 's/uses: //' | sort -u |
while IFS= read -r action; do
  repo=$(cut -d@ -f1 <<<"$action" | cut -d/ -f1,2)
  ref=${action##*@}
  if [[ "$ref" =~ ^[0-9a-f]{40}$ ]]; then continue; fi
  # An annotated tag lists its commit on the ^{} line, which comes last
  sha=$(git ls-remote "https://github.com/$repo" "refs/tags/$ref" "refs/tags/$ref^{}" "refs/heads/$ref" | tail -n 1 | cut -f1)
  if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then echo "No commit found for $action" >&2; exit 1; fi
  sed -i -E "s|uses: ${action//./\\.}([[:space:]].*)?\$|uses: ${action%@*}@${sha} # ${ref}|" .github/workflows/*.yml
  echo "$action -> $sha"
done

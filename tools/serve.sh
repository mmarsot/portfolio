#!/usr/bin/env bash
# Serves the site locally under /portfolio/, the same base path as GitHub Pages,
# so a link that only works at the domain root shows up as broken here too.
#   tools/serve.sh [port]   then open http://localhost:8000/portfolio/
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
port="${1:-8000}"

# A temporary folder whose only entry, portfolio/, points at site/.
serve_root="$(mktemp -d)"
trap 'rm -rf "$serve_root"' EXIT
ln -s "$repo_root/site" "$serve_root/portfolio"

echo "Serving http://localhost:$port/portfolio/ (Ctrl+C to stop)"
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$serve_root"

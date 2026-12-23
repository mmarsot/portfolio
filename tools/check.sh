#!/usr/bin/env bash
# The one check to run before every pull request; CI runs it too.
#   tools/check.sh         lint, then tests
#   tools/check.sh lint    formatting and HTML validation
#   tools/check.sh test    the site tests in tests/
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mode="${1:-all}"

run_lint() {
  echo "== prettier (formatting)"
  npx --no-install prettier --check --log-level warn .
  echo "== html-validate (HTML and accessibility rules)"
  npx --no-install html-validate "site/**/*.html"
}

run_tests() {
  echo "== site tests"
  node --test "tests/**/*.test.mjs"
}

cd "$repo_root"
case "$mode" in
  lint) run_lint ;;
  test) run_tests ;;
  # Two plain commands, not "run_lint && run_tests": bash ignores set -e inside
  # an && list, so a lint failure there would not fail the check.
  all)
    run_lint
    run_tests
    ;;
  *)
    echo "usage: tools/check.sh [lint|test]" >&2
    exit 2
    ;;
esac
echo "== check passed ($mode)"

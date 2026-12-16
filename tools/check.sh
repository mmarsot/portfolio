#!/usr/bin/env bash
# The one check to run before every pull request; CI runs it too.
#   tools/check.sh         lint, then tests
#   tools/check.sh lint    formatting, HTML validation and file lengths
#   tools/check.sh test    the site tests in tests/
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mode="${1:-all}"

# Prints a warning above the soft limit and fails above the hard limit, so
# files stay short enough for a beginner to read in one sitting.
check_file_lengths() {
  local failed=0 file lines soft hard
  while IFS= read -r file; do
    case "$file" in
      # Generated files: the lockfile, the two built bundles with their licence
      # texts, and the workflow player's recorded runs.
      package-lock.json | site/assets/js/detector/* | site/assets/js/private-ai/* | site/assets/data/company-flow/*) continue ;;
      # Binary files: images, fonts and PDFs have no lines to count.
      *.jpg | *.png | *.pdf | *.woff2) continue ;;
      docs/*.md | *.md) soft=150 hard=300 ;;
      *) soft=200 hard=300 ;;
    esac
    lines=$(wc -l < "$repo_root/$file")
    if (( lines > hard )); then
      echo "FAIL $file: $lines lines (limit $hard), split it" >&2
      failed=1
    elif (( lines > soft )); then
      echo "warn $file: $lines lines (soft limit $soft)" >&2
    fi
  done < <(git -C "$repo_root" ls-files --cached --others --exclude-standard)
  return "$failed"
}

run_lint() {
  echo "== prettier (formatting)"
  npx --no-install prettier --check --log-level warn .
  echo "== html-validate (HTML and accessibility rules)"
  npx --no-install html-validate "site/**/*.html"
  echo "== file lengths"
  check_file_lengths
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

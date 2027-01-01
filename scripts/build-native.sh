#!/bin/sh
# Compile src/main.ts into dist/sesessionist, an executable that needs no Node or Bun.
#
#   scripts/build-native.sh             build it
#   scripts/build-native.sh ARCHIVE     build it, and pack it for a release with the licences of what it contains
#
# `tui build` needs its optional packages (`pnpm install --frozen-lockfile`, without --no-optional), macOS 15 or
# later, and clang from the Xcode Command Line Tools. A checkout is otherwise installed without those packages, so copy it
# to a new `mktemp -d /tmp/…` directory, and install and build there.
#
# `pnpm exec tui check src/main.ts` only lists what doesn't compile, and warns of what can differ from Node.
set -eu
cd "$(dirname "$0")/.."

rm -f dist/icudt*.dat
node_modules/.bin/tui build src/main.ts -o dist/sesessionist
for data in dist/icudt*.dat; do
	[ -e "$data" ] || continue
	rm -f dist/sesessionist "$data"
	echo "Something in src/ uses Intl or toLocaleString. The native build then needs $data beside it, which isn't released." >&2
	exit 1
done
[ $# -gt 0 ] || exit 0

pack=$(mktemp -d)
trap 'rm -rf "$pack"' EXIT
cp dist/sesessionist LICENSE THIRD_PARTY_NOTICES.md "$pack"
mkdir "$pack/licenses"
# scriptc's runtime and the libraries in it.
cp node_modules/.pnpm/@scriptc+cli-darwin-arm64@*/node_modules/@scriptc/runtime-darwin-arm64/artifacts/licenses/*.txt "$pack/licenses"
COPYFILE_DISABLE=1 tar -czf "$1" -C "$pack" sesessionist LICENSE THIRD_PARTY_NOTICES.md licenses

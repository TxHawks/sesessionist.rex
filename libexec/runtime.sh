# Runtime finder, sourced (not executed) by bin/sesessionist and
# bin/sesessionist-startup. POSIX sh.
#
#   sst_run ROOT [ARGS...]   exec ROOT/dist/sesessionist ARGS..., the native build, if it can be used, else
#                            RUNTIME ROOT/dist/sesessionist.mjs ARGS...
#   sst_fail MESSAGE         print MESSAGE, wait for Enter on a terminal, exit 1
#
# The native build isn't committed: libexec/fetch-native downloads it. It needs no
# runtime. SESESSIONIST_RUNTIME asks for the bundle, so then it isn't used. Nor is
# it if the bundle is newer: an update brings a new bundle, and the build it finds
# there is of the version before.
#
# RUNTIME is $SESESSIONIST_RUNTIME when set (an absolute path or a command
# name; it must work, there is no fallback), else the first usable of: node on
# PATH, /opt/homebrew/bin/node, /usr/local/bin/node, bun on PATH,
# /opt/homebrew/bin/bun. Usable means it implements Node 24 or later
# (process.versions.node; Bun reports its Node compatibility level).
# The bundle is prebuilt and committed (`pnpm run build`), so it needs no
# node_modules and no install step.

SST_TITLE='SE/SESSION/IST'
SST_MIN_NODE_MAJOR=24
SST_NL='
'

sst_fail() {
	printf '%s: %s\n' "$SST_TITLE" "$1" >&2
	# The floating pane closes as soon as this exits; keep the message readable.
	if [ -t 0 ] && [ -t 2 ]; then
		printf 'Press Enter to close. ' >&2
		read -r _ || :
	fi
	exit 1
}

# sst_check RUNTIME: succeed when RUNTIME is an executable file implementing
# Node >= SST_MIN_NODE_MAJOR. On failure, sst_found says what was wrong.
sst_check() {
	if [ ! -f "$1" ] || [ ! -x "$1" ]; then
		sst_found='is not an executable file'
		return 1
	fi
	sst_major=$("$1" -e 'process.stdout.write(String(process.versions.node).split(".")[0])' </dev/null 2>/dev/null) || sst_major=''
	case $sst_major in
		'' | *[!0-9]*)
			sst_found="doesn't run as Node"
			return 1
			;;
	esac
	if [ "$sst_major" -lt "$SST_MIN_NODE_MAJOR" ]; then
		sst_found="implements Node $sst_major"
		return 1
	fi
	return 0
}

# sst_find_runtime: set sst_runtime, or sst_fail.
sst_find_runtime() {
	if [ -n "${SESESSIONIST_RUNTIME-}" ]; then
		sst_runtime=$SESESSIONIST_RUNTIME
		case $sst_runtime in
			*/*) ;;
			*) sst_runtime=$(command -v "$sst_runtime" 2>/dev/null) || sst_runtime=$SESESSIONIST_RUNTIME ;;
		esac
		sst_check "$sst_runtime" && return 0
		sst_fail "SESESSIONIST_RUNTIME=$SESESSIONIST_RUNTIME $sst_found; it needs Node $SST_MIN_NODE_MAJOR or later, or Bun."
	fi
	sst_seen=''
	sst_tried=''
	for sst_candidate in "$(command -v node 2>/dev/null)" /opt/homebrew/bin/node /usr/local/bin/node \
		"$(command -v bun 2>/dev/null)" /opt/homebrew/bin/bun; do
		case $sst_candidate in
			/*) ;;
			*) continue ;;
		esac
		case "$SST_NL$sst_seen$SST_NL" in
			*"$SST_NL$sst_candidate$SST_NL"*) continue ;;
		esac
		sst_seen=$sst_seen$SST_NL$sst_candidate
		if sst_check "$sst_candidate"; then
			sst_runtime=$sst_candidate
			return 0
		fi
		[ -e "$sst_candidate" ] && sst_tried="${sst_tried:+$sst_tried; }$sst_candidate ($sst_found)"
	done
	sst_fail "No usable JavaScript runtime: this needs Node $SST_MIN_NODE_MAJOR or later, or Bun.${sst_tried:+ Found: $sst_tried.} Install one, or set SESESSIONIST_RUNTIME to its path."
}

sst_run() {
	sst_native=$1/dist/sesessionist
	sst_bundle=$1/dist/sesessionist.mjs
	shift
	if [ -z "${SESESSIONIST_RUNTIME-}" ] && [ -f "$sst_native" ] && [ -x "$sst_native" ] &&
		! [ "$sst_bundle" -nt "$sst_native" ]; then
		exec "$sst_native" "$@"
	fi
	[ -f "$sst_bundle" ] || sst_fail "The bundle is missing: $sst_bundle"
	sst_find_runtime
	exec "$sst_runtime" "$sst_bundle" "$@"
}

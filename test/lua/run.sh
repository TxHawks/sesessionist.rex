#!/bin/sh
# Run every test/lua/*_test.lua with LuaJIT (Lua 5.1, like Rex), one process
# per file, from the repository root. package.path is exactly
#   ./lua/?.lua;./lua/?/init.lua;./test/lua/?.lua
# so `require("sesessionist")` and test helpers such as `require("rex_stub")`
# resolve inside the repository. A test file fails by raising an error (or
# exiting non-zero). Exits 1 when any file fails; passes when there are none.
# LUAJIT overrides the interpreter.
set -u
cd "$(dirname "$0")/../.." || exit 1

set -- test/lua/*_test.lua
if [ ! -e "$1" ]; then
	echo "test:lua: no test/lua/*_test.lua files"
	exit 0
fi

luajit=${LUAJIT:-$(command -v luajit 2>/dev/null)}
[ -n "$luajit" ] || [ ! -x /opt/homebrew/bin/luajit ] || luajit=/opt/homebrew/bin/luajit
if [ -z "$luajit" ]; then
	echo "test:lua: luajit not found; install it or set LUAJIT" >&2
	exit 1
fi

# Keep the user's Lua environment out of the tests.
unset LUA_INIT LUA_INIT_5_1 LUA_PATH LUA_PATH_5_1
setup="package.path = './lua/?.lua;./lua/?/init.lua;./test/lua/?.lua'"

passed=0
failed=0
for file; do
	if "$luajit" -e "$setup" "$file"; then
		echo "ok   $file"
		passed=$((passed + 1))
	else
		echo "FAIL $file (exit $?)"
		failed=$((failed + 1))
	fi
done
echo "test:lua: $passed passed, $failed failed"
[ "$failed" -eq 0 ]

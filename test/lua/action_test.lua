-- The Lua actions (lua/sesessionist/init.lua): the launcher, with its ownership
-- records (libexec/ownership), and the last session, with the record of uses that
-- the launcher keeps too (test/unit/uses.test.ts), and with the order of earlier
-- versions until the launcher has made that record. Against
-- test/lua/rex_stub.lua: fixture evidence, not native Rex. The ownership helper
-- runs for real, in a scratch TMPDIR, and the order and the record are real files
-- in a scratch XDG_STATE_HOME.
local rex_stub = require("rex_stub")

local TITLE = "SE/SESSION/IST"
local EMPTY = '{"presets":{},"projects":{},"version":1}'
local SESSION, OTHER = "session:0000aaaa", "session:0000dddd"
local WORK = "block:work"
local SERVER = "unix:///tmp/x/rex.sock" -- the stub's own listener
local APP = { client_id = "client:app", connection_state = "connected", principal = { kind = "peer" } }

local function output_of(command)
	local pipe = assert(io.popen(command))
	local text = pipe:read("*a")
	pipe:close()
	return (text:gsub("\n$", ""))
end

local ROOT = output_of("pwd")
local REAL_ROOT = output_of("pwd -P") -- bin/sesessionist resolves symlinks
local SCRATCH = output_of('mktemp -d "${TMPDIR:-/tmp}/sst-lua.XXXXXX"')
assert(SCRATCH:match("/sst%-lua%.%w+$"), "no scratch directory")
local UID = output_of("/usr/bin/id -u")
local HOME = assert(os.getenv("HOME"))

-- What the plugin finds in Rex's environment instead of the real one.
local environment = {}
local getenv = os.getenv
function os.getenv(name)
	if name == "XDG_STATE_HOME" then return environment.XDG_STATE_HOME end
	return environment[name] or getenv(name)
end

-- Harness ---------------------------------------------------------------------

local tests = {}
local function test(name, fn) tests[#tests + 1] = { name = name, fn = fn } end

local function equal(actual, expected, what)
	local a, e = rex_stub.encode(actual), rex_stub.encode(expected)
	if a ~= e then error((what or "value") .. "\n  expected " .. e .. "\n  got      " .. a, 2) end
end

local function contains(text, part)
	if not tostring(text):find(part, 1, true) then
		error(("expected %q in %q"):format(part, tostring(text)), 2)
	end
end

local function lines_of(path)
	local lines = {}
	for line in io.lines(path) do lines[#lines + 1] = line end
	return lines
end

local function write_lines(path, lines)
	local file = assert(io.open(path, "w"))
	file:write(table.concat(lines, "\n"), "\n")
	file:close()
end

local function shell(command)
	local pipe = assert(io.popen("(" .. command .. ") 2>&1; printf '\\n%s' $?"))
	local text = pipe:read("*a")
	pipe:close()
	assert(text:match("\n0$"), "failed: " .. command .. "\n" .. text)
end

local scratch_count = 0
local function scratch()
	scratch_count = scratch_count + 1
	local dir = SCRATCH .. "/" .. scratch_count
	shell("mkdir " .. rex_stub.quote(dir))
	return dir
end

local function store(tmpdir) return tmpdir .. "/rex-sesessionist-panes-" .. UID end

-- The record names under tmpdir, sorted, joined by spaces.
local function records(tmpdir)
	return (output_of("ls " .. rex_stub.quote(store(tmpdir)) .. " 2>/dev/null"):gsub("\n", " "))
end

local function blocks(stub, session)
	local ids = {}
	for i, block in ipairs(stub.sessions[session]) do ids[i] = block.block_id end
	return table.concat(ids, " ")
end

local function methods(stub)
	local names = {}
	for i, call in ipairs(stub.calls) do names[i] = call.method end
	return table.concat(names, " ")
end

-- Load the plugin as a configuration (re)load does: a fresh module, then setup.
local function load_plugin(stub, opts, ctx)
	for name in pairs(package.loaded) do
		if name:match("^sesessionist") then package.loaded[name] = nil end
	end
	return stub:load(function() require("sesessionist").setup(opts, ctx) end)
end

local function new_stub()
	local stub = rex_stub.new({ tmpdir = scratch() })
	stub.sessions = {
		-- The second block only looks like a launcher.
		[SESSION] = { { block_id = WORK }, { block_id = "block:lookalike", label = TITLE } },
		[OTHER] = { { block_id = WORK } },
	}
	stub.clients = { APP }
	rex = stub.rex
	return stub
end

local function plugin(opts)
	local stub = new_stub()
	local ok, reason = load_plugin(stub, opts, { dir = ROOT })
	assert(ok, reason)
	return stub
end

local function invoke(stub, session)
	return stub:run({ session_id = session or SESSION, block_id = WORK, client_id = "client:app", origin = "key" }, {})
end

local function open(stub, session)
	local before = #stub.layers
	local ok, result = invoke(stub, session)
	assert(ok, result)
	assert(#stub.layers == before + 1, "no launcher opened")
	return stub.layers[#stub.layers].layout.block.options.command
end

-- The value after a flag in an argv.
local function flag(command, name)
	for i, word in ipairs(command) do
		if word == name then return command[i + 1] end
	end
end

local function project(name, root)
	return {
		version = 1,
		presets = { dev = { tabs = { { layout = {} } } } },
		projects = { atlas = { preset = "dev", name = name, root = root or "/" } },
	}
end

-- Setup -----------------------------------------------------------------------

test("setup without options registers the actions and does nothing else", function()
	local stub = new_stub()
	local ok, reason = load_plugin(stub, nil, { dir = ROOT })
	assert(ok, reason)
	equal(#stub.actions, 2, "actions")
	local action, last = stub.actions[1], stub.actions[2]
	equal({ action.name, action.title, action.description },
		{ "sesessionist", TITLE, "Switch to a running local session or launch a project." })
	equal(action.args, { startup = "boolean?", startup_notify_socket = "string?" }, "args")
	equal({ last.name, last.title }, { "sesessionist_last", TITLE .. ": Go to Last Session" })
	equal(stub.binds, {}, "bindings")
	equal(stub.calls, {}, "server calls")
	equal(stub.execs, {}, "commands")
	equal(records(stub.tmpdir), "", "records")
end)

test("a key is bound only when asked for", function()
	equal(plugin({ key = "cmd+shift+k" }).binds, { { key = "cmd+shift+k", action = "sesessionist" } })
	equal(plugin({ key = false, last_key = false }).binds, {})
	equal(plugin({ last_key = "cmd+l" }).binds, { { key = "cmd+l", action = "sesessionist_last" } })
end)

test("a wrong option fails setup, names the option and registers nothing", function()
	local nan = 0 / 0
	local cases = {
		{ "key", { key = true } },
		{ "key", { key = "" } },
		{ "option last_key", { last_key = true } },
		{ "bounds", { bounds = "center" } },
		{ "bounds", { bounds = { 0, 0, 1 } } },
		{ "bounds", { bounds = { 0, 0, 1, 1, 1 } } },
		{ "bounds", { bounds = { 0, 0, 1, "1" } } },
		{ "bounds", { bounds = { 0, 0, 0, 1 } } },
		{ "bounds", { bounds = { -0.1, 0, 0.5, 0.5 } } },
		{ "bounds", { bounds = { 0.6, 0, 0.5, 0.5 } } },
		{ "bounds", { bounds = { 0, 0.6, 0.5, 0.5 } } },
		{ "bounds", { bounds = { 0, 0, nan, 1 } } },
		{ "runtime", { runtime = "node" } },
		{ "runtime", { runtime = false } },
		{ "unknown option keys", { keys = "cmd+k" } },
		{ "unknown option 1", { "cmd+k" } },
		{ "setup options must be a table", "cmd+k" },
	}
	for _, case in ipairs(cases) do
		local stub = new_stub()
		local ok, reason = load_plugin(stub, case[2], { dir = ROOT })
		assert(not ok, "accepted: " .. rex_stub.encode(case[2]))
		contains(reason, "sesessionist: ")
		contains(reason, case[1])
		equal({ #stub.actions, #stub.binds }, { 0, 0 }, "registrations for " .. case[1])
	end
end)

test("without Amber's ctx the plugin directory comes from the module's own path", function()
	local original = package.path
	package.path = ROOT .. "/lua/?.lua;" .. ROOT .. "/lua/?/init.lua"
	local stub = new_stub()
	local ok, reason = load_plugin(stub, {})
	package.path = original
	assert(ok, reason)
	equal(open(stub)[2], ROOT .. "/bin/sesessionist")

	-- A relative path means nothing to the Rex server.
	stub = new_stub()
	ok, reason = load_plugin(stub, {})
	assert(not ok)
	contains(reason, "can't find the plugin's directory")
	ok, reason = load_plugin(stub, {}, { dir = "plugins/sesessionist.rex" })
	assert(not ok)
	contains(reason, "can't find the plugin's directory")
end)

-- Opening ---------------------------------------------------------------------

test("the first invocation opens the pane and records it privately", function()
	local stub = plugin()
	local ok, result = invoke(stub)
	assert(ok, result)
	equal(result == nil, true, "no result outside startup")
	equal(stub.layers, { {
		session_id = SESSION,
		bounds = { 0.1, 0.1, 0.8, 0.8 },
		focus = true,
		layout = { block = {
			flavor = "com.superlogical.terminal.shell",
			label = TITLE,
			options = {
				shell = "none",
				command = {
					"/bin/sh", ROOT .. "/bin/sesessionist",
					"--server", SERVER, "--client", "client:app", "--host-session", SESSION, "--return-block", WORK,
					"--definitions", EMPTY,
				},
				exit = { on_completion = true },
			},
		} },
	} }, "new_layer")
	equal(records(stub.tmpdir), "11111111-aaaa.session:0000aaaa.block:launcher-1", "record")
	shell('[ "$(/usr/bin/find ' .. rex_stub.quote(store(stub.tmpdir)) .. ' -perm 0700 | wc -l)" -eq 2 ]')
end)

test("bounds and runtime are used, and later changes to the options are not", function()
	local opts = { bounds = { 0.7, 0, 0.3, 1 }, runtime = "/opt/node 24/bin/node" }
	local stub = plugin(opts)
	opts.bounds[1] = 0
	opts.runtime = "/other"
	local command = open(stub)
	equal(stub.layers[1].bounds, { 0.7, 0, 0.3, 1 })
	equal({ command[1], command[2], command[3], command[4] },
		{ "/usr/bin/env", "SESESSIONIST_RUNTIME=/opt/node 24/bin/node", "/bin/sh", ROOT .. "/bin/sesessionist" })
end)

test("the app gets the address of the server's unix listener, the primary one first", function()
	local function listener(transport, endpoint, primary)
		return { transport = transport, endpoint = endpoint, primary = primary }
	end
	local tcp = listener("tcp", "127.0.0.1:7297")
	local extra = listener("unix", "unix:///tmp/extra.sock")
	local cases = {
		{ "after another transport", { tcp, listener("unix", SERVER, true) }, SERVER },
		{ "after an extra unix one", { extra, listener("unix", SERVER, true) }, SERVER },
		{ "a primary of another transport", { listener("tcp", "127.0.0.1:0", true), extra }, extra.endpoint },
		{ "none marked primary", { extra, listener("unix", SERVER) }, extra.endpoint },
		{ "percent-encoded", { listener("unix", "unix:///a%20b/rex.sock", true) }, "unix:///a%20b/rex.sock" },
		{ "plain spaces", { listener("unix", "unix:///a b/rex.sock", true) }, "unix:///a b/rex.sock" },
	}
	for _, case in ipairs(cases) do
		local stub = plugin()
		stub.listeners = case[2]
		equal(flag(open(stub), "--server"), case[3], case[1])
	end
end)

test("without a usable unix listener the launcher still opens, and gets no address", function()
	local cases = {
		{ "absent" },
		{ "empty", {} },
		{ "not a list", SERVER },
		{ "not listeners", { SERVER, false } },
		{ "no unix listener", { { transport = "tcp", endpoint = "127.0.0.1:0", primary = true } } },
		{ "another transport's unix: address", { { transport = "named_pipe", endpoint = SERVER, primary = true } } },
		{ "no endpoint", { { transport = "unix", primary = true } } },
		{ "not a unix: address", { { transport = "unix", endpoint = "/tmp/x/rex.sock", primary = true } } },
	}
	for _, case in ipairs(cases) do
		local stub = plugin()
		stub.listeners = case[2]
		local command = open(stub)
		equal({ command[1], command[2], command[3] }, { "/bin/sh", ROOT .. "/bin/sesessionist", "--client" }, case[1])
	end
end)

test("without a focused block there is no return block", function()
	local stub = plugin()
	assert(stub:run({ session_id = SESSION, client_id = "client:app" }))
	equal(flag(stub.layers[1].layout.block.options.command, "--return-block") == nil, true)
end)

test("the pane command reaches the runtime with its arguments intact", function()
	-- A stand-in runtime: passes the wrapper's version probe, else shows its argv.
	local dir = scratch()
	local runtime = dir .. "/fake node"
	local file = assert(io.open(runtime, "w"))
	file:write('#!/bin/sh\n[ "$1" = -e ] && { printf 24; exit; }\nprintf "%s\\n" "$@"\n')
	file:close()
	shell("chmod 700 " .. rex_stub.quote(runtime))
	local stub = plugin({ runtime = runtime, definitions = project('$(id) `id` "quoted" é') })
	local command = open(stub)
	local result = rex_stub.execute(command, dir)
	equal(result.stderr, "", "stderr")
	local words = {}
	for word in result.stdout:gmatch("([^\n]*)\n") do words[#words + 1] = word end
	equal(table.remove(words, 1), REAL_ROOT .. "/dist/sesessionist.mjs")
	local expected = {}
	for i = 5, #command do expected[#expected + 1] = command[i] end
	equal(words, expected, "app arguments")
	contains(flag(words, "--definitions"), '$(id) `id` \\"quoted\\" é')
end)

test("no session, client or server instance is a clear error and opens nothing", function()
	local cases = {
		{ "Open the launcher from a working session", { block_id = WORK, client_id = "client:app" } },
		{ "Open the launcher from the Rex app", { session_id = SESSION, block_id = WORK } },
	}
	for _, case in ipairs(cases) do
		local stub = plugin()
		local ok, reason = stub:run(case[2], {})
		assert(not ok)
		equal(reason, case[1])
		equal(#stub.layers, 0, "panes")
	end
	local stub = plugin()
	stub.instance = nil
	local ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Cannot verify launcher ownership without the server instance ID")
	equal(#stub.layers, 0, "panes")
end)

test("failures while opening are explained", function()
	local stub = plugin()
	stub.faults["session.new_layer"] = "layer creation denied"
	local ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Couldn't open the launcher pane: layer creation denied")
	equal(records(stub.tmpdir), "", "record of a pane that never opened")

	stub = plugin()
	stub.unidentified_layer = true
	ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Rex did not identify the new launcher pane; dismiss it manually")

	stub = plugin()
	stub.faults["server.status"] = "server is stopping"
	ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Couldn't verify launcher ownership: server is stopping")
end)

test("a missing launcher script is explained before a pane opens", function()
	-- A checkout with the helper but without bin/sesessionist.
	local dir = scratch()
	shell("mkdir " .. rex_stub.quote(dir .. "/libexec") .. " && cp libexec/ownership " .. rex_stub.quote(dir .. "/libexec"))
	local stub = new_stub()
	assert(load_plugin(stub, {}, { dir = dir .. "/" }))
	local ok, reason = invoke(stub)
	assert(not ok)
	contains(reason, "Couldn't read the launcher script: ")
	contains(reason, dir .. "/bin/sesessionist")
	equal(#stub.layers, 0, "panes")
end)

-- Toggling --------------------------------------------------------------------

test("the second invocation closes only this session's launcher", function()
	local stub = plugin()
	open(stub)
	open(stub, OTHER)
	stub.calls = {}
	local ok, result = invoke(stub)
	assert(ok, result)
	equal(#stub.layers, 2, "panes opened")
	equal(stub.calls[#stub.calls], { method = "block.close", args = { session_id = SESSION, block_id = "block:launcher-1" } })
	equal(blocks(stub, SESSION), "block:work block:lookalike")
	equal(blocks(stub, OTHER), "block:work block:launcher-2")
	equal(records(stub.tmpdir), "11111111-aaaa.session:0000dddd.block:launcher-2")
	-- And the third opens a fresh one.
	open(stub)
	equal(blocks(stub, SESSION), "block:work block:lookalike block:launcher-3")
end)

test("a launcher that ended by itself is forgotten and a new one opens", function()
	local stub = plugin()
	open(stub)
	table.remove(stub.sessions[SESSION]) -- Esc, a selection, or a native close
	open(stub)
	equal(blocks(stub, SESSION), "block:work block:lookalike block:launcher-2")
	equal(records(stub.tmpdir), "11111111-aaaa.session:0000aaaa.block:launcher-2")
	contains(methods(stub), "session.list_blocks")
	assert(not methods(stub):find("block.close", 1, true), "closed a pane that isn't there")
end)

test("a reload keeps the open launcher's ownership and gives the next one new definitions", function()
	local stub = plugin({ definitions = project("Atlas A") })
	local first = open(stub)
	assert(load_plugin(stub, { definitions = project("Atlas B") }, { dir = ROOT }))
	assert(invoke(stub))
	equal(#stub.layers, 1, "the toggle after a reload opened a pane")
	equal(blocks(stub, SESSION), "block:work block:lookalike")
	contains(flag(first, "--definitions"), "Atlas A")
	contains(flag(open(stub), "--definitions"), "Atlas B")
end)

test("after a server restart a restored launcher pane is not adopted", function()
	local stub = plugin()
	open(stub)
	stub.instance = "22222222-bbbb"
	open(stub)
	assert(invoke(stub))
	equal(blocks(stub, SESSION), "block:work block:lookalike block:launcher-1")
end)

test("when the lookup or the close fails, the pane and its record stay", function()
	local cases = {
		["session.list_blocks"] = "Couldn't check the existing launcher pane: denied",
		["block.close"] = "Couldn't close the launcher pane: denied",
	}
	for method, message in pairs(cases) do
		local stub = plugin()
		open(stub)
		stub.faults[method] = "denied"
		local ok, reason = invoke(stub)
		assert(not ok)
		equal(reason, message)
		equal(blocks(stub, SESSION), "block:work block:lookalike block:launcher-1")
		equal(records(stub.tmpdir), "11111111-aaaa.session:0000aaaa.block:launcher-1")
		-- Once Rex answers again, the same launcher still toggles.
		stub.faults = {}
		assert(invoke(stub))
		equal(blocks(stub, SESSION), "block:work block:lookalike")
	end
end)

test("untrusted ownership records change no pane", function()
	local damages = {
		{ "Not a private launcher pane directory: ", function(dir) return "chmod 755 " .. dir end },
		{ "Not a private launcher pane directory: ", function(dir) return ("mv %s %s.real && ln -s %s.real %s"):format(dir, dir, dir, dir) end },
		{ "Invalid launcher pane record: ", function(dir) return ("cd %s && for r in *; do rmdir $r && touch $r; done"):format(dir) end },
		{ "Invalid launcher pane record: ", function(dir) return ("cd %s && for r in *; do rmdir $r && ln -s /tmp $r; done"):format(dir) end },
		{ "Invalid launcher pane ID", function(dir) return ("cd %s && for r in *; do mv $r $r.x; done"):format(dir) end },
		{ "Ambiguous launcher pane records: ", function(dir) return ("cd %s && for r in *; do mkdir $r-2; done"):format(dir) end },
	}
	for _, damage in ipairs(damages) do
		local stub = plugin()
		open(stub)
		shell(damage[2](rex_stub.quote(store(stub.tmpdir))))
		stub.calls = {}
		local ok, reason = invoke(stub)
		assert(not ok, "accepted: " .. damage[1])
		contains(reason, "Couldn't verify launcher ownership; no pane was changed: " .. damage[1])
		equal(reason:match("%s$") == nil, true, "trailing white space in the message")
		equal(methods(stub), "server.status", "requests after " .. damage[1])
		equal(#stub.layers, 1, "panes")
	end
end)

test("an ownership helper that can't run is reported for each step", function()
	local stub = plugin()
	stub.faults.exec = "fork: resource unavailable"
	local ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Couldn't verify launcher ownership; no pane was changed: fork: resource unavailable")

	-- The pane opens, then its record can't be written.
	stub = plugin()
	local new_layer = stub.rex.session.new_layer
	stub.rex.session.new_layer = function(args)
		stub.faults.exec = "fork: resource unavailable"
		return new_layer(args)
	end
	ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Pane opened but couldn't record its ownership; dismiss it manually: fork: resource unavailable")

	-- The pane closes, then its record can't be removed.
	stub = plugin()
	open(stub)
	local call = stub.rex.call
	stub.rex.call = function(method, args)
		if method == "block.close" then stub.faults.exec = "fork: resource unavailable" end
		return call(method, args)
	end
	ok, reason = invoke(stub)
	assert(not ok)
	equal(reason, "Couldn't clear the record of the closed or missing launcher pane: fork: resource unavailable")
	equal(blocks(stub, SESSION), "block:work block:lookalike")
end)

-- Startup ---------------------------------------------------------------------

local function startup(stub, socket)
	-- `rex do` runs the action, so the context's client is the CLI.
	return stub:run({ session_id = SESSION, block_id = "block:starter", client_id = "client:cli", origin = "api" },
		{ startup = true, startup_notify_socket = socket })
end

test("startup opens the launcher for the attached app and returns its block", function()
	local stub = plugin()
	local ok, result = startup(stub, "/tmp/sst.1/handoff")
	assert(ok, result)
	equal(result, { block_id = "block:launcher-1" })
	equal(stub.layers[1].layout.block.options.command, {
		"/bin/sh", ROOT .. "/bin/sesessionist",
		"--server", SERVER, "--client", "client:app", "--host-session", SESSION, "--return-block", "block:starter",
		"--definitions", EMPTY, "--startup", "--notify-socket", "/tmp/sst.1/handoff",
	})
	equal(stub.calls[2], { method = "client.list", args = { session_id = SESSION, kinds = { "app" } } })

	stub = plugin()
	assert(startup(stub))
	local command = stub.layers[1].layout.block.options.command
	equal(command[#command], "--startup")
end)

test("startup refuses when a launcher is open, and leaves it open", function()
	local stub = plugin()
	open(stub)
	local ok, reason = startup(stub)
	assert(not ok)
	equal(reason, "A launcher is already open in this session")
	equal(blocks(stub, SESSION), "block:work block:lookalike block:launcher-1")
	equal(records(stub.tmpdir), "11111111-aaaa.session:0000aaaa.block:launcher-1")
end)

test("startup needs exactly one connected peer app", function()
	local function app(changes)
		local client = rex_stub.copy(APP)
		for key, value in pairs(changes) do client[key] = value end
		return client
	end
	local cases = {
		none = {},
		two = { APP, app({ client_id = "client:second" }) },
		disconnected = { app({ connection_state = "disconnected" }) },
		["not a peer"] = { app({ principal = { kind = "token" } }) },
		["not a client ID"] = { app({ client_id = "app" }) },
	}
	for name, clients in pairs(cases) do
		local stub = plugin()
		stub.clients = clients
		local ok, reason = startup(stub)
		assert(not ok, "accepted: " .. name)
		equal(reason, "Cannot identify one Rex app attached to the startup session.", name)
		equal(#stub.layers, 0, "panes")
	end
	local stub = plugin()
	stub.faults["client.list"] = "denied"
	local ok, reason = startup(stub)
	assert(not ok)
	equal(reason, "Couldn't find the startup app: denied")
end)

-- Last session ----------------------------------------------------------------

-- Running: SESSION and OTHER. Returns the stub and how to go to the last
-- session from `session`, with what the app was then asked for. A second app is
-- another `client`.
local function with_recent(...)
	local stub = plugin()
	environment.XDG_STATE_HOME = scratch()
	local dir = environment.XDG_STATE_HOME .. "/rex/sesessionist"
	local path = dir .. "/recent-sessions"
	shell("mkdir -p " .. rex_stub.quote(dir))
	if select("#", ...) > 0 then write_lines(path, { ... }) end
	local function jump(session, client)
		stub.performed = {}
		local ctx = { session_id = session, block_id = WORK, client_id = client or "client:app" }
		local ok, reason = stub:run(ctx, {}, "sesessionist_last")
		return ok and stub.performed or reason
	end
	return stub, jump, function() return output_of("cat " .. rex_stub.quote(path) .. " 2>/dev/null"):gsub("\n", " ") .. "" end, dir
end

local function go_to(session) return { { name = "session.select", args = { session_id = session } } } end

local NOWHERE = "No other recently used session is running"

test("before there's a record, the key goes back and forth by recent-sessions, and changes no file", function()
	local _, jump, recent, dir = with_recent("session:ended", SESSION, OTHER, "session:older")
	for _ = 1, 2 do
		equal(jump(SESSION), go_to(OTHER))
		equal(jump(OTHER), go_to(SESSION))
	end
	equal(recent(), "session:ended " .. SESSION .. " " .. OTHER .. " session:older")
	equal(output_of("ls " .. rex_stub.quote(dir)), "recent-sessions", "files")
end)

test("before there's a record, the key goes back to a session that recent-sessions doesn't have, and changes no file", function()
	local stub, jump, recent, dir = with_recent(OTHER, "session:older")
	stub.sessions["session:new"], stub.sessions["session:older"] = {}, {}
	for _ = 1, 2 do
		equal(jump("session:new"), go_to(OTHER))
		equal(jump(OTHER), go_to("session:new"))
	end
	-- On to another one in the sidebar: the last arrival that the key knows of is the new session.
	equal(jump(SESSION), go_to("session:new"))
	equal(jump("session:new"), go_to(SESSION))
	equal(recent(), OTHER .. " session:older")
	equal(output_of("ls " .. rex_stub.quote(dir)), "recent-sessions", "files")

	-- A jump that Rex refused wasn't one.
	stub.faults = { ["client.queue"] = "no client" }
	equal(jump("session:older"), "no client")
	stub.faults = {}
	equal(jump(SESSION), go_to("session:new"))
end)

test("before there's a record, the key goes back in each app to where it was pressed there", function()
	local stub, jump = with_recent(OTHER)
	stub.sessions["session:new"] = {}
	equal(jump("session:new", "client:one"), go_to(OTHER))
	equal(jump(SESSION, "client:two"), go_to(OTHER))
	equal(jump(OTHER, "client:one"), go_to("session:new"))
	equal(jump(OTHER, "client:two"), go_to(SESSION))
end)

test("once the record has replaced recent-sessions, the key knows nothing from before, also if the record is deleted", function()
	local stub, jump, _, dir = with_recent(OTHER)
	stub.sessions["session:new"] = {}
	equal(jump("session:new"), go_to(OTHER))
	shell("rm " .. rex_stub.quote(dir .. "/recent-sessions"))
	equal(jump(OTHER), NOWHERE)
end)

test("a pipe in place of the record is left alone, and the key goes by recent-sessions without waiting for it", function()
	for _, mode in ipairs({ "600", "400" }) do
		local _, jump, _, dir = with_recent(OTHER)
		local pipe = rex_stub.quote(dir .. "/uses")
		shell(("mkfifo -m %s %s"):format(mode, pipe))
		-- Whoever does wait for it goes on after a second, but then it has gone.
		shell(("(while sleep 1 && mv %s %s.late; do chmod 600 %s.late; : >%s.late; done) >/dev/null 2>&1 &"):format(pipe, pipe, pipe, pipe))
		equal(jump(SESSION), go_to(OTHER), mode)
		shell("[ -p " .. pipe .. " ] && rm " .. pipe)
	end
end)

test("with nowhere to go, the last session says so", function()
	local _, jump = with_recent(SESSION, "session:ended")
	equal(jump(SESSION), NOWHERE)
	local _, jump_without, _, dir = with_recent()
	equal(jump_without(SESSION), NOWHERE, "without a file")
	equal(output_of("ls " .. rex_stub.quote(dir)), "", "files")
end)

test("the order is in the home directory unless XDG_STATE_HOME is absolute", function()
	local _, jump = with_recent(OTHER)
	local home = environment.XDG_STATE_HOME
	shell(("mkdir %s/.local && mkdir %s/.local/state && mv %s/rex %s/.local/state"):format(home, home, home, home))
	environment.HOME = home
	for _, state in ipairs({ false, "", "relative" }) do
		environment.XDG_STATE_HOME = state or nil
		equal(jump(SESSION), go_to(OTHER))
	end
	environment.HOME = nil
end)

-- The last session, with the record of uses --------------------------------------

-- As with_recent, but the state directory has the record of uses, with these
-- lines. The third result gives its lines now, where a time since this call is
-- "now", and the fifth those of recent-sessions.
local function with_uses(lines)
	local stub, jump, recent, dir = with_recent()
	local path = dir .. "/uses"
	write_lines(path, lines)
	local start = os.time()
	local function uses()
		local found = lines_of(path)
		for i, line in ipairs(found) do
			local time = tonumber(line:match("^(%d+)\t"))
			if time and time >= start and time <= os.time() then found[i] = line:gsub("^%d+", "now") end
		end
		return found
	end
	return stub, jump, uses, dir, recent
end

test("the action leaves the record as in the example, which the launcher's tests check, too", function()
	-- The example is from after the action went from OTHER to SESSION: its fourth
	-- line is that use. Its times are far ahead, so that they never get too old.
	local example = lines_of("test/fixtures/uses")
	equal(#example, 7, "lines")
	local _, jump, uses = with_uses({ example[2], example[1], example[3], example[5], example[6], example[7] })
	equal(jump(OTHER), go_to(SESSION))
	example[4] = example[4]:gsub("^%d+", "now")
	equal(uses(), example)
end)

test("with a record, the same key goes back, and each arrival is a use", function()
	local _, jump, uses, dir = with_uses({ SESSION, "session:ended", OTHER })
	equal(jump(SESSION), go_to(OTHER))
	equal(uses(), { OTHER, SESSION, "session:ended", "now\t" .. OTHER })
	equal(jump(OTHER), go_to(SESSION))
	equal(uses(), { SESSION, OTHER, "session:ended", "now\t" .. SESSION, "now\t" .. OTHER })
	equal(output_of("ls " .. rex_stub.quote(dir)), "uses", "files left behind")
end)

test("leaving a session that isn't the last arrival records its own arrival first", function()
	local stub, jump, uses = with_uses({ OTHER, SESSION })
	equal(jump(SESSION), go_to(OTHER))
	equal(uses(), { OTHER, SESSION, "now\t" .. OTHER, "now\t" .. SESSION }, "recorded earlier")
	stub.sessions["session:new"] = {}
	equal(jump("session:new"), go_to(OTHER))
	equal(uses(), { OTHER, "session:new", SESSION, "now\t" .. OTHER, "now\tsession:new",
		"now\t" .. OTHER, "now\t" .. SESSION }, "never recorded")
end)

test("recording drops the uses older than 90 days and the arrivals after the hundredth", function()
	local day = 24 * 60 * 60
	local recent = (os.time() - 89 * day) .. '\tsession:1\t{"preset_id":"dev"}'
	local old = (os.time() - 91 * day) .. '\tsession:1\t{"preset_id":"dev"}'
	local lines = {}
	for i = 1, 99 do lines[i] = "session:" .. i end
	lines[100] = OTHER
	for _, line in ipairs({ recent, old, "not a time\tsession:1", recent }) do lines[#lines + 1] = line end
	local _, jump, uses = with_uses(lines)
	equal(jump(SESSION), go_to(OTHER))
	local expected = { OTHER, SESSION }
	for i = 1, 98 do expected[i + 2] = "session:" .. i end
	for _, line in ipairs({ "now\t" .. OTHER, "now\t" .. SESSION, recent, recent }) do expected[#expected + 1] = line end
	equal(uses(), expected)
end)

test("when Rex refuses, or there's nowhere to go, the record doesn't change", function()
	local old = (os.time() - 91 * 24 * 60 * 60) .. "\t" .. SESSION
	local lines = { SESSION, "session:ended", old }
	local _, jump, uses = with_uses(lines)
	equal(jump(SESSION), NOWHERE)
	equal(uses(), lines)
	lines = { OTHER, old }
	local stub
	stub, jump, uses = with_uses(lines)
	stub.faults = { ["session.list"] = "denied" }
	equal(jump(SESSION), "Couldn't list the running sessions: denied")
	stub.faults = { ["client.queue"] = "no client" }
	equal(jump(SESSION), "no client")
	equal(uses(), lines)
end)

test("a record that can't be saved doesn't keep the last session from being shown", function()
	local lines = { OTHER, "1\t" .. OTHER }
	local _, jump, uses, dir = with_uses(lines)
	local quoted = rex_stub.quote(dir)
	shell(("chmod 400 %s/uses && chmod 500 %s"):format(quoted, quoted))
	equal(jump(SESSION), go_to(OTHER), "nothing can be written")
	shell(("chmod 700 %s && chmod 600 %s/uses"):format(quoted, quoted))
	equal(uses(), lines)

	local rename = os.rename
	os.rename = function() return nil, "denied" end
	local result = jump(SESSION)
	os.rename = rename
	equal(result, go_to(OTHER), "no rename")
	equal(uses(), lines)
	equal(output_of("ls " .. rex_stub.quote(dir)), "uses", "files left behind")
end)

test("once there's a record, recent-sessions neither counts nor changes", function()
	local stub, jump, uses, dir, recent = with_uses({ OTHER })
	stub.sessions["session:outdated"] = {}
	write_lines(dir .. "/recent-sessions", { "session:outdated" })
	equal(jump(SESSION), go_to(OTHER))
	equal(uses()[1], OTHER)
	equal(recent(), "session:outdated")
end)

-- Definitions -----------------------------------------------------------------

test("the validated definitions are passed as JSON, fixed at setup", function()
	local definitions = project("  Atlas  ", "~/atlas")
	local stub = plugin({ definitions = definitions })
	definitions.projects.atlas.name = "Changed later"
	equal(flag(open(stub), "--definitions"), '{"presets":{"dev":{"tabs":[{"layout":{}}]}},'
		.. '"projects":{"atlas":{"name":"Atlas","preset":"dev","root":"' .. HOME .. '/atlas"}},"version":1}')
end)

test("invalid definitions fail setup, and the action and key say why without opening a pane", function()
	local broken = project("Atlas")
	broken.presets.dev.tabs[1].layout.command = "vim"
	local cases = {
		{ broken, "presets.dev.tabs[1].layout: " },
		{ { version = 2, presets = {}, projects = {} }, "version: " },
		{ "~/.config/rex/sesessionist.lua", "definitions: expected a table" },
	}
	for _, case in ipairs(cases) do
		local stub = new_stub()
		local ok, setup_error = load_plugin(stub, { key = "cmd+k", last_key = "cmd+l", definitions = case[1] }, { dir = ROOT })
		assert(not ok, "accepted: " .. case[2])
		contains(setup_error, "Invalid SE/SESSION/IST definitions: " .. case[2])
		equal(stub.binds, { { key = "cmd+k", action = "sesessionist" }, { key = "cmd+l", action = "sesessionist_last" } })
		local ran, run_error = invoke(stub)
		assert(not ran)
		equal(run_error, setup_error)
		equal({ #stub.layers, #stub.calls, #stub.execs }, { 0, 0, 0 }, "effects")
	end
	local stub = new_stub()
	stub.faults["json.encode"] = "too deep"
	local ok, reason = load_plugin(stub, {}, { dir = ROOT })
	assert(not ok)
	equal(reason, "Invalid SE/SESSION/IST definitions: couldn't encode them as JSON: too deep")
end)

-- libexec/ownership on its own, under each POSIX shell here -----------------------

local shells = { "/bin/sh" }
if io.open("/bin/dash") then shells[2] = "/bin/dash" end

for _, interpreter in ipairs(shells) do
	local function helper(tmpdir, ...)
		return rex_stub.execute({ interpreter, ROOT .. "/libexec/ownership", ... }, tmpdir)
	end
	local function refused(result, message)
		equal({ result.code, result.stdout }, { 1, "" }, "exit status and output")
		contains(result.stderr, message)
	end

	test("ownership records round-trip (" .. interpreter .. ")", function()
		local tmpdir = scratch() .. "/a [b]*"
		shell("mkdir " .. rex_stub.quote(tmpdir))
		equal(helper(tmpdir, "read", "i-1", "session:a").stdout, "")
		assert(helper(tmpdir, "record", "i-1", "session:a", "block:1").ok)
		assert(helper(tmpdir, "record", "i-1", "session:ab", "block:2").ok)
		equal(helper(tmpdir, "read", "i-1", "session:a").stdout, "block:1")
		equal(helper(tmpdir, "read", "i-2", "session:a"), { code = 0, ok = true, stdout = "", stderr = "", timed_out = false })
		assert(helper(tmpdir, "forget", "i-1", "session:a", "block:1").ok)
		equal(helper(tmpdir, "read", "i-1", "session:a").stdout, "")
		equal(helper(tmpdir, "read", "i-1", "session:ab").stdout, "block:2")
		assert(not helper(tmpdir, "forget", "i-1", "session:a", "block:1").ok, "forgot a missing record")
	end)

	test("ownership refuses an ambiguous record (" .. interpreter .. ")", function()
		local tmpdir = scratch()
		assert(helper(tmpdir, "record", "i", "session:a", "block:1").ok)
		assert(helper(tmpdir, "record", "i", "session:a", "block:2").ok)
		refused(helper(tmpdir, "read", "i", "session:a"),
			"Ambiguous launcher pane records: " .. store(tmpdir) .. "/i.session:a.*")
	end)

	test("ownership refuses a store that isn't a private directory of ours (" .. interpreter .. ")", function()
		local private = "Not a private launcher pane directory: "
		local tmpdir = scratch()
		shell("mkdir -m 750 " .. rex_stub.quote(store(tmpdir)))
		refused(helper(tmpdir, "read", "i", "session:a"), private)

		tmpdir = scratch()
		shell(("mkdir -m 700 %s/real && ln -s %s/real %s"):format(tmpdir, tmpdir, store(tmpdir)))
		refused(helper(tmpdir, "record", "i", "session:a", "block:1"), private)
		equal(output_of("ls " .. tmpdir .. "/real"), "", "records written through the symlink")

		tmpdir = scratch()
		shell("touch " .. rex_stub.quote(store(tmpdir)))
		refused(helper(tmpdir, "read", "i", "session:a"), "Cannot create launcher pane directory: ")

		-- Another owner: only root can make such a directory, so run a copy of the
		-- helper that believes it is user 1.
		local file = assert(io.open(ROOT .. "/libexec/ownership"))
		local source, replaced = file:read("*a"):gsub("%$%(/usr/bin/id %-u%)", "1")
		file:close()
		equal(replaced, 1, "the user ID lookup in libexec/ownership")
		tmpdir = scratch()
		file = assert(io.open(tmpdir .. "/copy", "w"))
		file:write(source)
		file:close()
		refused(rex_stub.execute({ interpreter, tmpdir .. "/copy", "read", "i", "session:a" }, tmpdir), private)
	end)

	test("ownership refuses unsafe IDs and temporary directories (" .. interpreter .. ")", function()
		local tmpdir = scratch()
		local ids = "Invalid server instance or session ID"
		refused(helper(tmpdir, "read", "../i", "session:a"), ids)
		refused(helper(tmpdir, "read", "", "session:a"), ids)
		refused(helper(tmpdir, "read", "i", "session:"), ids)
		refused(helper(tmpdir, "read", "i", "session:a/../b"), ids)
		refused(helper(tmpdir, "read", "i", "session:a\nb"), ids)
		refused(helper(tmpdir, "read", "i", "block:a"), ids)
		refused(helper(tmpdir, "record", "i", "session:a", "block:../../x"), "Invalid launcher pane ID")
		refused(helper(tmpdir, "record", "i", "session:a"), "Invalid launcher pane ID")
		refused(helper(tmpdir, "adopt", "i", "session:a", "block:1"), "Unknown launcher ownership operation")
		equal(records(tmpdir), "", "records")
		refused(helper("relative", "read", "i", "session:a"), "The launcher needs an absolute temporary directory")
	end)
end

-- Run -------------------------------------------------------------------------

local failed = 0
for _, case in ipairs(tests) do
	local ok, reason = xpcall(case.fn, function(message) return debug.traceback(tostring(message), 2) end)
	if not ok then
		failed = failed + 1
		print("not ok - " .. case.name .. "\n" .. reason)
	end
end
os.execute("rm -rf " .. rex_stub.quote(SCRATCH))
print(("action_test: %d passed, %d failed"):format(#tests - failed, failed))
if failed > 0 then os.exit(1) end

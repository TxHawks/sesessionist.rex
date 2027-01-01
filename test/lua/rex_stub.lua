-- A stand-in for the `rex` global of a Rex configuration file. It models only
-- what the launcher action uses, and enforces the documented rules the action
-- could break: which functions work while the configuration loads, that action
-- names and bounds are valid, that rex.exec runs an argv (no shell) with the
-- server's bare PATH from another directory. Fixture evidence, not native Rex.
--
--   local stub = require("rex_stub").new({ tmpdir = "/scratch" })
--   rex = stub.rex
--   stub:load(fn)            run fn as configuration loading; returns ok, error
--   stub:run(ctx, args, name)  run an action, by default the launcher's;
--                            returns ok, result/error
--
-- State a test may read or change: instance, listeners, sessions, clients,
-- faults, and the recordings actions, binds, calls, execs, layers, and
-- performed: what the app was asked to do by actions that didn't fail.
local Stub = {}
Stub.__index = Stub

local M = {}

function M.copy(value)
	if type(value) ~= "table" then return value end
	local result = {}
	for key, item in pairs(value) do result[M.copy(key)] = M.copy(item) end
	return result
end

local function string_json(value)
	return '"' .. value:gsub('[%z\1-\31\\"]', function(c)
		return (c == '"' or c == "\\") and "\\" .. c or ("\\u%04x"):format(c:byte())
	end) .. '"'
end

-- Like rex.json.encode: keys 1..n make an array, any other table (even an empty
-- one) an object. Keys are sorted, so the text is comparable.
function M.encode(value)
	if type(value) == "string" then return string_json(value) end
	if type(value) == "number" or type(value) == "boolean" then return tostring(value) end
	assert(type(value) == "table", "can't encode a " .. type(value))
	local count, keys, parts = 0, {}, {}
	for key in pairs(value) do
		count = count + 1
		keys[#keys + 1] = key
	end
	if count > 0 and #value == count then
		for i, item in ipairs(value) do parts[i] = M.encode(item) end
		return "[" .. table.concat(parts, ",") .. "]"
	end
	table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
	for i, key in ipairs(keys) do parts[i] = string_json(tostring(key)) .. ":" .. M.encode(value[key]) end
	return "{" .. table.concat(parts, ",") .. "}"
end

function M.quote(word)
	return "'" .. word:gsub("'", "'\\''") .. "'"
end

local BARE_PATH = "PATH=/usr/bin:/bin:/usr/sbin:/sbin"

-- Run argv directly, in "/", with only a bare PATH, TMPDIR and `env` set.
-- Returns what rex.exec returns.
function M.execute(argv, tmpdir, env)
	local words = { "/usr/bin/env", "-i", BARE_PATH, "TMPDIR=" .. tmpdir }
	for _, assignment in ipairs(env or {}) do words[#words + 1] = assignment end
	for i = 1, #argv do
		assert(type(argv[i]) == "string", "argv must hold strings")
		words[#words + 1] = argv[i]
	end
	for i, word in ipairs(words) do words[i] = M.quote(word) end
	local errors = os.tmpname()
	local pipe = assert(io.popen("cd / && " .. table.concat(words, " ") .. " </dev/null 2>" .. M.quote(errors)
		.. "; printf '\\n%s' $?"))
	local output = pipe:read("*a")
	pipe:close()
	local stdout, code = output:match("^(.*)\n(%d+)$")
	local file = assert(io.open(errors))
	local stderr = file:read("*a")
	file:close()
	os.remove(errors)
	code = tonumber(code)
	return { code = code, ok = code == 0, stdout = stdout, stderr = stderr, timed_out = false }
end

function M.new(options)
	local stub = setmetatable({
		tmpdir = options.tmpdir,
		instance = "11111111-aaaa",
		-- As Rex 1.1.0-preview.4 sends it. Older servers send no list.
		listeners = { {
			endpoint = "unix:///tmp/x/rex.sock", addresses = { "/tmp/x/rex.sock" },
			transport = "unix", admission = "peer_credentials", primary = true,
		} },
		-- session ID → list of { block_id, label }
		sessions = {},
		clients = {},
		faults = {},
		loading = false,
		registered = {}, -- by name
		queued = nil, -- while an action runs
		actions = {}, binds = {}, calls = {}, execs = {}, layers = {}, performed = {},
	}, Stub)
	stub.rex = stub:api()
	return stub
end

function Stub:find_block(session, id)
	for i, block in ipairs(self.sessions[session] or {}) do
		if block.block_id == id then return i, block end
	end
end

-- Record a server request; fail it while loading or when a test asks for it.
function Stub:request(method, args)
	self.calls[#self.calls + 1] = { method = method, args = M.copy(args) }
	if self.loading then return nil, method .. " is not available while the configuration loads" end
	if self.faults[method] then return nil, self.faults[method] end
	return true
end

function Stub:api()
	local stub = self
	local api = { json = {}, session = {}, layout = {}, client = {} }

	function api.json.encode(value)
		if stub.faults["json.encode"] then return nil, stub.faults["json.encode"] end
		return M.encode(value)
	end

	function api.action(action)
		assert(stub.loading, "rex.action works only while the configuration loads")
		assert(type(action.name) == "string" and action.name:match("^[a-z0-9_]+$"), "bad action name")
		assert(type(action.title) == "string" and type(action.run) == "function", "bad action")
		stub.actions[#stub.actions + 1] = action
		stub.registered[action.name] = action
	end

	function api.bind(key, name)
		assert(type(key) == "string" and type(name) == "string", "bad binding")
		stub.binds[#stub.binds + 1] = { key = key, action = name }
	end

	function api.exec(argv)
		stub.execs[#stub.execs + 1] = M.copy(argv)
		if stub.faults.exec then return nil, stub.faults.exec end
		return M.execute(argv, stub.tmpdir)
	end

	function api.layout.block(block)
		return { block = block }
	end

	function api.call(method, args)
		local ok, reason = stub:request(method, args)
		if not ok then return nil, reason end
		if method == "server.status" then
			return { instance_id = stub.instance, listeners = M.copy(stub.listeners) }
		end
		if method == "session.list" then
			local sessions = {}
			for id in pairs(stub.sessions) do sessions[#sessions + 1] = { session_id = id, label = "any" } end
			return { sessions = sessions }
		end
		if method == "client.list" then
			assert(stub.sessions[args.session_id], "client.list needs a live session")
			assert(#args.kinds == 1 and args.kinds[1] == "app", "client.list must ask for apps")
			return { clients = M.copy(stub.clients) }
		end
		if method == "block.close" then
			local index = stub:find_block(args.session_id, args.block_id)
			if not index then return nil, "not_found" end
			table.remove(stub.sessions[args.session_id], index)
			return {}
		end
		error("unexpected method " .. method)
	end

	function api.client.queue(name, args)
		assert(stub.queued, "rex.client.queue works only in actions")
		if stub.faults["client.queue"] then error(stub.faults["client.queue"], 0) end
		stub.queued[#stub.queued + 1] = { name = name, args = M.copy(args) }
	end

	function api.session.list_blocks(args)
		local ok, reason = stub:request("session.list_blocks", args)
		if not ok then return nil, reason end
		return { blocks = M.copy(assert(stub.sessions[args.session_id], "unknown session")) }
	end

	function api.session.new_layer(args)
		local ok, reason = stub:request("session.new_layer", args)
		if not ok then return nil, reason end
		local blocks = assert(stub.sessions[args.session_id], "unknown session")
		local b = args.bounds
		assert(#b == 4 and b[3] > 0 and b[4] > 0 and b[1] + b[3] <= 1 and b[2] + b[4] <= 1, "bad_request: bounds")
		stub.layers[#stub.layers + 1] = M.copy(args)
		local id = "block:launcher-" .. #stub.layers
		blocks[#blocks + 1] = { block_id = id, label = args.layout.block.label }
		if stub.unidentified_layer then return { layer_id = "layer:1", revision = 2 } end
		return { layer_id = "layer:" .. #stub.layers, block_ids = { id }, revision = 2 }
	end

	return api
end

function Stub:load(fn)
	self.loading = true
	local ok, reason = pcall(fn)
	self.loading = false
	return ok, reason
end

function Stub:run(ctx, args, name)
	self.queued = {}
	local ok, result = pcall(assert(self.registered[name or "sesessionist"], "no such action").run, ctx, args)
	for _, asked in ipairs(ok and self.queued or {}) do self.performed[#self.performed + 1] = asked end
	self.queued = nil
	return ok, result
end

return M

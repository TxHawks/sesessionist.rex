-- SE/SESSION/IST, the Rex side: an action that toggles the launcher, a
-- floating pane running bin/sesessionist, and one that goes back to the last
-- session without it. Amber calls setup(opts, ctx) on every config load, reload
-- and `rex config check`, so setup only validates and registers: it runs no
-- command, calls no server method and writes nothing.
--
-- Options (all optional; an unknown one is an error):
--   key          string or false   key that runs the launcher; false binds nothing
--   last_key     string or false   key that goes to the last session
--   bounds       { x, y, w, h }    the pane, as fractions of the window
--   runtime      absolute path     the Node (24+) or Bun that runs the app
--   definitions  table             v1 presets and projects (definitions.lua)
local definitions = require("sesessionist.definitions")

local NAME = "sesessionist"
local LAST_NAME = "sesessionist_last"
local TITLE = "SE/SESSION/IST"
local DEFAULT_BOUNDS = { 0.1, 0.1, 0.8, 0.8 }

local M = {}

-- Options ---------------------------------------------------------------------

local function bad_option(name, expected)
	error(NAME .. ": option " .. name .. " must be " .. expected, 0)
end

local function key_option(name, value)
	if value == nil or value == false then return nil end
	if type(value) ~= "string" or value == "" then bad_option(name, "a key such as \"cmd+k\", or false") end
	return value
end

local function bounds_option(value)
	local expected = "four fractions { x, y, w, h } that fit inside the window"
	if value == nil then value = DEFAULT_BOUNDS end
	if type(value) ~= "table" then bad_option("bounds", expected) end
	local count = 0
	for _ in pairs(value) do count = count + 1 end
	for i = 1, 4 do
		-- NaN fails both comparisons.
		if type(value[i]) ~= "number" or not (value[i] >= 0 and value[i] <= 1) then bad_option("bounds", expected) end
	end
	local x, y, w, h = value[1], value[2], value[3], value[4]
	local rounding = 1e-9 -- e.g. 0.7 + 0.3 must not count as more than 1
	if count ~= 4 or w == 0 or h == 0 or x + w > 1 + rounding or y + h > 1 + rounding then
		bad_option("bounds", expected)
	end
	return { x, y, w, h }
end

local function runtime_option(value)
	if value == nil then return nil end
	if type(value) ~= "string" or value:sub(1, 1) ~= "/" or value:find("%z") then
		bad_option("runtime", "an absolute path to Node or Bun")
	end
	return value
end

local OPTIONS = { key = true, last_key = true, bounds = true, runtime = true, definitions = true }

local function checked_options(opts)
	if opts == nil then opts = {} end
	if type(opts) ~= "table" then error(NAME .. ": setup options must be a table", 0) end
	for name in pairs(opts) do
		if not OPTIONS[name] then
			error(NAME .. ": unknown option " .. tostring(name) .. " (known: bounds, definitions, key, last_key, runtime)", 0)
		end
	end
	return {
		key = key_option("key", opts.key),
		last_key = key_option("last_key", opts.last_key),
		bounds = bounds_option(opts.bounds),
		runtime = runtime_option(opts.runtime),
	}
end

-- The checkout. Amber supplies it; without Amber, this file's own path does.
local function plugin_dir(ctx)
	local dir = ctx and ctx.dir
	if dir == nil then
		local source = debug.getinfo(1, "S").source:gsub("^@", "")
		dir = source:match("^(.*)/lua/sesessionist/init%.lua$")
	end
	-- The server's working directory is not ours, so a relative path is useless.
	if type(dir) ~= "string" or dir:sub(1, 1) ~= "/" then
		error(NAME .. ": can't find the plugin's directory; load it with Amber or from an absolute package.path", 0)
	end
	return (dir:gsub("(.)/+$", "%1"))
end

-- The definitions as the JSON text the app gets. Raises "<path>: <reason>".
local function definitions_json(value)
	local snapshot
	if value == nil then
		snapshot = definitions.empty()
	elseif type(value) ~= "table" then
		error("definitions: expected a table", 0)
	else
		snapshot = definitions.validate(value, { home = os.getenv("HOME") or "" })
	end
	local json, reason = rex.json.encode(snapshot)
	if not json then error("couldn't encode them as JSON: " .. tostring(reason), 0) end
	return json
end

-- Launcher --------------------------------------------------------------------

-- Whoever ran the action shows its errors; there may be no pane yet.
local function checked(failure_message, result, reason)
	if not result then error(failure_message .. ": " .. tostring(reason or "no result from Rex"), 0) end
	return result
end

local OWNERSHIP_ERROR = {
	read = "Couldn't verify launcher ownership; no pane was changed",
	record = "Pane opened but couldn't record its ownership; dismiss it manually",
	forget = "Couldn't clear the record of the closed or missing launcher pane",
}

-- Records outlive a reload (which replaces every Lua local) but not a server
-- restart (which replaces the instance ID). See libexec/ownership.
local function ownership(dir, operation, instance, session, block)
	local result, reason = rex.exec({ "/bin/sh", dir .. "/libexec/ownership", operation, instance, session, block })
	if result and not result.ok then
		reason = (result.stderr or ""):gsub("%s+$", "")
		if reason == "" then reason = "exit " .. tostring(result.code) end
		result = nil
	end
	return checked(OWNERSHIP_ERROR[operation], result, reason).stdout
end

-- With startup=true the action is run by `rex do`, so ctx.client_id can be that
-- short-lived CLI rather than the app whose session the launcher must switch.
local function startup_app(session)
	local live = checked("Couldn't find the startup app",
		rex.call("client.list", { session_id = session, kinds = { "app" } }))
	local clients = live.clients or {}
	local app = clients[1]
	if #clients ~= 1 or not (type(app.client_id) == "string" and app.client_id:match("^client:.+")
		and app.connection_state == "connected" and app.principal and app.principal.kind == "peer") then
		error("Cannot identify one Rex app attached to the startup session.", 0)
	end
	return app.client_id
end

-- The address of the server's Unix socket, if server.status gives one: older
-- servers don't send `listeners`. The app needs it where a pane has no
-- REX_SERVER, as on a server started with `rex server run`.
local function unix_endpoint(status)
	local first
	for _, listener in ipairs(type(status.listeners) == "table" and status.listeners or {}) do
		local endpoint = type(listener) == "table" and listener.transport == "unix" and listener.endpoint
		if type(endpoint) == "string" and endpoint:match("^unix:") then
			if listener.primary == true then return endpoint end
			first = first or endpoint
		end
	end
	return first
end

local function launcher_command(config, server, client, session, return_block, startup, notify_socket)
	local command = {}
	local function add(...)
		for i = 1, select("#", ...) do command[#command + 1] = (select(i, ...)) end
	end
	-- Terminal blocks have an `env` option too (seen in Rex 1.1.0-preview.4);
	-- env(1) doesn't depend on the Rex version.
	if config.runtime then add("/usr/bin/env", "SESESSIONIST_RUNTIME=" .. config.runtime) end
	add("/bin/sh", config.launcher)
	if server then add("--server", server) end
	add("--client", client, "--host-session", session)
	-- The launcher's own REX_BLOCK is the floating pane, not the pane it came from.
	if return_block then add("--return-block", return_block) end
	-- One argv value, never shell source. An open launcher keeps the definitions
	-- it was opened with.
	add("--definitions", config.definitions)
	if startup then
		add("--startup")
		if notify_socket then add("--notify-socket", notify_socket) end
	end
	return command
end

local function toggle(config, ctx, args)
	local startup = args and args.startup
	local session = ctx.session_id or error("Open the launcher from a working session", 0)
	local status = checked("Couldn't verify launcher ownership", rex.call("server.status", {}))
	local instance = status.instance_id
		or error("Cannot verify launcher ownership without the server instance ID", 0)

	local owned = ownership(config.dir, "read", instance, session)
	if owned ~= "" then
		-- The pane can have ended by itself since. If the lookup fails, leave it alone.
		local message = "Couldn't check the existing launcher pane"
		local live = checked(message, rex.session.list_blocks({ session_id = session }))
		for _, block in ipairs(checked(message, live.blocks, "no block list from Rex")) do
			if block.block_id == owned then
				if startup then error("A launcher is already open in this session", 0) end
				-- Only this block, never its layer: the user may have split it since.
				checked("Couldn't close the launcher pane",
					rex.call("block.close", { session_id = session, block_id = owned }))
				ownership(config.dir, "forget", instance, session, owned)
				return nil
			end
		end
		ownership(config.dir, "forget", instance, session, owned)
	end

	local client = startup and startup_app(session) or ctx.client_id
		or error("Open the launcher from the Rex app", 0)
	-- A pane whose command is missing closes before it can show anything.
	local script, reason = io.open(config.launcher, "r")
	if not script then error("Couldn't read the launcher script: " .. tostring(reason), 0) end
	script:close()

	local layer = checked("Couldn't open the launcher pane", rex.session.new_layer({
		session_id = session,
		bounds = config.bounds,
		focus = true,
		layout = rex.layout.block({
			flavor = "com.superlogical.terminal.shell",
			label = TITLE,
			options = {
				shell = "none",
				command = launcher_command(config, unix_endpoint(status), client, session, ctx.block_id, startup,
					args and args.startup_notify_socket),
				exit = { on_completion = true },
			},
		}),
	}))
	local block = layer.block_ids and layer.block_ids[1]
	if not block then error("Rex did not identify the new launcher pane; dismiss it manually", 0) end
	ownership(config.dir, "record", instance, session, block)
	if startup then return { block_id = block } end
end

-- Last session ----------------------------------------------------------------

-- The sessions in the order they were last used, one ID per line. The launcher
-- keeps the same file: see src/state/recent.ts, which also has its rules. So
-- this reads and writes it in the same way, and doesn't complain either.
local RECENT_CAPACITY = 100

local function recent_path()
	local state = os.getenv("XDG_STATE_HOME") or ""
	if state:sub(1, 1) ~= "/" then state = (os.getenv("HOME") or "") .. "/.local/state" end
	return state .. "/rex/sesessionist/recent-sessions"
end

local function read_recent(path)
	local ids = {}
	local file = io.open(path, "r")
	if not file then return ids end
	for id in (file:read("*a") or ""):gmatch("[^\n]+") do ids[#ids + 1] = id end
	file:close()
	return ids
end

-- Put the session gone to first and the one left second, before the others.
local function record_recent(path, target, left, others)
	local ids = { target, left }
	for _, id in ipairs(others) do
		if id ~= target and id ~= left and #ids < RECENT_CAPACITY then ids[#ids + 1] = id end
	end
	-- A table's address is a name that no other write of this process has now.
	local temp = path .. ".tmp-" .. tostring(ids):gsub("%W", "")
	local file = io.open(temp, "w")
	if not file then return end
	local written = file:write(table.concat(ids, "\n"), "\n")
	if not (file:close() and written and os.rename(temp, path)) then os.remove(temp) end
end

local function go_to_last(ctx)
	local current = ctx.session_id or error("Go to the last session from a working session", 0)
	local message = "Couldn't list the running sessions"
	local live = checked(message, rex.call("session.list", {}))
	local running = {}
	for _, session in ipairs(checked(message, live.sessions, "no session list from Rex")) do
		running[session.session_id] = true
	end
	local path = recent_path()
	local recent = read_recent(path)
	for _, id in ipairs(recent) do
		if id ~= current and running[id] then
			rex.client.queue("session.select", { session_id = id })
			record_recent(path, id, current, recent)
			return
		end
	end
	error("No other recently used session is running", 0)
end

-- Setup -----------------------------------------------------------------------

function M.setup(opts, ctx)
	local config = checked_options(opts)
	config.dir = plugin_dir(ctx)
	config.launcher = config.dir .. "/bin/sesessionist"

	-- Amber turns an error in setup into a plugin status and carries on, so with
	-- bad definitions the action (and key) still exist and say what is wrong.
	-- The last session needs no definitions.
	local ok, result = pcall(definitions_json, opts and opts.definitions)
	local invalid = not ok and "Invalid " .. TITLE .. " definitions: " .. tostring(result) or nil
	config.definitions = ok and result or nil

	rex.action({
		name = NAME,
		title = TITLE,
		description = "Switch to a running local session or launch a project.",
		args = { startup = "boolean?", startup_notify_socket = "string?" },
		run = function(action_ctx, args)
			if invalid then error(invalid, 0) end
			return toggle(config, action_ctx, args)
		end,
	})
	rex.action({
		name = LAST_NAME,
		title = TITLE .. ": Go to Last Session",
		description = "Switch to the session that you used before this one.",
		run = go_to_last,
	})
	if config.key then rex.bind(config.key, NAME) end
	if config.last_key then rex.bind(config.last_key, LAST_NAME) end
	if invalid then error(invalid, 0) end
end

return M

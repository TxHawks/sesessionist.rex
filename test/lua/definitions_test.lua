-- The definitions validator (lua/sesessionist/definitions.lua), run with LuaJIT.
-- Covers A15 (no definitions: the empty catalog), A16 (top level), A17 (plain
-- tables, unknown fields), A18 (strict UTF-8, NUL), A19 (labels), A20 (presets,
-- base_dir), A21 (tabs, layouts, ratio, cycles), A22 (lists), A23 (project list,
-- project_order), A24 (keyed projects), A25 (project roots, load-time part), A26 (a missing
-- preset is not an error) and A27 (unused presets checked; error paths).
local defs = require("sesessionist.definitions")

local HOME = "/home/me"
local failures, count = {}, 0

local function test(name, body)
	count = count + 1
	local ok, message = xpcall(body, function(err) return debug.traceback(tostring(err), 2) end)
	if not ok then failures[#failures + 1] = name .. "\n  " .. message end
end

local function show(value)
	if type(value) == "string" then return string.format("%q", value) end
	if type(value) ~= "table" then return tostring(value) end
	local parts = {}
	for key, item in pairs(value) do parts[#parts + 1] = "[" .. show(key) .. "]=" .. show(item) end
	table.sort(parts)
	return "{" .. table.concat(parts, ",") .. "}"
end

local function same(actual, expected, what)
	local got, want = show(actual), show(expected)
	if got ~= want then error((what or "value") .. "\n    got  " .. got .. "\n    want " .. want, 2) end
end

-- A small valid catalog; each test changes its own copy.
local function keyed()
	return {
		version = 1,
		presets = {
			code = {
				label = "Code",
				base_dir = "~/code",
				tabs = {
					{
						label = "Editor",
						layout = {
							split = "columns", ratio = 0.6,
							first = { label = "edit" },
							second = { split = "rows", first = {}, second = { label = "logs" } },
						},
					},
					{ layout = {} },
				},
			},
		},
		projects = { api = { preset = "code", name = "API", root = "~/code/api" } },
	}
end

local function listed()
	local value = keyed()
	value.projects = {
		{ id = "zeta", preset = "code", name = "Zeta", root = "/z" },
		{ id = "10", preset = "code", name = "Ten", root = "/ten" },
		{ id = "Alpha", preset = "code", name = "Alpha", root = "a" },
	}
	return value
end

local function validate(value, home)
	return defs.validate(value, { home = home or HOME })
end

-- `change` edits a valid catalog so that exactly one thing is wrong with it.
local function rejects(message, change, base)
	local value = (base or keyed)()
	local replaced = change(value)
	if replaced ~= nil then value = replaced end
	local ok, err = pcall(validate, value)
	if ok then error("accepted; expected: " .. message, 2) end
	same(err, message, "error")
end

local function tab_layout(value) return value.presets.code.tabs[1].layout end

-- Snapshot -------------------------------------------------------------------

test("a keyed catalog becomes a snapshot without project_order", function()
	same(validate(keyed()), {
		version = 1,
		presets = {
			code = {
				label = "Code",
				base_dir = "/home/me/code",
				tabs = {
					{
						label = "Editor",
						layout = {
							split = "columns", ratio = 0.6,
							first = { label = "edit" },
							second = { split = "rows", first = {}, second = { label = "logs" } },
						},
					},
					{ layout = {} },
				},
			},
		},
		projects = { api = { preset = "code", name = "API", root = "/home/me/code/api" } },
	})
end)

test("a project list is keyed by ID, drops the id field and keeps the authored order", function()
	local snapshot = validate(listed())
	same(snapshot.projects, {
		zeta = { preset = "code", name = "Zeta", root = "/z" },
		["10"] = { preset = "code", name = "Ten", root = "/ten" },
		Alpha = { preset = "code", name = "Alpha", root = "a" },
	})
	same(snapshot.project_order, { "zeta", "10", "Alpha" })
end)

test("empty presets and projects are valid and have no project_order", function()
	same(validate({ version = 1, presets = {}, projects = {} }), { version = 1, presets = {}, projects = {} })
end)

test("no definitions: a fresh empty catalog each time", function()
	same(defs.empty(), { version = 1, presets = {}, projects = {} })
	defs.empty().presets.code = {}
	same(defs.empty(), { version = 1, presets = {}, projects = {} })
end)

test("the snapshot shares no table with the definitions and leaves them unchanged", function()
	for _, base in ipairs({ keyed, listed }) do
		local value = base()
		local seen = {}
		local function mark(item)
			if type(item) ~= "table" then return end
			seen[item] = true
			for _, child in pairs(item) do mark(child) end
		end
		mark(value)
		local snapshot = validate(value)
		same(value, base(), "authored definitions")
		local function check(item, where)
			if type(item) ~= "table" then return end
			assert(not seen[item], where .. " is an authored table")
			for key, child in pairs(item) do check(child, where .. "." .. tostring(key)) end
		end
		check(snapshot, "snapshot")
	end
end)

test("a missing preset is not an error", function()
	local value = keyed()
	value.presets = {}
	same(validate(value).projects.api.preset, "code")
end)

test("files and the environment are never read", function()
	local getenv, open = os.getenv, io.open
	os.getenv = function(name) error("read $" .. name) end
	io.open = function(path) error("opened " .. path) end
	local ok, err = pcall(validate, keyed(), "/injected")
	os.getenv, io.open = getenv, open
	assert(ok, err)
	same(err.presets.code.base_dir, "/injected/code")
end)

-- Top level ------------------------------------------------------------------

test("top level", function()
	rejects("definitions: expected a table", function() return "code" end)
	rejects("definitions: expected a table", function() return false end)
	rejects("definitions: unsupported field extra", function(v) v.extra = {} end)
	rejects("definitions: unsupported field project_order", function(v) v.project_order = { "api" } end)
	for _, version in ipairs({ true, 2, "1" }) do
		rejects("version: expected version 1", function(v) v.version = version end)
	end
	rejects("version: expected version 1", function(v) v.version = nil end)
	rejects("presets: expected a table", function(v) v.presets = false end)
	rejects("presets: expected a table", function(v) v.presets = nil end)
	rejects("projects: expected a table", function(v) v.projects = nil end)
	local ok, err = pcall(defs.validate, nil, { home = HOME })
	same({ ok, err }, { false, "definitions: expected a table" })
end)

test("tables with a metatable are rejected at every level", function()
	local function meta(item) return setmetatable(item, {}) end
	rejects("definitions: expected a table", function(v) meta(v) end)
	rejects("presets: expected a table", function(v) meta(v.presets) end)
	rejects("presets.code: expected a table", function(v) meta(v.presets.code) end)
	rejects("presets.code.tabs: expected a table", function(v) meta(v.presets.code.tabs) end)
	rejects("presets.code.tabs[2]: expected a table", function(v) meta(v.presets.code.tabs[2]) end)
	rejects("presets.code.tabs[1].layout: expected a table", function(v) meta(tab_layout(v)) end)
	rejects("presets.code.tabs[1].layout.first: expected a table", function(v) meta(tab_layout(v).first) end)
	rejects("projects: expected a table", function(v) meta(v.projects) end)
	rejects("projects.api: expected a table", function(v) meta(v.projects.api) end)
	rejects("projects[2]: expected a table", function(v) meta(v.projects[2]) end, listed)
	rejects("presets.code: expected a table", function(v)
		setmetatable(v.presets.code, { __metatable = false })
	end)
end)

test("unknown fields are rejected at every level", function()
	rejects("presets.code: unsupported field root", function(v) v.presets.code.root = "/" end)
	rejects("presets.code.tabs[2]: unsupported field cwd", function(v) v.presets.code.tabs[2].cwd = "/" end)
	rejects("presets.code.tabs[1].layout: unsupported field label", function(v) tab_layout(v).label = "x" end)
	rejects("presets.code.tabs[1].layout.first: unsupported field cwd", function(v) tab_layout(v).first.cwd = "/" end)
	rejects("presets.code.tabs[1].layout.first: unsupported field 1", function(v) tab_layout(v).first[1] = {} end)
	rejects("presets.code.tabs[2].layout: unsupported field ratio", function(v)
		v.presets.code.tabs[2].layout.ratio = 0.5
	end)
	rejects("projects.api: unsupported field base_dir", function(v) v.projects.api.base_dir = "/" end)
	rejects("projects[1]: unsupported field base_dir", function(v) v.projects[1].base_dir = "/" end, listed)
end)

-- Strings and labels ---------------------------------------------------------

test("required strings", function()
	for _, bad in ipairs({ "", 42, false, {} }) do
		rejects("projects.api.preset: expected a nonempty string", function(v) v.projects.api.preset = bad end)
		rejects("projects.api.root: expected a nonempty string", function(v) v.projects.api.root = bad end)
		rejects("presets.code.base_dir: expected a nonempty string", function(v) v.presets.code.base_dir = bad end)
		rejects("projects[1].id: expected a nonempty string", function(v) v.projects[1].id = bad end, listed)
	end
	rejects("projects.api.preset: expected a nonempty string", function(v) v.projects.api.preset = nil end)
	rejects("projects.api.root: expected a nonempty string", function(v) v.projects.api.root = nil end)
	rejects("projects[3].id: expected a nonempty string", function(v) v.projects[3].id = nil end, listed)
	rejects("projects.api.root: contains NUL", function(v) v.projects.api.root = "/a\0b" end)
	rejects("presets.code.base_dir: contains NUL", function(v) v.presets.code.base_dir = "~/\0" end)
	rejects("projects[1].id: contains NUL", function(v) v.projects[1].id = "\0" end, listed)
end)

test("IDs used as keys", function()
	rejects("preset ID: expected a nonempty string", function(v) v.presets[""] = v.presets.code end)
	rejects("preset ID: expected a nonempty string", function(v) v.presets = { v.presets.code } end)
	rejects("preset ID: invalid UTF-8", function(v) v.presets["\255"] = v.presets.code end)
	rejects("project ID: expected a nonempty string", function(v) v.projects[""] = v.projects.api end)
	rejects("project ID: expected a nonempty string", function(v) v.projects = { [false] = v.projects.api } end)
	rejects("project ID: contains NUL", function(v) v.projects["a\0"] = v.projects.api end)
end)

test("invalid UTF-8 is rejected in paths and labels", function()
	for name, bytes in pairs({
		["lone continuation"] = "\128",
		["truncated 2-byte"] = "\195",
		["truncated 3-byte"] = "\226\152",
		["truncated 4-byte"] = "\240\159\152",
		["continuation replaced"] = "\226\152x",
		["continuation too high"] = "\226\152\192",
		["overlong slash"] = "\192\175",
		["overlong U+007F"] = "\193\191",
		["overlong U+07FF"] = "\224\159\191",
		["overlong U+FFFF"] = "\240\143\191\191",
		["first surrogate"] = "\237\160\128",
		["last surrogate"] = "\237\191\191",
		["U+110000"] = "\244\144\128\128",
		["lead F5"] = "\245\128\128\128",
		["byte FF"] = "\255",
	}) do
		local ok, err = pcall(function()
			rejects("projects.api.root: invalid UTF-8", function(v) v.projects.api.root = "/a" .. bytes end)
			rejects("projects.api.name: invalid UTF-8", function(v) v.projects.api.name = "a" .. bytes end)
		end)
		if not ok then error(name .. ": " .. tostring(err), 0) end
	end
end)

test("the edges of valid UTF-8 are kept byte for byte", function()
	for _, text in ipairs({
		"\194\160x", "\223\191", "\224\160\128", "\237\159\191", "\238\128\128",
		"\239\191\191", "\240\144\128\128", "\244\143\191\191", "é 😀",
	}) do
		local value = keyed()
		value.projects.api.root = "/" .. text
		value.projects.api.name = "x" .. text
		local api = validate(value).projects.api
		same({ api.root, api.name }, { "/" .. text, "x" .. text })
	end
end)

-- Every place that takes a label: setter, getter from the snapshot, error path.
local optional_labels = {
	{ "presets.code.label", function(v, x) v.presets.code.label = x end,
		function(s) return s.presets.code.label end },
	{ "presets.code.tabs[1].label", function(v, x) v.presets.code.tabs[1].label = x end,
		function(s) return s.presets.code.tabs[1].label end },
	{ "presets.code.tabs[1].layout.first.label", function(v, x) tab_layout(v).first.label = x end,
		function(s) return tab_layout(s).first.label end },
}

test("optional labels: blank becomes absent, the rest is trimmed and checked", function()
	for _, case in ipairs(optional_labels) do
		local where, set, get = case[1], case[2], case[3]
		for _, blank in ipairs({ "", "  ", "　 \194\160" }) do
			local value = keyed()
			set(value, blank)
			same(get(validate(value)), nil, where)
		end
		local value = keyed()
		set(value, " two  words ")
		same(get(validate(value)), "two  words", where)
		rejects(where .. ": expected a string", function(v) set(v, false) end)
		rejects(where .. ": expected a string", function(v) set(v, {}) end)
		rejects(where .. ": contains controls", function(v) set(v, "a\nb") end)
		rejects(where .. ": longer than 128 characters", function(v) set(v, ("☀"):rep(129)) end)
	end
end)

test("project names are required", function()
	rejects("projects.api.name: expected a string", function(v) v.projects.api.name = nil end)
	rejects("projects.api.name: expected a string", function(v) v.projects.api.name = 7 end)
	rejects("projects.api.name: empty session base name", function(v) v.projects.api.name = "" end)
	rejects("projects.api.name: empty session base name", function(v) v.projects.api.name = "　 " end)
	rejects("projects[2].name: empty session base name", function(v) v.projects[2].name = " " end, listed)
end)

test("controls are rejected even as padding", function()
	-- U+0085 is White_Space too, but a control is never trimmed away.
	for _, control in ipairs({ "\0", "\t", "\n", "\31", "\127", "\194\128", "\194\133", "\194\159" }) do
		rejects("projects.api.name: contains controls", function(v) v.projects.api.name = "name" .. control end)
	end
end)

test("every Unicode White_Space character is trimmed at both ends, and nothing else", function()
	local spaces = {
		" ", "\194\160", "\225\154\128", "\226\128\168", "\226\128\169", "\226\128\175", "\226\129\159", "\227\128\128",
	}
	for last = 128, 138 do spaces[#spaces + 1] = "\226\128" .. string.char(last) end -- U+2000 to U+200A
	for _, pad in ipairs(spaces) do
		local value = keyed()
		value.projects.api.name = pad .. pad .. "a" .. pad .. "b" .. pad
		same(validate(value).projects.api.name, "a" .. pad .. "b")
	end
	-- U+200B, U+180E and U+FEFF are not White_Space.
	for _, kept in ipairs({ "\226\128\139", "\225\160\142", "\239\187\191" }) do
		local value = keyed()
		value.projects.api.name = kept .. "a" .. kept
		same(validate(value).projects.api.name, kept .. "a" .. kept)
	end
end)

test("the label limit counts code points after trimming", function()
	local value = keyed()
	value.projects.api.name = "　" .. ("☀"):rep(128) .. "　"
	same(validate(value).projects.api.name, ("☀"):rep(128))
	value.projects.api.name = "a" .. (" "):rep(126) .. "b"
	same(#validate(value).projects.api.name, 128)
	rejects("projects.api.name: longer than 128 characters", function(v) v.projects.api.name = ("☀"):rep(129) end)
	rejects("projects.api.name: longer than 128 characters", function(v)
		v.projects.api.name = "a" .. (" "):rep(127) .. "b"
	end)
end)

-- Paths ----------------------------------------------------------------------

test("only a leading ~ or ${HOME} is expanded", function()
	for authored, expanded in pairs({
		["~"] = "/home/me", ["~/"] = "/home/me/", ["~/a b/~"] = "/home/me/a b/~",
		["${HOME}"] = "/home/me", ["${HOME}/x/${HOME}"] = "/home/me/x/${HOME}",
		["/abs/~/x"] = "/abs/~/x",
	}) do
		local value = keyed()
		value.projects.api.root = authored
		value.presets.code.base_dir = authored
		local snapshot = validate(value)
		same({ snapshot.projects.api.root, snapshot.presets.code.base_dir }, { expanded, expanded }, authored)
	end
	-- Relative roots are left for the app, which resolves them from the base directory.
	for _, root in ipairs({ "api", "../api", "~me/api", "$HOME/api", "${HOME}api" }) do
		local value = keyed()
		value.projects.api.root = root
		same(validate(value).projects.api.root, root)
	end
end)

test("base_dir must expand to an absolute path", function()
	for _, bad in ipairs({ "code", "$HOME/code", "~me/code", "${HOME}code", "./~" }) do
		rejects("presets.code: base_dir must expand to an absolute path", function(v) v.presets.code.base_dir = bad end)
	end
	local value = keyed()
	value.presets.code.base_dir = nil
	same(validate(value).presets.code.base_dir, nil)
end)

test("the home directory is checked only when a path needs it", function()
	local value = keyed()
	value.projects.api.root = "/api"
	for _, env in ipairs({ {}, { home = "" }, { home = "home/me" }, { home = false } }) do
		local ok, err = pcall(defs.validate, value, env)
		same({ ok, err }, { false, "presets.code.base_dir: HOME must be an absolute path" })
	end
	-- A home that JSON could not carry is refused rather than silently altered.
	local ok, err = pcall(defs.validate, value, { home = "/home/\255" })
	same({ ok, err }, { false, "presets.code.base_dir: invalid UTF-8" })
	value.presets.code.base_dir = "/code"
	same(defs.validate(value, {}).presets.code.base_dir, "/code")
	value.projects.api.root = "${HOME}/api"
	ok, err = pcall(defs.validate, value, {})
	same({ ok, err }, { false, "projects.api.root: HOME must be an absolute path" })
end)

-- Tabs and layouts -----------------------------------------------------------

test("tab lists", function()
	rejects("presets.code.tabs: expected a table", function(v) v.presets.code.tabs = nil end)
	rejects("presets.code: expected a nonempty tab list", function(v) v.presets.code.tabs = {} end)
	rejects("presets.code.tabs: unexpected tab key focus", function(v) v.presets.code.tabs.focus = true end)
	rejects("presets.code.tabs: unexpected tab key 0", function(v) v.presets.code.tabs[0] = { layout = {} } end)
	rejects("presets.code.tabs: unexpected tab key 1.5", function(v) v.presets.code.tabs[1.5] = { layout = {} } end)
	rejects("presets.code.tabs: missing tab 3", function(v) v.presets.code.tabs[4] = { layout = {} } end)
	rejects("presets.code.tabs: missing tab 1", function(v) v.presets.code.tabs[1] = nil end)
	rejects("presets.code.tabs[2]: expected a table", function(v) v.presets.code.tabs[2] = "shell" end)
	rejects("presets.code.tabs[2].layout: expected a table", function(v) v.presets.code.tabs[2].layout = nil end)
end)

test("splits", function()
	rejects("presets.code.tabs[1].layout: split must be rows or columns", function(v) tab_layout(v).split = "horizontal" end)
	rejects("presets.code.tabs[1].layout: split must be rows or columns", function(v) tab_layout(v).split = false end)
	rejects("presets.code.tabs[1].layout.first: expected a table", function(v) tab_layout(v).first = nil end)
	rejects("presets.code.tabs[1].layout.second.second: expected a table", function(v)
		tab_layout(v).second.second = "logs"
	end)
end)

test("ratio must be strictly between 0 and 1", function()
	for _, bad in ipairs({ 0, 1, -0.5, 1.5, 0 / 0, 1 / 0, "0.5", false }) do
		rejects("presets.code.tabs[1].layout: ratio must be strictly between 0 and 1", function(v)
			tab_layout(v).ratio = bad
		end)
	end
	rejects("presets.code.tabs[1].layout.second: ratio must be strictly between 0 and 1", function(v)
		tab_layout(v).second.ratio = 1
	end)
	for _, good in ipairs({ 0.001, 0.999 }) do
		local value = keyed()
		tab_layout(value).ratio = good
		same(tab_layout(validate(value)).ratio, good)
	end
end)

test("layout cycles", function()
	rejects("presets.code.tabs[1].layout.first: layout cycle", function(v) tab_layout(v).first = tab_layout(v) end)
	rejects("presets.code.tabs[1].layout.second.first: layout cycle", function(v)
		tab_layout(v).second.first = tab_layout(v)
	end)
	rejects("presets.code.tabs[1].layout.second.second: layout cycle", function(v)
		tab_layout(v).second.second = tab_layout(v).second
	end)
end)

test("a shared subtable is not a cycle", function()
	local value = keyed()
	local shared = { split = "rows", first = {}, second = { label = "x" } }
	value.presets.code.tabs = {
		{ layout = { split = "columns", first = shared, second = { split = "rows", first = shared, second = shared } } },
		{ layout = shared },
	}
	value.presets.other = value.presets.code
	local snapshot = validate(value)
	local want = { split = "rows", first = {}, second = { label = "x" } }
	same(snapshot.presets.code.tabs, {
		{ layout = { split = "columns", first = want, second = { split = "rows", first = want, second = want } } },
		{ layout = want },
	})
	same(snapshot.presets.other, snapshot.presets.code)
end)

test("a table shared between schema positions is checked in each of them", function()
	-- Valid as a pane with a blank label, invalid as the projects table.
	rejects("projects.label: expected a table", function(v)
		v.projects = { label = " " }
		tab_layout(v).first = v.projects
	end)
end)

-- Projects and error paths ---------------------------------------------------

test("project lists", function()
	rejects("projects[3].id: duplicate project ID zeta", function(v) v.projects[3].id = "zeta" end, listed)
	rejects("projects: unexpected project key extra", function(v) v.projects.extra = v.projects[1] end, listed)
	rejects("projects: missing project 1", function(v) v.projects[1] = nil end, listed)
	rejects("projects: missing project 2", function(v) v.projects[2] = nil end, listed)
	rejects("projects[2]: expected a table", function(v) v.projects[2] = "10" end, listed)
end)

test("keyed projects take their ID from the key only", function()
	rejects("projects.api: unsupported field id", function(v) v.projects.api.id = "api" end)
	rejects("projects.api: expected a table", function(v) v.projects.api = "~/code/api" end)
end)

test("presets that no project uses are checked too", function()
	rejects("presets.unused.tabs[2].layout.first.first: unsupported field cwd", function(v)
		v.presets.unused = {
			tabs = {
				{ layout = {} },
				{ layout = { split = "rows", second = {}, first = { split = "rows", first = { cwd = "/" }, second = {} } } },
			},
		}
	end)
end)

if #failures > 0 then
	error(#failures .. " of " .. count .. " definitions tests failed\n" .. table.concat(failures, "\n"), 0)
end
print("definitions_test: " .. count .. " tests passed")

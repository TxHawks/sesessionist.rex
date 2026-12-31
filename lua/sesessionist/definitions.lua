-- Validates the v1 definitions table from the plugin options (`opts.definitions`)
-- and builds the snapshot that is sent to the app as JSON. The checks run on Lua
-- tables because JSON encoding would erase the distinction between numeric and
-- string keys. Nothing here reads files or the environment: the caller injects
-- the home directory.
--
-- Errors are strings of the form "<path>: <reason>", without a source position.
-- Rex runs Lua 5.1: no utf8 library, goto or integer division.
-- src/definitions.ts re-checks the shape of the snapshot; keep the two in step.
local M = {}

local function invalid(where, why)
	error(where .. ": " .. why, 0)
end

local function plain_table(value, where)
	if type(value) ~= "table" or getmetatable(value) ~= nil then invalid(where, "expected a table") end
	return value
end

local function fields(value, where, allowed)
	for key in pairs(plain_table(value, where)) do
		if not allowed[key] then invalid(where, "unsupported field " .. tostring(key)) end
	end
end

-- Decode one scalar, rejecting truncated and overlong encodings, surrogates and
-- values above U+10FFFF before the JSON transport can replace them silently.
local function character(value, pos, where)
	local lead = value:byte(pos)
	if lead < 128 then return lead, pos + 1 end
	local size, code
	if lead >= 194 and lead <= 223 then size, code = 2, lead - 192
	elseif lead >= 224 and lead <= 239 then size, code = 3, lead - 224
	elseif lead >= 240 and lead <= 244 then size, code = 4, lead - 240
	else invalid(where, "invalid UTF-8") end
	for n = pos + 1, pos + size - 1 do
		local byte = value:byte(n)
		if not byte or byte < 128 or byte > 191 then invalid(where, "invalid UTF-8") end
		code = code * 64 + byte - 128
	end
	if (size == 3 and code < 0x800) or (size == 4 and code < 0x10000)
		or (code >= 0xD800 and code <= 0xDFFF) or code > 0x10FFFF then invalid(where, "invalid UTF-8") end
	return code, pos + size
end

local function nonempty_string(value, where)
	if type(value) ~= "string" or value == "" then invalid(where, "expected a nonempty string") end
	if value:find("%z") then invalid(where, "contains NUL") end
	local pos = 1
	while pos <= #value do
		local _, after = character(value, pos, where)
		pos = after
	end
	return value
end

-- Unicode White_Space, excluding C0/C1 controls (never name padding).
local function space(code)
	return code == 32 or code == 0xA0 or code == 0x1680 or (code >= 0x2000 and code <= 0x200A)
		or code == 0x2028 or code == 0x2029 or code == 0x202F or code == 0x205F or code == 0x3000
end

-- Returns the trimmed label. A blank optional label becomes nil, never "".
local MAX_LABEL = 128
local function label(value, where, optional)
	if value == nil and optional then return nil end
	if type(value) ~= "string" then invalid(where, "expected a string") end
	local pos, start, finish = 1, nil, nil
	local length_from_start, trimmed_length = 0, 0 -- in code points
	while pos <= #value do
		local code, after = character(value, pos, where)
		if code < 32 or (code >= 127 and code < 160) then invalid(where, "contains controls") end
		if not space(code) then
			start, finish = start or pos, after - 1
			trimmed_length = length_from_start + 1
		end
		if start then length_from_start = length_from_start + 1 end
		pos = after
	end
	if not start then
		if optional then return nil end
		invalid(where, "empty session base name")
	end
	if trimmed_length > MAX_LABEL then invalid(where, "longer than " .. MAX_LABEL .. " characters") end
	return value:sub(start, finish)
end

-- `ancestors` holds only the splits above this node, so a subtable that is
-- merely used twice is not a cycle.
local function layout(node, where, ancestors)
	plain_table(node, where)
	if ancestors[node] then invalid(where, "layout cycle") end
	if node.split == nil then
		fields(node, where, { label = true })
		return { label = label(node.label, where .. ".label", true) }
	end
	fields(node, where, { split = true, ratio = true, first = true, second = true })
	if node.split ~= "rows" and node.split ~= "columns" then invalid(where, "split must be rows or columns") end
	local ratio = node.ratio
	if ratio ~= nil and not (type(ratio) == "number" and ratio > 0 and ratio < 1) then
		invalid(where, "ratio must be strictly between 0 and 1")
	end
	ancestors[node] = true
	local first = layout(node.first, where .. ".first", ancestors)
	local second = layout(node.second, where .. ".second", ancestors)
	ancestors[node] = nil
	return { split = node.split, ratio = ratio, first = first, second = second }
end

-- Expand only a leading `~` or `${HOME}`. Whether the directory exists, and what
-- it resolves to, is left to the app, which checks again at submission.
local function authored_path(value, where, home)
	nonempty_string(value, where)
	for _, prefix in ipairs({ "~", "${HOME}" }) do
		if value == prefix or value:sub(1, #prefix + 1) == prefix .. "/" then
			if type(home) ~= "string" or home:sub(1, 1) ~= "/" then invalid(where, "HOME must be an absolute path") end
			-- The home directory goes through the same JSON transport.
			return nonempty_string(home .. value:sub(#prefix + 1), where)
		end
	end
	return value
end

local function checked_list_length(items, where, noun)
	local count = 0
	for key in pairs(items) do
		if type(key) ~= "number" or key < 1 or key ~= math.floor(key) then
			invalid(where, "unexpected " .. noun .. " key " .. tostring(key))
		end
		count = count + 1
	end
	for i = 1, count do
		if items[i] == nil then invalid(where, "missing " .. noun .. " " .. i) end
	end
	return count
end

local function preset(value, where, home)
	fields(value, where, { label = true, base_dir = true, tabs = true })
	local result = { label = label(value.label, where .. ".label", true), tabs = {} }
	if value.base_dir ~= nil then
		result.base_dir = authored_path(value.base_dir, where .. ".base_dir", home)
		if result.base_dir:sub(1, 1) ~= "/" then invalid(where, "base_dir must expand to an absolute path") end
	end
	local tabs = plain_table(value.tabs, where .. ".tabs")
	local count = checked_list_length(tabs, where .. ".tabs", "tab")
	if count == 0 then invalid(where, "expected a nonempty tab list") end
	for i = 1, count do
		local tab, path = tabs[i], where .. ".tabs[" .. i .. "]"
		fields(tab, path, { label = true, layout = true })
		result.tabs[i] = {
			label = label(tab.label, path .. ".label", true),
			layout = layout(tab.layout, path .. ".layout", {}),
		}
	end
	return result
end

local function project(value, where, home, allow_id_field)
	fields(value, where, { id = allow_id_field, preset = true, name = true, root = true })
	return {
		preset = nonempty_string(value.preset, where .. ".preset"),
		root = authored_path(value.root, where .. ".root", home),
		name = label(value.name, where .. ".name"),
	}
end

local function has_numeric_key(items)
	for key in pairs(items) do
		if type(key) == "number" then return true end
	end
	return false
end

-- Projects are always keyed by ID in the snapshot; the list form also returns
-- the authored order, which only the home list uses.
local function catalog_projects(values, home)
	local by_id = {}
	if has_numeric_key(values) then
		local order = {}
		for i = 1, checked_list_length(values, "projects", "project") do
			local where = "projects[" .. i .. "]"
			local value = plain_table(values[i], where)
			local id = nonempty_string(value.id, where .. ".id")
			if by_id[id] then invalid(where .. ".id", "duplicate project ID " .. id) end
			by_id[id] = project(value, where, home, true)
			order[i] = id
		end
		return by_id, order
	end
	for id, value in pairs(values) do
		by_id[id] = project(value, "projects." .. nonempty_string(id, "project ID"), home, false)
	end
	return by_id
end

-- The snapshot when no definitions are given: running sessions are still listed.
function M.empty()
	return { version = 1, presets = {}, projects = {} }
end

-- Returns a new table ready for `rex.json.encode`; raises "<path>: <reason>".
-- `env.home` is the absolute home directory, needed only when a path uses it.
-- The snapshot shares no table with `definitions`, which is left unchanged:
-- its entries may share subtables, even in different schema positions.
function M.validate(definitions, env)
	local home = env and env.home
	fields(definitions, "definitions", { version = true, presets = true, projects = true })
	if definitions.version ~= 1 then invalid("version", "expected version 1") end
	local snapshot = M.empty()
	for id, value in pairs(plain_table(definitions.presets, "presets")) do
		snapshot.presets[id] = preset(value, "presets." .. nonempty_string(id, "preset ID"), home)
	end
	snapshot.projects, snapshot.project_order = catalog_projects(plain_table(definitions.projects, "projects"), home)
	return snapshot
end

return M

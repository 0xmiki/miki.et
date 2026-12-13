-- Pandoc filter for the papers: numbers sections, theorems, tables and figures the way
-- LaTeX does, resolves \ref, \eqref and \cite, and turns \paragraph headings into run-in
-- headings. convert.ts prepares the LaTeX (equation tags, bibliography, appendix marker)
-- before pandoc sees it.

local stringify = pandoc.utils.stringify

local function set_of(meta_value)
  local set = {}
  for name in stringify(meta_value or ''):gmatch('[^,%s]+') do set[name] = true end
  return set
end

local function warn(msg) io.stderr:write('[papers] ', msg, '\n') end

local figures_dir = os.getenv('PAPER_FIGURES') or '.'

local labels = {} -- \label key -> printed number
do
  -- Tables, figures and list items, numbered by convert.ts.
  local path = os.getenv("PAPER_LABELS")
  local f = path and io.open(path, "r")
  if f then
    for key, value in pairs(pandoc.json.decode(f:read("a"))) do labels[key] = value end
    f:close()
  end
end
local bib = {} -- bibliography key -> number
local bib_count = 0

local function read_figure(name)
  local f = io.open(figures_dir .. '/' .. name .. '.svg', 'r')
  if not f then
    warn('missing figure ' .. name .. '.svg')
    return '<p><em>[figure missing]</em></p>'
  end
  local svg = f:read('a')
  f:close()
  return svg
end

-- Pass 1: numbering, in document order.
local function numbering(doc)
  local numbered = set_of(doc.meta.numbered_envs)
  local unnumbered = set_of(doc.meta.unnumbered_envs)
  local sec, sub, subsub, thm, tab, fig = 0, 0, 0, 0, 0, 0
  local appendix = false
  local function secnum() return appendix and string.char(64 + sec) or tostring(sec) end

  local function prefix_caption(caption, text)
    local first = caption.long[1]
    if first then first.content:insert(1, pandoc.Strong({ pandoc.Str(text) })) ; first.content:insert(2, pandoc.Space()) end
  end

  return doc:walk({
    traverse = 'topdown',
    Header = function(h)
      -- \section is level 1 here; --shift-heading-level-by applies after filters.
      if h.classes:includes("unnumbered") or h.level > 3 then return nil end
      local num
      if h.level == 1 then
        sec, sub, subsub, thm = sec + 1, 0, 0, 0
        num = secnum()
      elseif h.level == 2 then
        sub, subsub = sub + 1, 0
        num = secnum() .. '.' .. sub
      elseif h.level == 3 then
        subsub = subsub + 1
        num = secnum() .. '.' .. sub .. '.' .. subsub
      else
        return nil
      end
      if h.identifier ~= '' then labels[h.identifier] = num end
      h.content:insert(1, pandoc.Span({ pandoc.Str(num) }, { class = 'secnum' }))
      h.content:insert(2, pandoc.Space())
      return h
    end,
    Div = function(d)
      local cls = d.classes[1]
      if cls == 'appendixstart' then
        appendix, sec = true, 0
        return {}
      end
      if cls == 'partheading' then
        local title = pandoc.utils.blocks_to_inlines(d.content)
        return pandoc.Header(1, title, { id = 'part-' .. pandoc.utils.stringify(title):match('^Part (%u+)'):lower(), class = 'unnumbered part' })
      end
      if not (numbered[cls] or unnumbered[cls]) then return nil end
      local first = d.content[1]
      if not (first and (first.t == 'Para' or first.t == 'Plain') and first.content[1] and (first.content[1].t == "Strong" or first.content[1].t == "Emph")) then
        warn('theorem-like block without a label: ' .. cls)
        return nil
      end
      local words = {}
      for w in stringify(first.content[1]):gmatch('%S+') do table.insert(words, w) end
      if words[#words] and words[#words]:match('^%d+$') then table.remove(words) end -- pandoc's own counter
      local name = table.concat(words, ' ')
      if numbered[cls] then
        thm = thm + 1
        local n = secnum() .. '.' .. thm
        if d.identifier ~= '' then labels[d.identifier] = n end
        name = name .. ' ' .. n
      end
      -- Keep the label style: bold for plain and definition styles, italic for remark style.
      local style = first.content[1].t == "Emph" and pandoc.Emph or pandoc.Strong
      first.content[1] = style({ pandoc.Str(name) })
      d.classes:insert('theorem-like')
      return d
    end,
    Table = function(t)
      -- Only captioned tables are numbered, as with LaTeX's table environment.
      if #t.caption.long == 0 then return nil end
      tab = tab + 1
      prefix_caption(t.caption, 'Table ' .. tab .. '.')
      return t
    end,
    Figure = function(f)
      fig = fig + 1
      prefix_caption(f.caption, 'Figure ' .. fig .. '.')
      return f
    end,
    Span = function(s)
      -- Markers left by convert.ts, carried as \label because pandoc keeps those.
      local id = s.identifier
      local key = id:match('^bibkey:(.+)$')
      if key then
        bib_count = bib_count + 1
        bib[key] = bib_count
        return pandoc.Span({}, { id = 'ref-' .. key })
      end
      local item = id:match('^itemlabel:(.+)$')
      if item then return pandoc.Span({ pandoc.Str(item) }, { class = 'item-label' }) end
      local figure = id:match('^figsvg:(.+)$')
      if figure then return pandoc.RawInline('html', read_figure(figure)) end
    end,
    Math = function(m)
      local keys = {}
      for key in m.text:gmatch('\\label{(.-)}') do table.insert(keys, key) end
      if #keys == 0 then return nil end
      local tag = m.text:match('\\tag{(.-)}')
      for _, key in ipairs(keys) do
        if tag then labels[key] = tag else warn('label on unnumbered maths: ' .. key) end
      end
      -- KaTeX can't take \label, so the anchors go on a wrapper around the equation.
      m.text = m.text:gsub('\\label{.-}', '')
      local wrapped = pandoc.Span({ m }, { id = keys[1] })
      for i = 2, #keys do wrapped = pandoc.Span({ wrapped }, { id = keys[i] }) end
      return wrapped
    end,
  })
end

local function note_inlines(note)
  note = note:gsub('~', '\u{a0}'):gsub('\\S%s*', '§'):gsub('%-%-', '–')
  return pandoc.Inlines(note)
end

-- Pass 2: references and citations.
local function references(doc)
  return doc:walk({
    Link = function(l)
      local kind = l.attributes['reference-type']
      if not kind then return nil end
      local key = l.attributes['reference']
      local n = labels[key]
      if not n then
        warn('unresolved reference: ' .. key)
        n = '??'
      end
      if kind == 'eqref' then n = '(' .. n .. ')' end
      l.content = { pandoc.Str(n) }
      l.attributes['reference-type'] = nil
      l.attributes['reference'] = nil
      return l
    end,
    Cite = function(c)
      local raw = ''
      for _, x in ipairs(c.content) do if x.t == 'RawInline' then raw = raw .. x.text end end
      local note, keys = raw:match('^\\cite%[(.-)%]{(.-)}$')
      if not keys then keys = raw:match('^\\cite{(.-)}$') end
      if not keys then
        local ids = {}
        for _, citation in ipairs(c.citations) do table.insert(ids, citation.id) end
        keys = table.concat(ids, ',')
      end
      local out = pandoc.Inlines({ pandoc.Str('[') })
      local first = true
      for key in keys:gmatch('[^,%s]+') do
        if not first then out:extend({ pandoc.Str(','), pandoc.Space() }) end
        first = false
        local n = bib[key]
        if not n then warn('unknown citation: ' .. key) end
        out:insert(pandoc.Link({ pandoc.Str(n and tostring(n) or '?') }, '#ref-' .. key))
      end
      if note and note ~= '' then
        out:extend({ pandoc.Str(','), pandoc.Space() })
        out:extend(note_inlines(note))
      end
      out:insert(pandoc.Str(']'))
      return pandoc.Span(out, { class = 'cite' })
    end
  })
end

local function starts_with_item_label(blocks)
  local first = blocks[1]
  if not (first and (first.t == 'Para' or first.t == 'Plain')) then return false end
  local inline = first.content[1]
  return inline and inline.t == 'Span' and inline.classes:includes('item-label')
end

-- Pass 3: \paragraph{Title.} becomes a bold run-in heading, as in the PDF, and lists whose
-- items carry their own labels ((a), (i), (C1), ...) drop the browser's numbering.
local function run_in(doc)
  return doc:walk({
    OrderedList = function(list)
      for _, item in ipairs(list.content) do
        if not starts_with_item_label(item) then return nil end
      end
      local items = pandoc.Blocks({})
      for _, item in ipairs(list.content) do items:insert(pandoc.Div(item, { class = 'enum-item' })) end
      return pandoc.Div(items, { class = 'enum' })
    end,
    Blocks = function(blocks)
      local out = pandoc.Blocks({})
      local i = 1
      while i <= #blocks do
        local b, nxt = blocks[i], blocks[i + 1]
        if b.t == "Header" and b.level >= 4 and nxt and nxt.t == 'Para' then
          nxt.content:insert(1, pandoc.Space())
          nxt.content:insert(1, pandoc.Span({ pandoc.Strong(b.content) }, { id = b.identifier, class = 'run-in' }))
          out:insert(nxt)
          i = i + 2
        else
          out:insert(b)
          i = i + 1
        end
      end
      return out
    end
  })
end

function Pandoc(doc)
  doc = numbering(doc)
  doc = references(doc)
  doc = run_in(doc)
  return doc
end

/* The lab editor's copy of the lab: furniture as things you can move, and back to room files. No page access, so it also runs in Node. */
(function (root) {
  'use strict';
  var Floor = typeof module !== 'undefined' && module.exports ? require('../src/world.js') : root.LabFloor;
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.split('');
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  /* state: { defs: [{ room, letter, kind }], items: [{ def, x, y, cells }], stations, talks }. Items with the same def share their texts. */
  function open(data) {
    var s = { defs: [], items: [], stations: copy(data.stations), talks: copy(data.talks) }, kinds = [];
    Floor.build(data).objects.forEach(function (o) {
      var k = kinds.indexOf(o.kind);
      if (k < 0) { k = kinds.push(o.kind) - 1; s.defs.push({ room: o.room, letter: o.letter, kind: copy(o.kind) }); }
      s.items.push({ def: k, x: o.x, y: o.y, cells: o.cells.map(function (q) { return [q[0] - o.x, q[1] - o.y]; }) });
    });
    return s;
  }
  function roomAt(data, x, y) {
    return data.rooms.filter(function (r) { return x >= r.at[0] && y >= r.at[1] && x < r.at[0] + r.rows[0].length && y < r.at[1] + r.rows.length; })[0] || null;
  }
  /* Why the thing cannot stand with its corner on (x, y), or '' when it can. */
  function blocked(data, s, item, x, y) {
    var room = null, why = '';
    item.cells.forEach(function (q) {
      var a = x + q[0], b = y + q[1], r = roomAt(data, a, b);
      if (!r) why = why || 'Furniture has to stand inside a room.';
      else if (room && r !== room) why = why || 'It does not fit between the walls.';
      room = room || r;
      if (a === data.floor.start[0] && b === data.floor.start[1]) why = why || 'The student starts on this square.';
      s.items.forEach(function (o) { if (o !== item) o.cells.forEach(function (p) { if (o.x + p[0] === a && o.y + p[1] === b) why = why || 'Something already stands there.'; }); });
    });
    return why;
  }
  /* The same data as the page uses, with the changes in it. */
  function close(data, s) {
    var out = copy(data);
    out.stations = copy(s.stations); out.talks = copy(s.talks);
    out.rooms.forEach(function (room) {
      var grid = room.rows.map(function (r) { return r.split('').map(function () { return '.'; }); }), objects = {}, owner = {};
      var mine = s.items.filter(function (o) { return roomAt(data, o.x + o.cells[0][0], o.y + o.cells[0][1]).id === room.id; });
      var kept = {};   // letters of this room's own kinds stay theirs
      mine.forEach(function (o) { var d = s.defs[o.def]; if (d.room === room.id) kept[d.letter] = o.def; });
      function free() { return LETTERS.filter(function (l) { return !(l in owner) && !(l in kept); })[0]; }
      function touches(o, l) {
        return o.cells.some(function (q) {
          return Object.keys(Floor.DIRS).some(function (d) {
            var i = o.x + q[0] - room.at[0] + Floor.DIRS[d][0], j = o.y + q[1] - room.at[1] + Floor.DIRS[d][1];
            return grid[j] && grid[j][i] === l;
          });
        });
      }
      mine.forEach(function (o) {
        var d = s.defs[o.def], l = null;
        if (d.room === room.id && kept[d.letter] === o.def && !touches(o, d.letter)) l = d.letter;
        else for (var k in owner) if (owner[k] === o.def && !touches(o, k)) { l = k; break; }
        l = l || free();   // two of a kind side by side need two letters, or they would be read as one thing
        owner[l] = o.def; objects[l] = copy(d.kind);
        o.cells.forEach(function (q) { grid[o.y + q[1] - room.at[1]][o.x + q[0] - room.at[0]] = l; });
      });
      room.rows = grid.map(function (r) { return r.join(''); });
      var was = Object.keys(data.rooms.filter(function (r) { return r.id === room.id; })[0].objects), sorted = {};
      was.concat(Object.keys(objects)).forEach(function (l) { if (objects[l]) sorted[l] = objects[l]; });
      room.objects = sorted;
    });
    return out;
  }
  function label(kind) { return kind.name || kind.sprite.replace(/-/g, ' '); }
  /* What would go wrong for a student, in plain words. */
  function problems(data) {
    var f = Floor.build(data), x = f.start[0], y = f.start[1], out = [], door = f.cell(f.coatDoor[0], f.coatDoor[1]);
    function reach(o) { return f.pathTo(x, y, o); }
    f.objects.forEach(function (o) {
      if (f.talks(o) && !reach(o)) out.push('A student cannot walk up to: ' + (o.kind.station ? 'the station ' + data.stations.filter(function (s) { return s.id === o.kind.station; })[0].name : label(o.kind)) + '.');
      if (o.kind.text && !o.kind.name) out.push('There is a text without a name: ' + label(o.kind) + '.');
    });
    for (var j = 0; j < f.h; j++) for (var i = 0; i < f.w; i++) if (f.cell(i, j).ch === '+' && !f.path(x, y, function (a, b) { return a === i && b === j; })) out.push('A door is blocked.');
    door.solid = true;
    if (f.objects.some(function (o) { return o.kind.role === 'coat' && !reach(o); })) out.push('The lab coat must be in the write-up room, where a student can reach it before the door.');
    door.solid = false;
    data.stations.forEach(function (s) { if (!s.name || !s.short || !s.text.length) out.push('A station needs a name, a short line and a text.'); });
    for (var k in data.talks) if (!data.talks[k]) out.push('One of the guide, coat or notebook texts is empty.');
    return out.filter(function (t, n) { return out.indexOf(t) === n; });
  }
  /* Texts with a number in them: the plan wants a source for each. */
  function numbers(data) {
    var all = [];
    data.rooms.forEach(function (r) { for (var l in r.objects) (r.objects[l].text || []).forEach(function (t) { all.push([label(r.objects[l]), t]); }); });
    data.stations.forEach(function (s) { [s.short].concat(s.text).forEach(function (t) { all.push([s.name, t]); }); });
    for (var k in data.talks) all.push(['Guide, coat and notebook', data.talks[k]]);
    return all.filter(function (q) { return /\d/.test(q[1].replace(/\b3D\b/g, '')); }).map(function (q) { return q[0]; }).filter(function (n, i, a) { return a.indexOf(n) === i; });
  }
  /* Only the parts that differ from the lab as it is. */
  function changes(data, now) {
    var c = { rooms: {} };
    now.rooms.forEach(function (r, i) { if (!same(r, data.rooms[i])) c.rooms[r.id] = { rows: r.rows, objects: r.objects }; });
    if (!same(now.stations, data.stations)) c.stations = now.stations.map(function (s) { return { id: s.id, name: s.name, short: s.short, text: s.text }; });
    if (!same(now.talks, data.talks)) c.talks = now.talks;
    return Object.keys(c.rooms).length || c.stations || c.talks ? c : null;
  }
  function pages(text) { return text.split(/\n\s*\n/).map(function (t) { return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }

  var api = { open: open, close: close, blocked: blocked, roomAt: roomAt, problems: problems, numbers: numbers, changes: changes, pages: pages, label: label, copy: copy, same: same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabModel = api;
})(this);

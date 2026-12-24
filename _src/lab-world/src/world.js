/* The floor of the lab: what is where, what you can walk on, and how to get there. No page access, so it also runs in Node. */
(function (root) {
  'use strict';
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  function build(data) {
    var shell = data.floor, h = shell.rows.length, w = shell.rows[0].length;
    var cells = shell.rows.map(function (row) {
      return row.split('').map(function (ch) {
        return { ch: ch, solid: ch === '#' || ch === ' ', floor: ch === ',' ? shell.corridor.floor : ch === '+' ? 'floor-door' : null, room: ch === ',' ? 'corridor' : null, obj: null };
      });
    });
    var objects = [];
    function cell(x, y) { return x >= 0 && y >= 0 && x < w && y < h ? cells[y][x] : null; }

    data.rooms.forEach(function (room) {
      room.rows.forEach(function (row, j) {
        row.split('').forEach(function (ch, i) {
          var c = cell(room.at[0] + i, room.at[1] + j);
          c.floor = room.floor; c.room = room.id; c.letter = ch === '.' ? null : ch;
        });
      });
      // letters that touch are one object; the same letter elsewhere is another object of the same kind
      room.rows.forEach(function (row, j) {
        row.split('').forEach(function (ch, i) {
          var x0 = room.at[0] + i, y0 = room.at[1] + j;
          if (ch === '.' || cell(x0, y0).obj) return;
          var kind = room.objects[ch];
          if (!kind) throw new Error(room.id + ': no object for the letter ' + ch);
          var o = { id: room.id + ':' + ch + (objects.filter(function (p) { return p.room === room.id && p.letter === ch; }).length || ''), room: room.id, letter: ch, kind: kind, cells: [] };
          var todo = [[x0, y0]];
          while (todo.length) {
            var q = todo.pop(), c = cell(q[0], q[1]);
            if (!c || c.room !== room.id || c.letter !== ch || c.obj) continue;
            c.obj = o; c.solid = true; o.cells.push(q);
            for (var d in DIRS) todo.push([q[0] + DIRS[d][0], q[1] + DIRS[d][1]]);
          }
          var xs = o.cells.map(function (q) { return q[0]; }), ys = o.cells.map(function (q) { return q[1]; });
          o.x = Math.min.apply(null, xs); o.y = Math.min.apply(null, ys);
          o.w = Math.max.apply(null, xs) - o.x + 1; o.h = Math.max.apply(null, ys) - o.y + 1;
          objects.push(o);
        });
      });
    });

    function walkable(x, y) { var c = cell(x, y); return !!c && !c.solid; }
    function talks(o) { return !!(o && (o.kind.text || o.kind.station || o.kind.role)); }

    /* Shortest walk from (x, y) to the nearest square that satisfies goal(x, y): a list of directions, or null. */
    function path(x, y, goal) {
      var seen = {}, queue = [[x, y, null, null]];
      seen[x + ',' + y] = true;
      for (var k = 0; k < queue.length; k++) {
        var q = queue[k];
        if (goal(q[0], q[1])) {
          var out = [];
          for (var n = q; n[2]; n = n[2]) out.unshift(n[3]);
          return out;
        }
        for (var d in DIRS) {
          var nx = q[0] + DIRS[d][0], ny = q[1] + DIRS[d][1], key = nx + ',' + ny;
          if (!seen[key] && walkable(nx, ny)) { seen[key] = true; queue.push([nx, ny, q, d]); }
        }
      }
      return null;
    }
    /* The direction in which a person on (x, y) looks at the object, or null when they are not next to it. */
    function facing(x, y, o) {
      for (var d in DIRS) { var c = cell(x + DIRS[d][0], y + DIRS[d][1]); if (c && c.obj === o) return d; }
      return null;
    }
    function pathTo(x, y, o) { return path(x, y, function (a, b) { return facing(a, b, o) !== null; }); }
    function roomName(x, y) {
      var c = cell(x, y), id = c && c.room;
      if (id === 'corridor') return shell.corridor.name;
      var r = data.rooms.filter(function (q) { return q.id === id; })[0];
      return r ? r.name : 'Doorway';
    }
    return { w: w, h: h, cell: cell, objects: objects, walkable: walkable, talks: talks, path: path, pathTo: pathTo, facing: facing, roomName: roomName, start: shell.start, coatDoor: shell.coatDoor };
  }

  var api = { build: build, DIRS: DIRS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LabFloor = api;
})(this);

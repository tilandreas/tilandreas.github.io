/* What the student chose, and the ice it gives. No drawing here, so the tests can run it in Node.

   Evaporation follows Passmore & Russo (2016): about 100 angstrom a second at 4 degrees and 90 % relative
   humidity, taken here as proportional to the missing humidity. The blotting curve and the limits between
   "thin", "good" and "thick" are illustrative: a real grid has to be tried. */
(function (root) {
  'use strict';
  var PROTEIN = 12;          // nm across, apoferritin
  var WAIT = 1;              // seconds between the paper leaving and the ethane
  var ISSUES = {
    crystal: 'Crystalline ice', broken: 'Broken squares', uneven: 'Uneven ice, thick in the middle of the squares',
    dry: 'Dried out', thin: 'Ice too thin', thick: 'Ice too thick', good: 'Good ice'
  };

  function thickness(blot, hum) {
    var after = 130 * Math.exp(-0.42 * (blot - 0.5));
    var lost = 100 * (1 - hum / 100) * WAIT;
    return { after: after, lost: lost, t: Math.max(0, after - lost) };
  }
  /* s: { hum, blot, eth, glow: 'now' | 'old' | 'none', pick: 'rim' | 'middle', warm: boolean } */
  function freeze(s) {
    var th = thickness(s.blot, s.hum), found = [];
    var out = { t: th.t, after: th.after, lost: th.lost, wet: { now: 1, old: 0.45, none: 0.1 }[s.glow], crystal: s.warm || s.eth > -170, broken: s.pick === 'middle' };
    if (out.crystal) found.push({ id: 'crystal', step: s.eth > -170 ? 'ethane' : 'store' });
    if (s.warm && s.eth > -170) found.push({ id: 'crystal', step: 'store' });
    if (out.wet < 0.9) found.push({ id: 'uneven', step: 'glow' });
    if (out.broken) found.push({ id: 'broken', step: 'pick' });
    if (th.t <= 3) found.push({ id: 'dry', step: 'setup' });
    else if (th.t < 16) found.push({ id: 'thin', step: 'setup' });
    else if (th.t > 60) found.push({ id: 'thick', step: 'setup' });
    out.found = found;
    out.good = !found.length;
    return out;
  }
  var api = { freeze: freeze, thickness: thickness, ISSUES: ISSUES, PROTEIN: PROTEIN, WAIT: WAIT };
  if (typeof module !== 'undefined') module.exports = api; else root.Model = api;
})(this);

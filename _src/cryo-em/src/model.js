/* The protocol the game follows, and the thickness of the film while it is blotted (for the side view).

   The settings are the published ones of Passmore & Russo (2016), protocols 6.1 and 7; humidity is the highest
   value given for the GP2 in 10.1039/d2fd00060a. Evaporation is about 10 nm a second at 4 degrees and 90 %
   humidity (same source as the settings), taken as proportional to the missing humidity. The blotting curve is illustrative. */
(function (root) {
  'use strict';
  var api = {
    PROTOCOL: { temp: 4, hum: 95, blot: 3, eth: -181, glow: 30, volume: 3 },
    PROTEIN: 12, WAIT: 1,
    thickness: function (blot, hum) {
      var after = 130 * Math.exp(-0.42 * (blot - 0.5));
      return { after: after, t: Math.max(0, after - 100 * (1 - hum / 100) * api.WAIT) };
    }
  };
  if (typeof module !== 'undefined') module.exports = api; else root.Model = api;
})(this);

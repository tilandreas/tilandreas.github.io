/* The protocol the game follows, and the thickness of the film while it is blotted (for the side view).

   The settings are those of Haynes and others (10.1016/j.jsb.2024.108068) for apoferritin on a Leica GP2; the ethane
   temperature and the evaporation, about 10 nm a second at 4 degrees and 90 % humidity, are from Passmore & Russo
   (10.1016/bs.mie.2016.04.011), taken as proportional to the missing humidity. The blotting curve is illustrative. */
(function (root) {
  'use strict';
  var api = {
    PROTOCOL: { temp: 4, hum: 95, blot: 6, eth: -181, glow: 90, volume: 3, conc: 8.5 },
    PROTEIN: 12, WAIT: 1,
    thickness: function (blot, hum) {
      var after = 130 * Math.exp(-0.21 * (blot - 0.5));
      return { after: after, t: Math.max(0, after - 100 * (1 - hum / 100) * api.WAIT) };
    }
  };
  if (typeof module !== 'undefined') module.exports = api; else root.Model = api;
})(this);

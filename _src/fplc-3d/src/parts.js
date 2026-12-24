/* FPLC 3D trainer: the words. For every part its name, its camera view (VIEWS in scene.js), what it does and,
   where there is something to say, what to know at the bench. Facts and numbers about the instrument and the
   column come from the documents in SOURCES. Do not add one from memory. No page access. */
(function (root) {
  'use strict';
  var PARTS = {
    tray: { name: 'Buffer tray', view: 'bottles', text: 'Holds the buffer bottles above the pumps.' },
    'bottle:buffer': { name: 'Buffer', view: 'bottles', text: 'The binding buffer. Pump A draws it through inlet A1. It prepares the column, and later washes away everything the column does not hold.',
      bench: 'Make sure the end of the inlet tubing is under the surface. An inlet that hangs in the air feeds air to the pump.' },
    'bottle:water': { name: 'Water', view: 'bottles', text: 'Water, on inlet A2. It washes the storage solution, 20% ethanol, out of a column before any buffer goes on.',
      bench: 'Buffer salts can precipitate when they meet ethanol, so water always goes in between.' },
    'bottle:elution': { name: 'Elution buffer', view: 'bottles', text: 'The buffer that releases your protein from the column. Pump B draws it through inlet B1. For this column it is the binding buffer with biotin: biotin takes the place of the tagged protein, so the protein comes off.' },
    inletv: { name: 'Inlet valve', view: 'inletv', text: 'Chooses which bottle each system pump draws from.' },
    pumpA: { name: 'System pump A', view: 'pumps', text: 'Pushes the liquid from inlet A through the instrument. It has two pump heads.',
      bench: 'Air in a pump head makes flow and pressure unsteady. Before a run, draw it out with a syringe through the purge valve on top of each head.' },
    pumpB: { name: 'System pump B', view: 'pumps', text: 'Pushes the liquid from inlet B, here the elution buffer. The share that pump B adds to the total flow is the “% B” of a method: at 100% B, all of the flow is elution buffer.',
      bench: 'It has two pump heads with purge valves, just like pump A. Purge both.' },
    pmon: { name: 'Pressure monitor', view: 'pumps', text: 'Reads the system pressure directly after the pumps. This is where the flows of pump A and pump B meet.' },
    rinse: { name: 'Pump rinsing liquid tube', view: 'pumps', text: 'Holds 20% ethanol that flushes the space behind the pump pistons, so that salt does not dry on the seals.' },
    mixer: { name: 'Mixer', view: 'mixer', text: 'Blends the flows of pump A and pump B into one even mixture.',
      bench: 'Its chamber holds 1.4 mL here, so a change of buffer takes a few millilitres to reach the column.' },
    inj: { name: 'Injection valve', view: 'inj', text: 'Decides how the sample gets onto the column: from the loop, or straight from the sample pump. The teal lines on the valve show which ports are joined.' },
    loop: { name: 'Sample loop', view: 'inj', text: 'A piece of tubing with a known volume between ports LoopF and LoopE. It sets how much sample goes on the column. A syringe fills it, and the system pumps empty it onto the column.',
      bench: 'Push in more sample than the loop holds, so that it is full. What does not fit leaves to waste.' },
    syringe: { name: 'Sample syringe', view: 'inj', text: 'Fills the sample loop by hand, through port Syr of the injection valve.',
      bench: 'Leave the syringe in the port until the sample has been injected, so that nothing siphons out of the loop.' },
    colv: { name: 'Column valve', view: 'colv', text: 'Sends the flow through the column or past it. It also measures the pressure before and after the column: the first protects the column hardware, the difference between the two protects the packed bed.' },
    column: { name: 'Column', view: 'column', text: 'This is where the proteins are separated. The model shows an affinity column: its resin holds on to the tagged protein while everything else flows through. In a size exclusion column, large molecules come out first, and small ones enter the beads and come out later.',
      bench: 'Connect the inlet at the top first, with liquid dripping from the tubing. A dry tubing end would push its air into the column.' },
    holder: { name: 'Column holder', view: 'column', text: 'Clamps the column upright beside the column valve, so that the tubing to it stays short.' },
    uv: { name: 'UV monitor', view: 'monitors', text: 'Measures how much UV light the liquid from the column absorbs. Protein absorbs at 280 nm, so this gives the main curve of the chromatogram: a peak means that protein is coming out.' },
    cond: { name: 'Conductivity monitor', view: 'monitors', text: 'Measures conductivity, which follows the salt and buffer in the liquid. It shows you when a new buffer has arrived. Its flow cell also measures the temperature.' },
    restrictor: { name: 'Flow restrictor', view: 'monitors', text: 'Adds a steady back pressure of about 0.2 MPa after the monitors, so that no air bubbles form in the UV cell.',
      bench: 'Never remove it to lower the pressure.' },
    outv: { name: 'Outlet valve', view: 'outv', text: 'Decides where the liquid ends up: in the waste or in the fraction collector.' },
    collector: { name: 'Fraction collector', view: 'collector', text: 'Collects the liquid from the column in numbered tubes, so that you can take out the ones with your protein.',
      bench: 'Fill the rack from position 1, with tubes of one size and no gaps. Never lift the collector by its arm.' },
    waste: { name: 'Waste container', view: 'waste', text: 'Takes everything the valves send to waste: W from the outlet valve, W1 and W2 from the injection valve. It stands lower than the instrument.',
      bench: 'Check before you start that it has room for the whole run.' },
    spump: { name: 'Sample pump', view: 'samplePump', text: 'Loads large sample volumes straight onto the column, or fills the loop. It has two pump heads and its own pressure monitor.',
      bench: 'Purge it with buffer, not with your sample: purging takes several millilitres.' },
    airsensor: { name: 'Air sensor', view: 'samplePump', text: 'Sits on the sample inlet tubing and notices when air arrives instead of liquid. A method can use it to load all of the sample and stop before air is pumped.' },
    'vial:sample': { name: 'Sample', view: 'samplePump', text: 'The cleared, filtered cell extract with your protein in it. The sample pump draws it past the air sensor.',
      bench: 'The last of the sample stays in the tubing when the tube runs empty.' },
    'vial:buffer': { name: 'Buffer tube', view: 'samplePump', text: 'A tube of buffer. The sample inlet tubing rests in it while the sample pump is purged, so that no sample is lost.' },
    panel: { name: 'Instrument control panel', view: 'panel', text: 'Four lights: power and communication, Continue (green), Pause (orange) and alarm (red). Pause and Continue act on a running method.' }
  };

  /* the positions a student can turn each valve to: key in CHANNELS of scene.js, name, what happens */
  var POSITIONS = {
    inletv: [['a1', 'A1: buffer', 'Pump A draws buffer.'], ['a2', 'A2: water', 'Pump A draws water, as when the storage solution is washed out of a column.']],
    inj: [
      ['load', 'Manual load', 'The system pumps feed the column. The loop is out of the flow, so a syringe can fill it. What does not fit leaves through W1.'],
      ['inject', 'Inject', 'The system pumps push the contents of the loop onto the column.'],
      ['direct', 'Direct inject', 'The sample pump feeds the column directly. This is for a sample that is too large for a loop.'],
      ['syswaste', 'System pump waste', 'The system pumps go straight to waste through W1, not through the column. You use it when you purge the pumps.'],
      ['samplewaste', 'Sample pump waste', 'The sample pump goes straight to waste through W2. You use it when you purge the sample pump.'],
      ['sampleload', 'Sample pump load', 'The sample pump fills the loop. What does not fit leaves through W1.']
    ],
    colv: [['down', 'Down flow', 'The liquid goes through the column from top to bottom, out at port 1A and back at 1B.'], ['bypass', 'By-pass', 'The liquid goes past the column, straight on to the UV monitor.']],
    outv: [['waste', 'Waste', 'The liquid leaves through port W to the waste container.'], ['frac', 'Fraction collector', 'The liquid leaves through port Frac and is collected in tubes.']]
  };

  /* the way of the buffer through the instrument, stop by stop; seg is the tubing that leads there */
  var TOUR = [
    { id: 'bottle:buffer', lead: 'Everything starts in a bottle on the tray.' },
    { id: 'inletv', seg: ['inA1'], lead: 'Inlet tubing A1 brings the buffer down to the inlet valve.' },
    { id: 'pumpA', seg: ['ivA'], lead: 'From the inlet valve the buffer goes to system pump A.' },
    { id: 'pmon', seg: ['pA'], lead: 'The pump pushes it on to the pressure monitor.' },
    { id: 'mixer', seg: ['pm'], lead: 'Next comes the mixer.' },
    { id: 'inj', seg: ['mx'], lead: 'The mixed buffer enters the injection valve at port SyP. This is where the sample joins the flow.' },
    { id: 'colv', seg: ['ic'], lead: 'From port Col the flow goes up to the column valve.' },
    { id: 'column', seg: ['c1a'], lead: 'Port 1A leads to the top of the column.' },
    { id: 'uv', seg: ['c1b', 'cu'], lead: 'From the column outlet the flow comes back to port 1B, and from the column valve it goes to the UV monitor.' },
    { id: 'cond', seg: ['uc'], lead: 'After the UV monitor comes the conductivity monitor.' },
    { id: 'restrictor', seg: ['cr'], lead: 'Then the flow restrictor.' },
    { id: 'outv', seg: ['ro'], lead: 'The outlet valve decides where the liquid ends up.' },
    { id: 'collector', seg: ['of'], lead: 'With the outlet valve on Frac, the liquid goes into the tubes of the fraction collector.' }
  ];

  /* the look inside the column: three steps for each kind of column. legend: key in COLOUR of inside.js, name */
  var INSIDE = {
    affinity: { name: 'Affinity', title: 'Inside an affinity column', legend: [['target', 'Your protein, with its tag'], ['other', 'Other proteins'], ['biotin', 'Biotin']], steps: [
      ['The sample goes on', 'The sample flows down between the beads of resin. Your protein has a tag, and the tag holds on to the beads. The other proteins have no tag, so they flow straight through. The UV monitor sees them leave: this is the flow-through.'],
      ['Wash', 'Now only binding buffer flows. It rinses out the other proteins that are still between the beads. Your protein stays where it is. The UV curve goes back down when they are gone.'],
      ['Elute', 'The elution buffer brings biotin. Biotin takes the place of the tag on the beads, so your protein lets go. It leaves together, in a small volume. That is the peak you collect.']
    ] },
    sec: { name: 'Size exclusion', title: 'Inside a size exclusion column', legend: [['large', 'Large proteins'], ['small', 'Small proteins']], steps: [
      ['The sample goes on', 'A small volume of sample goes on as a thin band. Nothing holds on to these beads. They have pores instead, tiny holes that small proteins fit into.'],
      ['They separate', 'Large proteins do not fit into the pores. They go around the beads, which is the short way. Small ones wander in and out of the beads, and that takes them longer.'],
      ['They come out', 'The large proteins leave first and make the first peak. The small ones come later and make the second.']
    ] }
  };

  var SOURCES = [
    { title: 'ÄKTA pure User Manual (Cytiva, 29119969)', url: 'https://ueb1.sci.muni.cz/ofiz/wp-content/uploads/2023/09/16308_10061.pdf' },
    { title: 'StrepTrap XT, 1 mL and 5 mL, Instructions for Use (Cytiva, 29401328 AC)', url: 'https://cdn.cytivalifesciences.com/api/public/content/digi-32763-pdf' }
  ];
  root.Words = { PARTS: PARTS, POSITIONS: POSITIONS, TOUR: TOUR, INSIDE: INSIDE, SOURCES: SOURCES };
})(typeof self !== 'undefined' ? self : this);

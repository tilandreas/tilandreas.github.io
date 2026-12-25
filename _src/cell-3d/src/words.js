/* The cell in 3D: the words. For each part its name and one short sentence on what it does; the model should do the rest.
   General textbook cell biology, without numbers. The order here is the order of the list. No page access. */
(function (root) {
  'use strict';
  var WORDS = {
    nucleus: { name: 'Nucleus', text: 'Keeps the DNA, where genes are copied into RNA.' },
    chromatin: { name: 'Chromatin', text: 'DNA wound around proteins, so that it fits in the nucleus.' },
    nucleolus: { name: 'Nucleolus', text: 'Makes the parts of ribosomes.' },
    pore: { name: 'Nuclear pores', text: 'Gates that control what goes in and out of the nucleus.' },
    rer: { name: 'Rough endoplasmic reticulum', text: 'Makes and folds proteins for export and for membranes.' },
    ser: { name: 'Smooth endoplasmic reticulum', text: 'Makes lipids and stores calcium.' },
    ribosome: { name: 'Free ribosomes', text: 'Read messenger RNA and build proteins.' },
    golgi: { name: 'Golgi apparatus', text: 'Modifies proteins, sorts them and sends them on.' },
    vesicle: { name: 'Transport vesicles', text: 'Carry cargo from one membrane to another.' },
    mito: { name: 'Mitochondria', text: 'Turn the energy in food into ATP.' },
    lysosome: { name: 'Lysosomes', text: 'Break down worn-out parts, so they can be used again.' },
    peroxisome: { name: 'Peroxisomes', text: 'Break down certain fatty acids.' },
    endosome: { name: 'Endosomes', text: 'Sort what the cell takes in.' },
    lipid: { name: 'Lipid droplets', text: 'Store fat.' },
    membrane: { name: 'Plasma membrane', text: 'The border of the cell. It controls what passes.' },
    centrosome: { name: 'Centrosome', text: 'The starting point of the microtubules.' },
    microtubule: { name: 'Microtubules', text: 'Roads for the transport of vesicles and organelles.' },
    actin: { name: 'Actin filaments', text: 'Give the cell its shape and let it move.' },
    filament: { name: 'Intermediate filaments', text: 'Make the cell strong against pulling.' },
    cytosol: { name: 'Cytosol', text: 'The crowded fluid between the organelles.' }
  };
  var NOTE = 'A typical animal cell. Small things are drawn much too large, and colours, shapes and numbers are illustrative. The texts are general textbook knowledge; sources will be added. The films are simplified: in a cell, for example, much of the RNA is processed while it is still being copied, and a protein starts to fold on its way into the ER.';
  root.Words = { WORDS: WORDS, NOTE: NOTE };
})(typeof self !== 'undefined' ? self : this);

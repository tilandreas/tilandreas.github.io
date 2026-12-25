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
  var NOTE = 'A typical animal cell. Small things are drawn much too large, and colours, shapes and numbers are illustrative. The films are simplified: in a cell, for example, much of the RNA is processed while it is still being copied. The texts behind “Read more” name their sources. The other texts are general textbook knowledge; their sources will be added.';
  /* the papers behind "Read more" in the films */
  var SOURCES = {
    warner: ['Warner, Knopf and Rich, PNAS 1963', '10.1073/pnas.49.1.122'],
    bergman: ['Bergman and Kuehl, J. Supramol. Struct. 1979', '10.1002/jss.400110103'],
    chen: ['Chen et al., PNAS 1995', '10.1073/pnas.92.14.6229'],
    zhao: ['Zhao et al., Genome Biology 2021', '10.1186/s13059-020-02256-0'],
    bertolini: ['Bertolini et al., Science 2021', '10.1126/science.abc7151'],
    gemmer: ['Gemmer et al., Nature 2023', '10.1038/s41586-022-05638-5'],
    wruck: ['Wruck et al., Nature Communications 2025', '10.1038/s41467-025-61500-y'],
    mitsikosta: ['Mitsikosta et al., Nature Communications 2026', '10.1038/s41467-026-78090-y']
  };
  root.Words = { WORDS: WORDS, NOTE: NOTE, SOURCES: SOURCES };
})(typeof self !== 'undefined' ? self : this);

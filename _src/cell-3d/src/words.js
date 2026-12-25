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
    membrane: { name: 'Plasma membrane', text: 'The border of the cell. Proteins leave here, or stay and work.' },
    centrosome: { name: 'Centrosome', text: 'The starting point of the microtubules.' },
    microtubule: { name: 'Microtubules', text: 'Roads for the transport of vesicles and organelles.' },
    actin: { name: 'Actin filaments', text: 'Give the cell its shape and let it move.' },
    filament: { name: 'Intermediate filaments', text: 'Make the cell strong against pulling.' },
    cytosol: { name: 'Cytosol', text: 'The crowded fluid between the organelles.' }
  };
  var NOTE = 'A typical animal cell. Small things are drawn much too large, and colours, shapes and numbers are illustrative. The films are simplified: in a cell, for example, much of the RNA is processed while it is still being copied. The texts behind “Read more” name their sources. The other texts are general textbook knowledge; their sources will be added.';
  /* the papers behind "Read more" in the films */
  var SOURCES = {
    hirschberg: ['Hirschberg et al., Journal of Cell Biology 1998', '10.1083/jcb.143.6.1485'],
    fourriere: ['Fourriere et al., Journal of Cell Science 2020', '10.1242/jcs.237016'],
    jahn: ['Jahn and Scheller, Nature Reviews Molecular Cell Biology 2006', '10.1038/nrm2002'],
    kelly: ['Kelly, Science 1985', '10.1126/science.2994224'],
    kuliawat: ['Kuliawat and Arvan, Journal of Cell Biology 1994', '10.1083/jcb.126.1.77'],
    schmoranzer: ['Schmoranzer et al., Journal of Cell Science 2003', '10.1242/jcs.00748'],
    staudt: ['Staudt et al., International Journal of Molecular Sciences 2016', '10.3390/ijms18010047'],
    uhlen: ['Uhlén et al., Science Signaling 2019', '10.1126/scisignal.aaz0274'],
    lemmon: ['Lemmon et al., Cold Spring Harbor Perspectives in Biology 2014', '10.1101/cshperspect.a020768'],
    li: ['Li et al., eLife 2022', '10.7554/eLife.81286'],
    reading: ['Reading and Dimmock, Archives of Virology 2007', '10.1007/s00705-006-0923-8'],
    smith: ['Smith et al., PNAS 1993', '10.1073/pnas.90.15.7015'],
    galimidi: ['Galimidi et al., Cell 2015', '10.1016/j.cell.2015.01.016'],
    shoulders: ['Shoulders and Raines, Annual Review of Biochemistry 2009', '10.1146/annurev.biochem.77.032207.120833'],
    kadler: ['Kadler, International Journal of Experimental Pathology 2017', '10.1111/iep.12224'],
    warner: ['Warner, Knopf and Rich, PNAS 1963', '10.1073/pnas.49.1.122'],
    bergman: ['Bergman and Kuehl, J. Supramol. Struct. 1979', '10.1002/jss.400110103'],
    chen: ['Chen et al., PNAS 1995', '10.1073/pnas.92.14.6229'],
    zhao: ['Zhao et al., Genome Biology 2021', '10.1186/s13059-020-02256-0'],
    bertolini: ['Bertolini et al., Science 2021', '10.1126/science.abc7151'],
    gemmer: ['Gemmer et al., Nature 2023', '10.1038/s41586-022-05638-5'],
    wruck: ['Wruck et al., Nature Communications 2025', '10.1038/s41467-025-61500-y'],
    buhr: ['Buhr et al., Molecular Cell 2016', '10.1016/j.molcel.2016.01.008'],
    panasenko: ['Panasenko et al., Nature Structural & Molecular Biology 2019', '10.1038/s41594-018-0179-5'],
    shiber: ['Shiber et al., Nature 2018', '10.1038/s41586-018-0462-y'],
    liutkute: ['Liutkute et al., Biomolecules 2020', '10.3390/biom10010097'],
    robinson: ['Robinson and Bulleid, Cells 2020', '10.3390/cells9091994'],
    zhaov: ['Zhao et al., Biophysical Journal 2020', '10.1016/j.bpj.2020.06.037'],
    cassaignau: ['Cassaignau et al., Nature Chemistry 2021', '10.1038/s41557-021-00796-x'],
    koubek: ['Koubek et al., bioRxiv 2025 (preprint)', '10.1101/2025.11.12.687954'],
    wu: ['Wu et al., PNAS 2026', '10.1073/pnas.2517258123'],
    santos: ['Santos et al., Molecular Cell 2026', '10.1016/j.molcel.2026.02.022'],
    mitsikosta: ['Mitsikosta et al., Nature Communications 2026', '10.1038/s41467-026-78090-y']
  };
  /* after a film: the way on, and the end of the way */
  var ONWARD = 'Do you want to continue on the journey from DNA to protein?', ARRIVED = 'You have followed the whole journey from DNA to protein.';
  root.Words = { ONWARD: ONWARD, ARRIVED: ARRIVED, WORDS: WORDS, NOTE: NOTE, SOURCES: SOURCES };
})(typeof self !== 'undefined' ? self : this);

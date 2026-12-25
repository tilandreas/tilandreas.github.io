/* The cell in 3D: the words. name: what it is called. text: what it does. see: what to look for in the model. know: one thing
   more. General textbook cell biology, without numbers. No page access. */
(function (root) {
  'use strict';
  var WORDS = {
    membrane: { name: 'Plasma membrane', group: 'Border', text: 'The border of the cell. It is a thin double layer of lipids with proteins in it. It keeps the contents in, and its proteins decide what may pass and which signals the cell can hear.',
      see: 'Look at the cut edge. The two rows of beads are the heads of the lipids, which face the water on both sides. Their tails meet in the middle.', know: 'The small folds on the outside are microvilli. They give the cell more surface.' },
    nucleus: { name: 'Nucleus', group: 'Nucleus', text: 'The place where the cell keeps its DNA. Genes are copied into RNA here, and the RNA is made ready before it leaves.',
      see: 'One piece is taken out so that you can look in. The cut edge shows that the envelope is two membranes with a narrow gap between them.', know: 'The outer membrane of the nucleus continues into the endoplasmic reticulum.' },
    pore: { name: 'Nuclear pores', group: 'Nucleus', text: 'The gates of the nucleus. Small molecules drift through. Large ones, such as proteins and messenger RNA, need transport proteins that take them across.',
      see: 'Each ring in the envelope is one pore. A real pore is a large protein complex with eightfold symmetry.' },
    chromatin: { name: 'Chromatin', group: 'Nucleus', text: 'DNA wound around proteins called histones. This packs very long DNA into a small nucleus, and it helps decide which genes can be read.',
      see: 'Every tangle in its own colour is one chromosome. Between cell divisions, each chromosome keeps mostly to a region of its own.', know: 'The well-known X shape only appears when a cell gets ready to divide.' },
    nucleolus: { name: 'Nucleolus', group: 'Nucleus', text: 'The ribosome workshop. Ribosomal RNA is made here and put together with proteins into the two parts of the ribosome.',
      see: 'The dense, round body inside the nucleus. No membrane surrounds it.' },
    rer: { name: 'Rough endoplasmic reticulum', group: 'Making and shipping', text: 'Flat membrane sacs where ribosomes make the proteins that will be sent out of the cell, put into membranes or delivered to certain organelles. The new proteins fold inside the sacs.',
      see: 'The sheets curve around the nucleus. The grains on them are ribosomes, and they are what makes it “rough”.' },
    ser: { name: 'Smooth endoplasmic reticulum', group: 'Making and shipping', text: 'A net of thin tubes without ribosomes. It makes lipids, stores calcium and, in liver cells, helps to break down drugs and other foreign substances.',
      see: 'Follow the tubes. They branch and meet again, and they form one connected space.' },
    golgi: { name: 'Golgi apparatus', group: 'Making and shipping', text: 'The sorting office. Proteins and lipids arrive from the endoplasmic reticulum, are modified on their way through the stack, and leave in vesicles for the right address.',
      see: 'A stack of curved sacs. They change colour from the side where the cargo arrives (cis) to the side where it leaves (trans).' },
    vesicle: { name: 'Transport vesicles', group: 'Making and shipping', text: 'Small membrane bubbles that carry cargo from one place to another. A vesicle buds off from one membrane and fuses with the next.',
      see: 'Some of them travel along the microtubules. In a real cell, motor proteins pull them.' },
    ribosome: { name: 'Free ribosomes', group: 'Making and shipping', text: 'Ribosomes read messenger RNA and build proteins from amino acids. The free ones mostly make proteins that work in the cytosol, the nucleus or the mitochondria.',
      see: 'Some sit together in a small spiral. These are reading the same messenger RNA, the thin thread, one behind the other.', know: 'Free and bound ribosomes are the same machines. The protein being made decides where the ribosome goes.' },
    mito: { name: 'Mitochondria', group: 'Energy and recycling', text: 'They turn the energy in food into ATP, the energy carrier that the cell uses for most of its work.',
      see: 'Some are cut open. The inner membrane is folded into cristae, which make room for more of the proteins that produce ATP.', know: 'Mitochondria have a small amount of DNA of their own.' },
    lysosome: { name: 'Lysosomes', group: 'Energy and recycling', text: 'The recycling stations. Enzymes in an acidic interior break down worn-out cell parts and material taken in from outside. The building blocks can be used again.',
      see: 'You can look through the membrane at material that is being broken down.' },
    peroxisome: { name: 'Peroxisomes', group: 'Energy and recycling', text: 'Small organelles that break down certain fatty acids. This makes hydrogen peroxide, which the enzyme catalase then renders harmless.',
      see: 'Small, round and grainy, with one membrane.' },
    endosome: { name: 'Endosomes', group: 'Energy and recycling', text: 'The reception for what the cell takes in. Here the material is sorted: some goes back to the surface and some goes on to the lysosomes.',
      see: 'The small bubbles inside form when the membrane of the endosome buds inwards.' },
    lipid: { name: 'Lipid droplets', group: 'Energy and recycling', text: 'Stores of fat. The cell uses them for energy or as material for new membranes.',
      see: 'Smooth, shiny balls. They are covered by a single layer of lipids, not by a double membrane.' },
    centrosome: { name: 'Centrosome', group: 'Skeleton and filling', text: 'The main starting point of the microtubules in many animal cells. Before a division it is copied, and the two copies organise the spindle that separates the chromosomes.',
      see: 'Two small barrels, the centrioles, stand at right angles. Each is built from nine groups of three tubes.' },
    microtubule: { name: 'Microtubules', group: 'Skeleton and filling', text: 'Hollow tubes of the protein tubulin. They are the roads of the cell: motor proteins carry vesicles and organelles along them.',
      see: 'They run out from the centrosome towards the border of the cell.' },
    actin: { name: 'Actin filaments', group: 'Skeleton and filling', text: 'Thin threads that give the cell its shape and let it move. They are constantly built up at one end and taken apart at the other.',
      see: 'They form a dense mesh right under the plasma membrane.' },
    filament: { name: 'Intermediate filaments', group: 'Skeleton and filling', text: 'Tough, rope-like threads that help the cell to withstand pulling and pushing.',
      see: 'They run from the surface of the nucleus out into the cell.' },
    cytosol: { name: 'Cytosol', group: 'Skeleton and filling', text: 'The fluid between the organelles. It is water with salts, small molecules and a great many proteins. Much of the chemistry of the cell happens here.',
      see: 'Only a few specks are drawn. A real cell is far more crowded, and you would not be able to see through it.' }
  };
  var NOTE = ['This is a model of a typical animal cell, not of one particular cell type.',
    'Small things are drawn much too large. At true size, ribosomes, pores, membranes and filaments would be too small to see in this view.',
    'The colours are chosen to tell the parts apart. Most organelles have little colour of their own. The shapes, numbers and places are illustrative.',
    'The texts are general textbook knowledge. The sources will be listed here before the page opens to students.'];
  root.Words = { WORDS: WORDS, NOTE: NOTE };
})(typeof self !== 'undefined' ? self : this);

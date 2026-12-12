// Everything you might want to tweak lives here.
export const CONFIG = {
  // The 3 numbers that appear in the dream cloud once the Rubik's cube is solved.
  // Must match the combination of the physical lock.
  code: ['4', '7', '2'],

  // What the rooster says once you are inside his dream, one after another.
  welcome: [
    'Where am I...',
  ],

  // Small labels.
  labels: {
    pageTitle: "Eduardo's Dream", // browser tab title
    goodnight: 'GOOD NIGHT', // the button that sends Eduardo to sleep
    poster: 'NANI?', // the word on the magic poster
  },

  // Small hint lines at the bottom of the screen.
  hints: {
    look: '', // shown when you arrive in the room (empty = no hint)
    cube: '', // shown while holding the cube (empty = no hint)
  },

  // Seconds without any tap before the Rubik's cube starts to glow softly (until it is solved).
  cubeGlowAfter: 7,

  // Seconds without any tap before the objects nobody has picked up yet glow very faintly.
  objectGlowAfter: 15,

  // Said when the cube is solved and the cloud with the code appears.
  cubeSolved: 'Ohhh very impressive',

  // The 3D rooster (made in Blender, sources in assets/rooster/source). With url: null a simple stand-in is used.
  // `rig` (optional) says where the neck bends for nodding off, in model space after scaling
  // the model to 1 unit tall: { neck, band, pivot: [x, y, z], eyes: [[x, y, z], ...] }.
  rooster3d: {
    sitting: {
      url: 'assets/rooster/rooster-sitting.glb',
      asleepUrl: 'assets/rooster/rooster-sitting-asleep.glb', // same model with the eyes shut
      rig: { neck: 0.6, band: 0.05, zGate: [0.1, 0.22], pivot: [0, 0.57, 0.28] },
    },
    standing: {
      url: 'assets/rooster/rooster-standing.glb',
      rig: { neck: 0.66, band: 0.05, zGate: [0.08, 0.2], pivot: [0, 0.63, 0.2] },
    },
  },

  // Optional: up to 3 photos for the frames on the right wall, e.g. ['assets/photo1.jpg'].
  photos: [],

  // Internal render height in pixels. Lower = chunkier, more retro.
  renderHeight: 380,

  // Pseudo-intellectual rooster wisdom. `first` is said on the first pickup,
  // afterwards a random line from `lines` is used.
  objects: {
    rubik: {
      name: "Rubik's Cube",
      first: "Two twists away from perfection...",
      lines: [
        "Every scrambled cube is just a solved cube that forgot who it was.",
        "A cube is just a donut. At least according to some topologists...",
      ],
    },
    guitar: {
      name: "Guitar",
      first: "Whatever this does, it probably doesn't sound as nice as my song at 4AM.",
      lines: [
        "Six strings. Infinite regrets. One slightly out-of-tune G.",
        "A guitar is a box of wood that learned to feel things.",
      ],
    },
    hat: {
      name: "Sombrero vueltiao",
      first: "You do not wear the vueltiao. The vueltiao wears you.",
      lines: [
        "Each braid is a circle. Each circle, a lap around the meaning of life.",
        "Under this brim, even the sun must ask for permission.",
      ],
    },
    magic: {
      name: "Magic tricks",
      first: "Nothing up my sleeve. I am a rooster. I have no sleeves.",
      lines: [
        "The greatest trick the cards ever pulled was letting you believe you chose.",
        "Reality is just a magic trick nobody has figured out yet.",
      ],
    },
    coffee: {
      name: 'AeroPress and grinder',
      first: 'All that to make one coffee??',
      lines: [
        'All that to make one coffee??',
      ],
    },
    brain: {
      name: "Brain model",
      first: "The brain named itself. Think about that. Actually, do not. It will notice.",
      lines: [
        "Eighty-six billion neurons, and still I forget why I walked into rooms.",
        "It weighs about as much as a bag of sugar. Considerably less sweet.",
      ],
    },
  },
};

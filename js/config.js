// Everything you might want to tweak lives here.
export const CONFIG = {
  // The 3 numbers that appear in the dream cloud once the Rubik's cube is solved.
  // Must match the combination of the physical lock.
  code: ['4', '7', '2'],

  // What the rooster says once you are inside his dream, one after another.
  welcome: [
    'Where am I...',
  ],

  // Small hint lines at the bottom of the screen.
  hints: {
    look: 'drag or tilt your phone to look around \u00b7 tap things', // shown when you arrive in the room
    cube: 'tap a face to twist it \u00b7 tap beside it to put it down', // shown while holding the cube
  },

  // Seconds without any tap before the Rubik's cube starts to glow softly (until it is solved).
  cubeGlowAfter: 7,

  // Said when the cube is solved and the cloud with the code appears.
  cubeSolved: 'Order from chaos! Look up. The dream has written something down for you.',
  // Said when picking up the cube again after it is solved.
  cubeSolvedAgain: 'Solved, perfect, and therefore slightly boring. The numbers are in the cloud.',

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
      first: 'Two twists away from perfection. Tap a face to turn it. Which of us is truly unsolved?',
      lines: [
        'Every scrambled cube is just a solved cube that forgot who it was.',
        'Forty-three quintillion possibilities. You only need two of them.',
        'To solve the cube, you must first become the cube. Or tap the right face.',
      ],
    },
    guitar: {
      name: 'Guitar',
      first: 'The music is not in the notes. It is in the silence between your mistakes.',
      lines: [
        'Six strings. Infinite regrets. One slightly out-of-tune G.',
        'Every song is a love letter nobody asked for. Play it anyway.',
        'A guitar is a box of wood that learned to feel things.',
      ],
    },
    hat: {
      name: 'Sombrero vueltiao',
      first: 'A hat is merely a roof that has learned to travel.',
      lines: [
        'Each braid is a circle. Each circle, a lap around the meaning of life.',
        'Under this brim, even the sun must ask for permission.',
        'You do not wear the vueltiao. The vueltiao wears you.',
      ],
    },
    magic: {
      name: 'Magic tricks',
      first: 'The greatest trick the cards ever pulled was letting you believe you chose.',
      lines: [
        'Nothing up my sleeve. I am a rooster. I have no sleeves.',
        'Reality is just a magic trick nobody has figured out yet.',
        'Pick a card. Any card. The card already picked you.',
      ],
    },
    brain: {
      name: 'Brain model',
      first: 'The brain named itself. Think about that. Actually, do not. It will notice.',
      lines: [
        'Eighty-six billion neurons, and still I forget why I walked into rooms.',
        'Every thought you have ever had happened in here. Rent-free.',
        'It weighs about as much as a bag of sugar. Considerably less sweet.',
      ],
    },
  },
};

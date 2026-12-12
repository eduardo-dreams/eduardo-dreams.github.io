// Everything you might want to tweak lives here.
export const CONFIG = {
  // The 3 numbers written on the note hidden under the Rubik's cube.
  // Must match the combination of the physical lock.
  code: ['4', '7', '2'],

  intro: {
    title: 'Shhh...',
    subtitle: 'The rooster is dreaming.',
    button: 'Enter the dream',
  },

  // First thing the rooster says once you are inside the room.
  welcome: 'You wandered into my dream. Your gift is locked... but the answer sleeps somewhere in this room. Touch things.',

  // Optional: replace the procedural placeholder rooster with real pixel art.
  // Put PNGs in assets/ and set the paths, e.g. 'assets/rooster-sleep.png'.
  roosterImages: {
    sleeping: null,
    awake: null,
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
      first: 'Look beneath the puzzle... and the puzzle looks back at you.',
      lines: [
        'Every scrambled cube is just a solved cube that forgot who it was.',
        'Forty-three quintillion possibilities. And still, I choose chaos.',
        'To solve the cube, you must first become the cube. I tried. It hurt.',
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
    // The note with the code, hidden under the cube.
    note: {
      name: 'A note',
      first: 'Numbers hidden under a puzzle. How deliciously on the nose. Remember them.',
      lines: [
        'Three numbers. Remember them. Or do not. I am a rooster, not your mother.',
        'Some secrets want to be found. This one practically begged.',
      ],
    },
  },
};

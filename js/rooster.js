// Placeholder pixel-art rooster, drawn from a character map.
// Replace via CONFIG.roosterImages once real pixel art exists.

const SPRITE = [
  '..............R.R.........',
  '.............RRRRR........',
  '............KRRRRRK.......',
  '...........KWWWWWWWK......',
  '..g........KWWWWWWWWK.....',
  '.gGg......KWWWWWWceWK.....',
  'gGGGg.....KWWWWWWWWWYY....',
  'gG.GGg....KWWWWWWWWKYYYY..',
  'G...GGg...KOWWWWWWRKmmm...',
  'G..g.GGg..KOOWWWWWRR......',
  '...gG.GGgKOOOOWWWWRR......',
  '..gGG..GGKOOOOOWWWK.......',
  '..GG..BBBOOOOOOOWWWK......',
  '.gG..BBBBBBOOOOWWWWWK.....',
  '.G..KbBBBBBBBOWWWWWWK.....',
  '....KbbBBBBBBBWWWWWwK.....',
  '.....KbbBBBBBWWWWWwwK.....',
  '......KbbbBBWWWWWwwK......',
  '.......KKwwwwwwwwKK.......',
  '.........KKKKKKKK.........',
  '..........YK...YK.........',
  '..........Y....Y..........',
  '.........YYY..YYY.........',
];

const PALETTE = {
  K: '#2a1a12',
  R: '#d8322b',
  Y: '#f2b632',
  W: '#f5ead2',
  w: '#cdb98f',
  O: '#e07a22',
  B: '#8a4b22',
  b: '#5a2e14',
  G: '#1f6e5a',
  g: '#123b33',
  e: '#2a1a12',
};

export const ROOSTER_W = SPRITE[0].length;
export const ROOSTER_H = SPRITE.length;

/** Draws the rooster into `canvas` (sized to the sprite, scaled via CSS). */
export function drawRooster(canvas, { awake = false, image = null } = {}) {
  if (image) {
    const img = new Image();
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0);
    };
    img.src = image;
    return;
  }
  canvas.width = ROOSTER_W;
  canvas.height = ROOSTER_H;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, ROOSTER_W, ROOSTER_H);
  SPRITE.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      let color = PALETTE[ch];
      if (ch === 'c') color = awake ? PALETTE.W : PALETTE.K; // closed eye = line
      if (ch === 'm') color = awake ? PALETTE.Y : null;      // open beak when awake
      if (!color) return;
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    });
  });
}

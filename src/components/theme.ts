/** The colours and light of the building: a dark museum, with the galleries lit up. */
export const theme = {
  wall: '#5f5d5e',
  ceiling: '#686667',
  plinth: '#45413e',
  /** Tints the oak floorboards. */
  boards: '#757374',
  galleryFloor: '#6c6864',
  bench: '#a98a68',
  pot: '#8b8580',
  metal: '#c2b097',
  /** Lettering on the walls and plinths. */
  ink: '#fbeed8',
  skylight: '#e6dccb',
  /** Light from all around: from above, from below, and how strong. */
  ambient: ['#f1ece6', '#8f8378', 1] as [string, string, number],
  /** Light from one side, which casts the shadows. */
  sun: { color: '#ffeedb', intensity: 0.55 },
  /** How much the painted arches and galleries glow by themselves. */
  glow: 0.3,
}

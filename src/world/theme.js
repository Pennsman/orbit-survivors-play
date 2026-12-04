// Colours per terrain style, shared by the 3D terrain and the minimap. Pure. Values are sRGB hex.

export const THEMES = {
  craters: {
    regionTints: [0xffffff, 0xcfc6e8, 0xf0dcc8, 0xc4d8e8],
    mountain: { foot: 0x3a3d4c, mid: 0x676c82, top: 0xb4bace },
    ravine: { rim: 0xd9dcf0, wall: 0x4a4356, deep: 0x020207 },
    wall: { base: 0x363a48, mid: 0x7b8196, alt: 0x646a80, top: 0xc4cade }, // old survey bunkers: cold concrete, not sandstone
    river: { surface: 0x2c6fb0, bank: 0x31506b, rim: 0xbfe4ff, glow: false, flow: 0.02 },
    deck: { plank: 0x8a7a66, alt: 0x6d604f, post: 0xd8c9ae },
    pebble: 0x585d73,
    minimap: { ground: '#6b738f', mountain: '#242838', ravine: '#05050a', river: '#2c6fb0', wall: '#c4cade', deck: '#c2a57c' },
  },
  volcanic: {
    regionTints: [0xffffff, 0xe0b8a8, 0xffe3c0, 0xbfa6b0],
    mountain: { foot: 0x2a1512, mid: 0x4a2a24, top: 0x8a6558 },
    ravine: { rim: 0xe09a72, wall: 0x4a2018, deep: 0x050101 },
    wall: { base: 0x17141a, mid: 0x453d48, alt: 0x36303a, top: 0x8f7f8c },
    river: { surface: 0xff6a10, bank: 0x7a2105, rim: 0xffd257, glow: true, flow: 0.06 },
    deck: { plank: 0x5b535c, alt: 0x433d46, post: 0xb8aab5 },
    pebble: 0x4a261d,
    wallHeight: [4.2, 0.8],
    minimap: { ground: '#8c4a32', mountain: '#2b1210', ravine: '#070101', river: '#ff8a1f', wall: '#b9a6b6', deck: '#d8c6bc' },
  },
  ice: {
    regionTints: [0xffffff, 0xb8e0d8, 0xd8ffe8, 0xb4c8f0],
    mountain: { foot: 0x163a48, mid: 0x4f8294, top: 0xeefaff },
    ravine: { rim: 0xbdf4ee, wall: 0x145a78, deep: 0x00080f },
    wall: { base: 0x2c2450, mid: 0x7d5cc0, alt: 0x9a72dc, top: 0xe9c8ff },
    river: { surface: 0xbfe8ff, bank: 0x3d86b8, rim: 0xffffff, glow: false, flow: 0 },
    deck: { plank: 0x7c6a58, alt: 0x605142, post: 0xd8c0a0 },
    pebble: 0x7fb8c0,
    crystals: true,
    wallHeight: [1.5, 0.4],
    minimap: { ground: '#2a746c', mountain: '#0e2c38', ravine: '#010a10', river: '#c8efff', wall: '#c89bff', deck: '#b99a76' },
  },
  industrial: {
    regionTints: [0xffffff, 0xd8c8b0, 0xc0c8c8, 0xe8d8c0],
    mountain: { foot: 0x1f1a16, mid: 0x4a3c30, top: 0x8a7258 },
    ravine: { rim: 0xffc23d, wall: 0x38322c, deep: 0x030201 },
    wall: { base: 0x2a2724, mid: 0x7a6a56, alt: 0x66707a, top: 0xe0a83c },
    river: { surface: 0x4fbf72, bank: 0x1f4a2c, rim: 0xbaffc8, glow: true, flow: 0.04 },
    deck: { plank: 0x6a645c, alt: 0x504b45, post: 0xd8c9ae },
    pebble: 0x46413a,
    minimap: { ground: '#6a655b', mountain: '#241d18', ravine: '#060504', river: '#4fbf72', wall: '#e0a83c', deck: '#b9a98c', belt: '#b9801f' },
  },
};

export function registerTheme(terrain, theme) {
  THEMES[terrain] ??= theme;
}

export const themeFor = (planet) => THEMES[planet.terrain] ?? THEMES.craters;

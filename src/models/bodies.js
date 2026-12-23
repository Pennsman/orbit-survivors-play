// Proportions of the playable characters: joint positions, how each moves, and where its fire and light come from. Pure:
// the sculpts in tools/models are built round the same numbers, so bake again after changing a length.
const FIERCE = { bob: 0.2, roll: 0.05, lean: 0.36, arms: 0.85, squash: 0.45 };

export const BODIES = {
  astronaut: {
    hips: 1.36, thigh: 0.59, shin: 0.59, hipX: 0.165, shoulderX: 0.36, shoulderY: 0.64, neck: 1.05, upper: 0.41, fore: 0.4,
    armOut: 0.22, packY: 0.5, packZ: -0.29, jetX: 0.25, jetY: -0.46, jetZ: -0.12, muzzle: -1.22,
    eyes: [0, 0.12, 0], jaw: [0, -0.02, 0.1], optics: true, gait: FIERCE,
  },
  rabbit: {
    hips: 1.12, thigh: 0.46, shin: 0.5, hipX: 0.18, shoulderX: 0.37, shoulderY: 0.62, neck: 0.95, upper: 0.39, fore: 0.37,
    armOut: 0.17, packY: 0.45, packZ: -0.29, jetX: 0.24, jetY: -0.42, jetZ: -0.07, muzzle: -1.06,
    earSweep: 0.28, // kept high, so they still read from the camera behind
    ears: [0.13, 0.36, -0.06], eyes: [0, 0.16, 0.2], jaw: [0, 0, 0.2], optics: true,
    gait: { bob: 0.3, roll: 0.05, lean: 0.46, arms: 1, squash: 0.6 },
  },
  robot: {
    hips: 1.24, thigh: 0.54, shin: 0.54, hipX: 0.27, shoulderX: 0.68, shoulderY: 0.68, neck: 1.0, upper: 0.43, fore: 0.45,
    armOut: 0.24, packY: 0.52, packZ: -0.4, jetX: 0.34, jetY: -0.5, jetZ: -0.1, muzzle: -1.22,
    eyes: [0, 0.12, 0.25], jaw: [0, -0.05, 0.2], optics: true,
    gait: { bob: 0.15, roll: 0.1, lean: 0.2, arms: 0.7, squash: 0.5 },
  },
  alien: {
    hips: 1.34, thigh: 0.6, shin: 0.58, hipX: 0.13, shoulderX: 0.34, shoulderY: 0.68, neck: 0.97, upper: 0.46, fore: 0.44,
    armOut: 0.2, packY: 0.5, packZ: -0.27, jetX: 0.22, jetY: -0.3, jetZ: 0, muzzle: -1.1,
    eyes: [0, 0.115, 0.18], jaw: [0, -0.02, 0.1],
    gait: { bob: 0.12, roll: 0.06, lean: 0.46, arms: 0.45, trail: 0.75, squash: 0.4 },
  },
  shadok: {
    hips: 1.26, thigh: 0.55, shin: 0.55, hipX: 0.21, shoulderX: 0.58, shoulderY: 0.72, neck: 0.8, upper: 0.55, fore: 0.52,
    armOut: 0.27, packY: 0.55, packZ: -0.3, jetX: 0.3, jetY: -0.4, jetZ: 0, muzzle: -1.0,
    eyes: [0, 0.22, 0.65], jaw: [0, 0.02, 0.36],
    gait: { bob: 0.24, roll: 0.16, lean: 0.52, arms: 1.25, squash: 1.1 },
  },
};

/** Prisoners, one people per planet. `manner` tunes how they move: spring in the step, tempo, how wide they wave. */
const folk = (own) => ({
  hips: 0.84, thigh: 0.36, shin: 0.36, hipX: 0.13, shoulderX: 0.27, shoulderY: 0.46, neck: 0.58, upper: 0.29, fore: 0.27,
  eyes: [0, 0.25, 0.15], jaw: [0, 0.08, 0.12], ears: [0.15, 0.3, 0], manner: { bounce: 1, tempo: 1, wide: 1 }, ...own,
});
export const FOLK = {
  'pale-reach': folk({ shoulderX: 0.31, hipX: 0.15, manner: { bounce: 1.5, tempo: 0.75, wide: 1 } }),
  'cinder-maw': folk({ hips: 0.66, thigh: 0.26, shin: 0.26, hipX: 0.2, shoulderX: 0.42, shoulderY: 0.5, neck: 0.56, upper: 0.33, fore: 0.32, manner: { bounce: 0.6, tempo: 0.8, wide: 0.9 } }),
  'glass-hollow': folk({ hips: 1.06, thigh: 0.48, shin: 0.46, hipX: 0.1, shoulderX: 0.23, shoulderY: 0.52, neck: 0.66, upper: 0.36, fore: 0.35, manner: { bounce: 0.6, tempo: 0.85, wide: 1.1 } }),
  'iron-works': folk({ hips: 0.74, thigh: 0.3, shin: 0.3, hipX: 0.18, shoulderX: 0.4, shoulderY: 0.52, neck: 0.72, upper: 0.32, fore: 0.32, manner: { bounce: 0.5, tempo: 1, wide: 1, stiff: true } }),
  'verdant-deep': folk({ hips: 0.66, thigh: 0.27, shin: 0.26, hipX: 0.12, shoulderX: 0.24, shoulderY: 0.42, neck: 0.54, manner: { bounce: 1.3, tempo: 1.1, wide: 1.1 } }),
  'tidal-shelf': folk({ hips: 0.86, shoulderX: 0.25, ears: [0.17, 0.25, 0], tail: [0.02, -0.12], manner: { bounce: 0.9, tempo: 1, wide: 1.2 } }),
  'dune-sea': folk({ hips: 0.92, thigh: 0.4, shin: 0.4, shoulderX: 0.25, manner: { bounce: 0.7, tempo: 0.9, wide: 1 } }),
  'storm-spire': folk({ hips: 0.94, thigh: 0.4, shin: 0.41, hipX: 0.12, shoulderX: 0.24, upper: 0.34, fore: 0.34, tail: [0.04, -0.14], manner: { bounce: 1.3, tempo: 1.25, wide: 1.5 } }),
  'brood-hollow': folk({ hips: 0.8, hipX: 0.15, shoulderX: 0.28, neck: 0.52, ears: [0.08, 0.36, 0.08], tail: [0.1, -0.14], manner: { bounce: 0.7, tempo: 1.4, wide: 0.9 } }),
  'neon-circuit': folk({ hips: 1.0, thigh: 0.45, shin: 0.43, hipX: 0.11, shoulderX: 0.25, shoulderY: 0.5, neck: 0.64, upper: 0.33, fore: 0.31, manner: { bounce: 0.8, tempo: 1.2, wide: 1 } }),
  'wreck-yard': folk({ hips: 0.62, thigh: 0.25, shin: 0.25, hipX: 0.14, shoulderX: 0.24, shoulderY: 0.4, neck: 0.46, upper: 0.3, fore: 0.3, ears: [0.2, 0.26, -0.02], manner: { bounce: 1.4, tempo: 1.4, wide: 1.2 } }),
  'corona-forge': folk({ hips: 0.68, thigh: 0.27, shin: 0.27, hipX: 0.18, shoulderX: 0.38, shoulderY: 0.5, neck: 0.6, upper: 0.31, fore: 0.31, manner: { bounce: 0.6, tempo: 0.85, wide: 0.9 } }),
};

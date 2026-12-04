// Where the sky model of the station sits on screen. Pure.
export const MODEL_ASPECT = 0.55; // height / width of the sky model's screen box

/**
 * Screen box (CSS px, centre and size) of the orbiting station: in the sky strip above the
 * default view's horizon, clear of the HUD (top left) and View toolbar (top right).
 */
export function skyBox(width, height) {
  const portrait = height > width;
  const boxWidth = Math.min(width * 0.3, height * (portrait ? 0.24 : 0.38));
  return {
    x: width * (portrait ? 0.63 : 0.52),
    y: height * (portrait ? 0.165 : 0.11),
    width: boxWidth,
    height: boxWidth * MODEL_ASPECT,
  };
}

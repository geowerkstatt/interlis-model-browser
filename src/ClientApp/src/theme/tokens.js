/**
 * The design tokens of the Figma "Brand" variables, in the values Figma states them in. Names follow the Figma
 * variables (color/text/muted becomes color.text.muted). theme.js builds the MUI theme from these alone, so a change of
 * the design starts here.
 *
 * Accessibility constraints the values were chosen for (WCAG 2.2 AA):
 * - text.subtle is the lightest color allowed for text.
 * - border.strong is the outline of controls (inputs, checkboxes, segmented control), at least 3:1 on white and canvas.
 * - border.default is too light for controls: use it for decorative dividers and card borders only.
 * - code.dark holds the colors of the model preview's dark code area: each text color reaches at least 5.6:1 on
 *   code.dark.background, the line numbers being the lowest.
 */

export const color = {
  brand: {
    navy: "#004489",
    red: "#DA2520",
  },
  primary: {
    default: "#004489",
    subtle: "#E8EEF5",
    // Behind matched text, such as the typed part of a search suggestion. Navy on it is 6.7:1, and it still shows on
    // primary.subtle, the background of a focused suggestion.
    highlight: "#C9DAEE",
  },
  text: {
    default: "#0F2238",
    muted: "#46576B",
    subtle: "#5E6E80",
    inverse: "#FFFFFF",
  },
  surface: {
    default: "#FFFFFF",
    canvas: "#F6F9FC",
  },
  border: {
    default: "#D6DFE8",
    strong: "#7F90A3",
  },
  overlay: {
    inverseSubtle: "#FFFFFF24",
    inverseDivider: "#FFFFFF47",
  },
  elevation: {
    tint: "#0044891F",
  },
  grid: {
    line: "#00448917",
    marker: "#00448973",
  },
  code: {
    dark: {
      background: "#002247",
      text: "#E6EDF5",
      lineNumber: "#8A9BB0",
      keyword: "#8CBDF2",
      type: "#5CC8CF",
      string: "#E8B36A",
      number: "#E08BC4",
      comment: "#9AA8B8",
    },
  },
};

/** Spacing steps in px; space[3] is space/3. The theme's spacing unit is 4 px, so sx={{ p: 3 }} equals space/3. */
export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
};

/** Corner radii in px. */
export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
};

/** Box shadows as CSS values. */
export const elevation = {
  tile: "0 1px 2px #0F223829",
  search: `0 1px 2px #0F22380F, 0 12px 32px -4px ${color.elevation.tint}`,
  popover: "0 4px 8px -2px #0F223814, 0 16px 32px -4px #0F223829",
};

export const fontFamily = {
  sans: '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
};

/**
 * The text styles. size and lineHeight are px; letterSpacing is a percentage of the font size, as Figma states it
 * (Label/S 0.5 is 0.065 px at 13 px).
 */
export const type = {
  displayL: { family: "sans", weight: 600, size: 52, lineHeight: 60, letterSpacing: -2 },
  titleL: { family: "sans", weight: 600, size: 28, lineHeight: 36, letterSpacing: -1 },
  titleM: { family: "sans", weight: 600, size: 16, lineHeight: 24, letterSpacing: 0 },
  titleApp: { family: "sans", weight: 600, size: 18, lineHeight: 24, letterSpacing: -0.5 },
  bodyL: { family: "sans", weight: 400, size: 18, lineHeight: 28, letterSpacing: 0 },
  bodyS: { family: "sans", weight: 400, size: 14, lineHeight: 20, letterSpacing: 0 },
  inputL: { family: "sans", weight: 400, size: 18, lineHeight: 24, letterSpacing: 0 },
  labelM: { family: "sans", weight: 500, size: 15, lineHeight: 20, letterSpacing: 0 },
  labelS: { family: "sans", weight: 500, size: 13, lineHeight: 16, letterSpacing: 0.5 },
  monoXL: { family: "mono", weight: 600, size: 30, lineHeight: 38, letterSpacing: -1 },
  monoL: { family: "mono", weight: 600, size: 17, lineHeight: 24, letterSpacing: 0 },
  monoM: { family: "mono", weight: 500, size: 13, lineHeight: 20, letterSpacing: 0 },
  monoS: { family: "mono", weight: 400, size: 12, lineHeight: 16, letterSpacing: 0 },
  code: { family: "mono", weight: 400, size: 13, lineHeight: 22, letterSpacing: 0 },
};

/** Transitions of the switch from the home page to the results and back; durations and delays in ms. */
export const motion = {
  fadeOut: { duration: 450, easing: "ease-out", delay: 0 },
  move: { duration: 1200, easing: "cubic-bezier(0.45, 0, 0.2, 1)", delay: 0 },
  fadeIn: { duration: 800, easing: "ease-out", delay: 400 },
};

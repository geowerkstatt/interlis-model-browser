import { createTheme } from "@mui/material/styles";
import { color, elevation, fontFamily, motion, radius, space, type } from "./tokens";

/**
 * The app's MUI theme, built from the Figma tokens alone. Screens compose MUI components and read tokens through the
 * theme instead of styling them themselves:
 * - MUI's typography variants carry the Figma text styles: h1 the hero title, h2 to h4 page titles, h5 section titles,
 *   h6 the app name, subtitle1 lead text, body1 and body2 body text, button, caption and overline labels. monoXL, monoL,
 *   monoM, monoS and code add the monospace styles for model names and model files.
 * - The spacing unit is 4 px, so sx={{ p: 3 }} is 12 px.
 * - Palette paths reach every color token in sx (color: "text.subtle", borderColor: "border.strong",
 *   bgcolor: "surface.canvas", bgcolor: "primary.subtle").
 * - theme.elevation holds the shadows, theme.motion the transitions of the search animation, theme.stickySearch the
 *   size of the search band on the results page and the windows it sticks in.
 * - Buttons: contained is the primary action (size="large" in the search field), outlined the secondary one, text the
 *   quiet one, color="inverse" for buttons and icon buttons on the navy app bar. <Select variant="standard"
 *   color="inverse" disableUnderline> is the language pill on the app bar.
 * - <Autocomplete size="large"> is the search field with its suggestions; its buttons go into the input's end
 *   adornment.
 * - Chips: filled for model tags, outlined for clickable model names, color="primary" for the schema language.
 * - ToggleButtonGroup is the segmented control of the result views. An outlined button with aria-expanded="true" shows
 *   the panel it opens as open.
 * - <Card variant="result"> is a result card: CardHeader, CardContent as a <dl> of facts and CardActions in a footer.
 *   The link in it marked data-card-link opens the whole card. <Card variant="panel"> is a panel with a CardHeader.
 */
export function createAppTheme(...localeBundles) {
  return createTheme(themeOptions, ...localeBundles);
}

const rootFontSize = 16;
const px = (value) => `${value}px`;

/** A Figma text style as CSS. Sizes are rem so text follows the reader's font size setting. */
function textStyle({ family, weight, size, lineHeight, letterSpacing }) {
  return {
    fontFamily: fontFamily[family],
    fontWeight: weight,
    fontSize: `${size / rootFontSize}rem`,
    lineHeight: lineHeight / size,
    letterSpacing: `${letterSpacing / 100}em`,
  };
}

const text = Object.fromEntries(Object.entries(type).map(([name, style]) => [name, textStyle(style)]));

// The 2 px navy ring MUI draws on keyboard focus of every control; also used for plain links.
const focusRing = {
  outlineStyle: "solid",
  outlineColor: color.primary.default,
  outlineWidth: 2,
  outlineOffset: 2,
};

// Figma sizes of the components below, in px.
const control = { height: 40, smallHeight: 32, largeHeight: 48 };
const iconButton = {
  default: { size: 36, icon: 20 },
  inverse: { size: 40, icon: 22 },
};
const selectIcon = 20;
const checkbox = { icon: 24, box: 18, target: 32, labelGap: 10 };
const checkboxPadding = (checkbox.target - checkbox.icon) / 2;
const checkboxBoxInset = checkboxPadding + (checkbox.icon - checkbox.box) / 2;
const inputLineHeight = type.bodyS.lineHeight;
const inputPaddingBlock = (control.height - inputLineHeight) / 2;
const smallInputPaddingBlock = (control.smallHeight - inputLineHeight) / 2;
const buttonIcon = 20;
// The search field, <Autocomplete size="large">, and its list of suggestions.
const searchField = { height: 64, gap: space[3], icon: 24, clearButton: 40, listGap: 6, listPadding: 6 };
const suggestion = { paddingBlock: 10, paddingInline: 14 };

// The band that holds the search field on the results page (SearchBand). It sticks to the top only in windows at least
// 500 px tall, so it never takes more than a fifth of the screen: landscape phones, high zoom and short iframes scroll
// it away with the page. When stuck, `gap` separates the field from the band's edges; `height` is the stuck band's.
const stickySearchGap = { xs: space[3], sm: space[4] };
const stickySearch = {
  media: "@media (min-height: 500px)",
  gap: stickySearchGap,
  height: { xs: searchField.height + 2 * stickySearchGap.xs, sm: searchField.height + 2 * stickySearchGap.sm },
};

// The result card (Card variant="result"): its padding, 16 px all round on phones, the gap between header, facts and
// footer, and the widths of the four fact columns once they sit in one row.
const resultCard = {
  padding: `${px(space[5])} ${px(space[6])} ${px(space[4])}`,
  phonePadding: space[4],
  gap: space[4],
  factColumns: "minmax(0, 1fr) 120px 300px 140px",
  factGap: space[6],
  footerGap: space[3],
};
// The filter panel (Card variant="panel").
const panel = { padding: space[6], gap: space[6], phonePadding: space[4] };

// MUI's breakpoints.down("sm"): phones, where the hero title shrinks to fit.
const smallScreen = "@media (max-width: 599.95px)";
const smallDisplay = { size: 34, lineHeight: 40 };

// Paper elevations 1 to 7 are tiles (cards, panels), 8 and above float (menus, popovers, dialogs).
const shadows = ["none", ...Array(7).fill(elevation.tile), ...Array(17).fill(elevation.popover)];

const themeOptions = {
  palette: {
    mode: "light",
    primary: {
      main: color.primary.default,
      contrastText: color.text.inverse,
      subtle: color.primary.subtle,
    },
    secondary: {
      main: color.text.muted,
      contrastText: color.text.inverse,
    },
    error: {
      main: color.brand.red,
      contrastText: color.text.inverse,
    },
    // Content on navy surfaces such as the app bar: <Button color="inverse">, <IconButton color="inverse">.
    inverse: {
      main: color.text.inverse,
      light: color.text.inverse,
      dark: color.text.inverse,
      contrastText: color.primary.default,
    },
    text: {
      primary: color.text.default,
      secondary: color.text.muted,
      subtle: color.text.subtle,
      disabled: color.border.strong,
    },
    background: {
      default: color.surface.canvas,
      paper: color.surface.default,
    },
    divider: color.border.default,
    surface: { ...color.surface },
    border: { ...color.border },
    overlay: { ...color.overlay },
    grid: { ...color.grid },
    action: {
      active: color.text.muted,
      hover: color.surface.canvas,
      selected: color.primary.subtle,
      focus: color.primary.subtle,
      disabled: color.border.strong,
      disabledBackground: color.border.default,
    },
    DataGrid: {
      bg: color.surface.default,
      headerBg: color.surface.canvas,
      pinnedBg: color.surface.default,
    },
  },
  typography: {
    fontFamily: fontFamily.sans,
    fontWeightLight: 400,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    fontWeightBold: 600,
    h1: {
      ...text.displayL,
      [smallScreen]: {
        fontSize: `${smallDisplay.size / rootFontSize}rem`,
        lineHeight: smallDisplay.lineHeight / smallDisplay.size,
      },
    },
    h2: text.titleL,
    h3: text.titleL,
    h4: text.titleL,
    h5: text.titleM,
    h6: text.titleApp,
    subtitle1: text.bodyL,
    subtitle2: text.labelS,
    body1: text.bodyS,
    body2: text.bodyS,
    button: { ...text.labelM, textTransform: "none" },
    caption: text.labelS,
    overline: { ...text.labelS, textTransform: "uppercase" },
    // MUI has no monospace variants. These render as <span> unless the Typography gets a component.
    monoXL: text.monoXL,
    monoL: text.monoL,
    monoM: text.monoM,
    monoS: text.monoS,
    code: text.code,
  },
  spacing: space[1],
  shape: { borderRadius: radius.sm },
  shadows,
  focusVisible: focusRing,
  elevation: { ...elevation },
  // MUI's own transitions end at once for readers who ask the system for reduced motion, as the search animation does.
  motion: { ...motion, reducedMotion: "system" },
  stickySearch,
  components: {
    MuiCssBaseline: {
      // Links take the focus ring MUI resolves for its controls, so on the navy app bar the app name link shows the
      // light ring the AppBar gives the controls on it.
      styleOverrides: (theme) => ({
        a: { color: color.primary.default },
        "a:focus-visible": { ...theme.focusVisible, borderRadius: radius.xs },
        "code, kbd, pre, samp": { fontFamily: fontFamily.mono },
        // The results page keeps room for the scrollbar from the moment it shows, so results that arrive later and
        // make the page scroll never narrow it. Content that keyboard focus scrolls into view stops below the
        // search band instead of under it.
        "html:has([data-sticky-search])": {
          scrollbarGutter: "stable",
          [stickySearch.media]: {
            scrollPaddingTop: stickySearch.height.xs + space[2],
            [theme.breakpoints.up("sm")]: { scrollPaddingTop: stickySearch.height.sm + space[2] },
          },
        },
      }),
    },
    // The design is flat: states show through color, keyboard focus through the theme's focus ring.
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
    },

    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          minHeight: control.height,
          padding: `${px(space[2])} ${px(space[3])}`,
          borderRadius: radius.sm,
          variants: [
            {
              props: { size: "small" },
              style: { minHeight: control.smallHeight, padding: `${px(space[1])} ${px(space[2])}` },
            },
            {
              props: { size: "large" },
              style: {
                minHeight: control.largeHeight,
                padding: `${px(space[2])} ${px(space[5])}`,
                borderRadius: radius.md,
                "& .MuiButton-endIcon": { marginRight: 0, "& > *:nth-of-type(1)": { fontSize: buttonIcon } },
              },
            },
            {
              props: { variant: "outlined", color: "primary" },
              style: {
                color: color.text.default,
                backgroundColor: color.surface.default,
                borderColor: color.border.strong,
                "&:hover": { backgroundColor: color.surface.canvas, borderColor: color.text.muted },
                // A button that opens a panel, such as the result filter, while the panel is open.
                '&[aria-expanded="true"], &[aria-expanded="true"]:hover': {
                  color: color.primary.default,
                  backgroundColor: color.primary.subtle,
                  borderColor: color.primary.default,
                },
              },
            },
            {
              props: { variant: "text", color: "primary" },
              style: { "&:hover": { backgroundColor: color.primary.subtle } },
            },
            {
              props: { variant: "text", color: "inverse" },
              style: { "&:hover": { backgroundColor: color.overlay.inverseSubtle } },
            },
          ],
        },
        // The leading icon sits at the button's padding, 8 px before the label.
        startIcon: {
          variants: [{ props: { size: "medium" }, style: { marginLeft: 0 } }],
        },
      },
    },
    MuiButtonGroup: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          variants: [
            {
              props: { variant: "outlined", color: "primary" },
              style: { "& .MuiButtonGroup-grouped": { borderColor: color.border.strong } },
            },
          ],
        },
      },
    },

    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: radius.sm,
          variants: [
            {
              props: { size: "medium" },
              style: {
                padding: (iconButton.default.size - iconButton.default.icon) / 2,
                "& .MuiSvgIcon-root": { fontSize: iconButton.default.icon },
              },
            },
            {
              props: { color: "default" },
              style: { "&:hover": { backgroundColor: color.primary.subtle } },
            },
            {
              props: { color: "inverse" },
              style: {
                padding: (iconButton.inverse.size - iconButton.inverse.icon) / 2,
                "& .MuiSvgIcon-root": { fontSize: iconButton.inverse.icon },
                "&:hover": { backgroundColor: color.overlay.inverseSubtle },
              },
            },
          ],
        },
      },
    },

    // Flat, as the design has no shadow under the bar. MUI's AppBar already draws a canvas halo around the focus ring of
    // its controls, so the navy ring shows on navy.
    MuiAppBar: {
      defaultProps: { elevation: 0 },
    },

    // The language pill on the app bar: <Select variant="standard" color="inverse" disableUnderline />. Its focus ring
    // sits outside the pill like on the other app bar controls and shows on keyboard focus only, as on buttons.
    MuiInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          variants: [
            {
              props: { color: "inverse" },
              style: {
                ...text.labelM,
                paddingLeft: space[3],
                paddingRight: space[2],
                color: color.text.inverse,
                backgroundColor: color.overlay.inverseSubtle,
                borderRadius: radius.sm,
                "&.Mui-focused": { outlineColor: "transparent", boxShadow: "none" },
                "&:has(:focus-visible)": theme.focusVisible,
                "& .MuiInputBase-input.MuiSelect-select": {
                  minHeight: 0,
                  paddingTop: space[1],
                  paddingBottom: space[1],
                  paddingLeft: 0,
                },
                "& .MuiSelect-icon": {
                  top: `calc(50% - ${px(selectIcon / 2)})`,
                  right: space[2],
                  fontSize: selectIcon,
                  color: color.text.inverse,
                },
              },
            },
          ],
        }),
      },
    },

    MuiChip: {
      styleOverrides: {
        root: {
          variants: [
            // Model tags.
            {
              props: { variant: "filled" },
              style: {
                ...text.monoS,
                height: "auto",
                color: color.text.muted,
                backgroundColor: color.surface.canvas,
                border: `1px solid ${color.border.default}`,
                borderRadius: radius.full,
                "& .MuiChip-deleteIcon": {
                  fontSize: 16,
                  margin: `0 ${px(space[1])} 0 -${px(space[1])}`,
                  color: color.text.muted,
                  "&:hover": { color: color.text.default },
                },
              },
            },
            // The schema language of a model: <Chip color="primary" />.
            {
              props: { variant: "filled", color: "primary" },
              style: {
                ...text.labelS,
                color: color.primary.default,
                backgroundColor: color.primary.subtle,
                border: 0,
                borderRadius: radius.sm,
              },
            },
            // Clickable model names, such as the example searches and referenced models.
            {
              props: { variant: "outlined" },
              style: {
                ...text.monoM,
                height: 32,
                color: color.text.muted,
                backgroundColor: color.surface.default,
                borderColor: color.border.default,
                borderRadius: radius.full,
                "&.MuiChip-clickable:hover": {
                  backgroundColor: color.surface.canvas,
                  borderColor: color.border.strong,
                },
              },
            },
          ],
        },
        label: {
          variants: [
            { props: { variant: "filled" }, style: { padding: `2px ${px(space[2])}` } },
            { props: { variant: "filled", color: "primary" }, style: { padding: `3px ${px(space[2])}` } },
            { props: { variant: "outlined" }, style: { padding: `0 ${px(space[3])}` } },
          ],
        },
      },
    },

    // MUI's checkbox icons draw the 18 px box inside 24 px; the outline takes border/strong, checked boxes navy.
    MuiCheckbox: {
      styleOverrides: {
        root: {
          padding: checkboxPadding,
          color: color.border.strong,
          "&:hover:not(.Mui-disabled)": { color: color.primary.default },
        },
      },
    },
    MuiFormControlLabel: {
      styleOverrides: {
        root: {
          // Aligns the box, not its touch target, with the text above and sets the Figma gap to the label.
          "&:has(> .MuiCheckbox-root)": {
            marginLeft: -checkboxBoxInset,
            "& .MuiFormControlLabel-label": { paddingLeft: checkbox.labelGap - checkboxBoxInset },
          },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        // MUI's translucent tracks fall below 3:1 against white; these use border/strong and navy.
        track: { backgroundColor: color.border.strong, opacity: 1 },
        switchBase: {
          "&.Mui-checked": { color: color.surface.default },
          "&.Mui-checked + .MuiSwitch-track": { backgroundColor: color.primary.default, opacity: 1 },
        },
      },
    },

    MuiInputBase: {
      styleOverrides: {
        root: { lineHeight: `${inputLineHeight / type.bodyS.size}em` },
        input: {
          height: `${inputLineHeight / type.bodyS.size}em`,
          "&::placeholder": { color: color.text.subtle, opacity: 1 },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.sm,
          backgroundColor: color.surface.default,
          variants: [
            { props: { multiline: true }, style: { paddingTop: inputPaddingBlock, paddingBottom: inputPaddingBlock } },
          ],
        },
        input: {
          paddingTop: inputPaddingBlock,
          paddingBottom: inputPaddingBlock,
          variants: [
            {
              props: { size: "small" },
              style: { paddingTop: smallInputPaddingBlock, paddingBottom: smallInputPaddingBlock },
            },
            { props: { multiline: true }, style: { paddingTop: 0, paddingBottom: 0 } },
          ],
        },
        notchedOutline: { borderColor: color.border.strong },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          // Centers the resting label in the 40 px and 32 px inputs; the shrunk label sits on the outline as before.
          variants: [
            {
              props: { variant: "outlined" },
              style: { transform: `translate(14px, ${px(inputPaddingBlock)}) scale(1)` },
            },
            {
              props: { variant: "outlined", size: "small" },
              style: { transform: `translate(14px, ${px(smallInputPaddingBlock)}) scale(1)` },
            },
            {
              props: ({ variant, ownerState }) => variant === "outlined" && ownerState.shrink,
              style: { transform: "translate(14px, -9px) scale(0.75)" },
            },
          ],
        },
      },
    },
    // size="large" is the search field: 64 px high with the search icon, the text, the clear button and the search
    // button in a row, and its suggestions in a list 6 px below it. It is laid out for freeSolo with disableClearable,
    // that is without MUI's popup and clear icons.
    MuiAutocomplete: {
      styleOverrides: {
        root: {
          "& .MuiOutlinedInput-root": {
            paddingTop: 6,
            paddingBottom: 6,
            "& .MuiAutocomplete-input": { paddingTop: inputPaddingBlock - 6, paddingBottom: inputPaddingBlock - 6 },
          },
          variants: [
            {
              props: { size: "large" },
              style: {
                "& .MuiOutlinedInput-root": {
                  ...text.inputL,
                  minHeight: searchField.height,
                  flexWrap: "nowrap",
                  gap: searchField.gap,
                  padding: `0 ${px(space[2])} 0 ${px(space[5])}`,
                  borderRadius: radius.lg,
                  boxShadow: elevation.search,
                  "& .MuiAutocomplete-input": {
                    height: `${type.inputL.lineHeight / type.inputL.size}em`,
                    padding: 0,
                  },
                  "& .MuiInputAdornment-positionStart": {
                    margin: 0,
                    color: color.text.subtle,
                    "& .MuiSvgIcon-root": { fontSize: searchField.icon },
                  },
                  "&.Mui-focused .MuiInputAdornment-positionStart": { color: color.primary.default },
                  "& .MuiIconButton-root": {
                    padding: (searchField.clearButton - iconButton.default.icon) / 2,
                    color: color.text.subtle,
                  },
                },
              },
            },
          ],
        },
        popper: {
          variants: [
            {
              props: { size: "large" },
              style: {
                '&[data-popper-placement^="bottom"] .MuiAutocomplete-paper': { marginTop: searchField.listGap },
                '&[data-popper-placement^="top"] .MuiAutocomplete-paper': { marginBottom: searchField.listGap },
              },
            },
          ],
        },
        paper: {
          boxShadow: elevation.popover,
          variants: [
            {
              props: { size: "large" },
              style: { border: `1px solid ${color.border.default}`, borderRadius: radius.md },
            },
          ],
        },
        listbox: {
          variants: [
            {
              props: { size: "large" },
              style: {
                padding: searchField.listPadding,
                "& .MuiAutocomplete-option": {
                  ...text.monoM,
                  minHeight: 0,
                  padding: `${px(suggestion.paddingBlock)} ${px(suggestion.paddingInline)}`,
                  color: color.text.default,
                  borderRadius: radius.sm,
                  "&.Mui-focused": { backgroundColor: color.primary.subtle },
                },
                // The part of a suggested name that matches the typed text.
                "& mark": {
                  fontWeight: 600,
                  color: color.primary.default,
                  backgroundColor: "transparent",
                },
              },
            },
          ],
        },
      },
    },
    MuiPickersOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: radius.sm, backgroundColor: color.surface.default },
        notchedOutline: { borderColor: color.border.strong },
        sectionsContainer: {
          paddingTop: inputPaddingBlock,
          paddingBottom: inputPaddingBlock,
          variants: [
            {
              props: { size: "small" },
              style: { paddingTop: smallInputPaddingBlock, paddingBottom: smallInputPaddingBlock },
            },
          ],
        },
      },
    },
    MuiPickersInputBase: {
      styleOverrides: {
        sectionsContainer: {
          lineHeight: `${inputLineHeight / type.bodyS.size}em`,
          // The format shown while the field is empty is a placeholder: text/subtle instead of translucent text.
          variants: [
            {
              props: { isFieldFocused: false, isFieldValueEmpty: true },
              style: { opacity: 1, color: color.text.subtle },
            },
            {
              props: {
                isFieldFocused: false,
                isFieldValueEmpty: true,
                hasStartAdornment: false,
                inputHasLabel: true,
                isLabelShrunk: false,
              },
              style: { opacity: 0 },
            },
          ],
        },
      },
    },

    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          gap: 2,
          padding: space[1],
          backgroundColor: color.surface.canvas,
          border: `1px solid ${color.border.strong}`,
          borderRadius: radius.md,
          "& .MuiToggleButtonGroup-grouped": { margin: 0, border: 0, borderRadius: radius.sm },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          ...text.labelM,
          gap: 6,
          padding: `6px ${px(space[3])}`,
          color: color.text.muted,
          border: 0,
          borderRadius: radius.sm,
          "& .MuiSvgIcon-root": { fontSize: 18 },
          "&:hover": { backgroundColor: color.primary.subtle },
          "&.Mui-selected, &.Mui-selected:hover": {
            color: color.text.inverse,
            backgroundColor: color.primary.default,
            boxShadow: elevation.tile,
          },
        },
      },
    },

    // The items 4 px apart, the first one at the start of the content.
    MuiPagination: {
      styleOverrides: {
        ul: { gap: space[1] },
      },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          ...text.labelM,
          minWidth: iconButton.default.size,
          height: iconButton.default.size,
          margin: 0,
          borderRadius: radius.sm,
          color: color.text.default,
          "&:hover": { backgroundColor: color.primary.subtle },
          "&.Mui-selected, &.Mui-selected:hover": {
            color: color.text.inverse,
            backgroundColor: color.primary.default,
          },
          "& .MuiPaginationItem-icon": { fontSize: iconButton.default.icon, color: color.text.muted },
        },
      },
    },

    MuiLink: {
      styleOverrides: {
        root: { textUnderlineOffset: 2 },
      },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          ...text.labelS,
          padding: `${px(space[1])} ${px(space[2])}`,
          color: color.text.inverse,
          backgroundColor: color.text.default,
          borderRadius: radius.sm,
        },
        arrow: { color: color.text.default },
      },
    },

    MuiCard: {
      styleOverrides: {
        root: ({ theme }) => ({
          border: `1px solid ${color.border.default}`,
          borderRadius: radius.md,
          variants: [
            // A result: a header with the model name, its marks and the schema badge, the facts as a <dl> in
            // CardContent, and a footer of links in CardActions. Without the theme's shadow, as designed.
            {
              props: { variant: "result" },
              style: {
                position: "relative",
                display: "flex",
                flexDirection: "column",
                gap: resultCard.gap,
                padding: resultCard.phonePadding,
                [theme.breakpoints.up("sm")]: { padding: resultCard.padding },
                "& .MuiCardHeader-root": { padding: 0, alignItems: "flex-start", gap: space[3] },
                "& .MuiCardHeader-content": { minWidth: 0 },
                "& .MuiCardHeader-action": { margin: 0 },
                // The facts stack on phones, take two columns on tablets and one row from md on.
                "& .MuiCardContent-root, & .MuiCardContent-root:last-child": {
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr)",
                  gap: `${px(space[3])} ${px(resultCard.factGap)}`,
                  margin: 0,
                  padding: 0,
                  [theme.breakpoints.up("sm")]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
                  [theme.breakpoints.up("md")]: { gridTemplateColumns: resultCard.factColumns },
                  "& dt": { ...text.labelS, marginBottom: 2, color: color.text.subtle },
                  // A long value, such as an issuer's address, wraps anywhere instead of being cut off: the link cover
                  // leaves no way to show a hidden rest on hover.
                  "& dd": { ...text.bodyS, margin: 0, color: color.text.default, overflowWrap: "anywhere" },
                },
                "& .MuiCardActions-root": {
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: `${px(space[2])} ${px(resultCard.footerGap)}`,
                  padding: `${px(space[3])} 0 0`,
                  borderTop: `1px solid ${color.border.default}`,
                },
                // The card's main link covers the whole card, so a click anywhere on it, also with Ctrl or the middle
                // button, is a click on that link, and its focus ring goes round the card. Other links in the card lie
                // above the cover and stay links of their own.
                "&:has([data-card-link])": {
                  "&:hover": { borderColor: color.border.strong },
                  "&:hover [data-card-link]": { textDecoration: "underline" },
                  "&:has([data-card-link]:focus-visible)": theme.focusVisible,
                },
                "& [data-card-link]": {
                  "&::after": { content: '""', position: "absolute", inset: 0 },
                  "&:focus-visible": { outline: "none" },
                },
                "& a:not([data-card-link]), & button": { position: "relative", zIndex: 1 },
              },
            },
            // A panel of controls below a CardHeader with its title and close button.
            {
              props: { variant: "panel" },
              style: {
                display: "flex",
                flexDirection: "column",
                gap: panel.gap,
                padding: panel.phonePadding,
                borderRadius: radius.lg,
                [theme.breakpoints.up("sm")]: { padding: panel.padding },
                "& .MuiCardHeader-root": { padding: 0 },
                "& .MuiCardHeader-action": { margin: 0, alignSelf: "center" },
              },
            },
          ],
        }),
      },
    },
    MuiCardActions: {
      defaultProps: { disableSpacing: true },
    },
    // Placeholders while content loads. They pulse unless the reader asks for reduced motion.
    MuiSkeleton: {
      styleOverrides: {
        root: { backgroundColor: color.border.default },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: radius.md },
      },
    },

    MuiDataGrid: {
      defaultProps: { columnHeaderHeight: 44, rowHeight: 52 },
      styleOverrides: {
        root: {
          // The grid derives these variables from the theme. It keeps the 8 px spacing unit it was designed around, and
          // its lines use border/default instead of a lightened divider. The doubled class outranks the grid's own.
          "&&": {
            "--DataGrid-t-spacing-unit": px(space[2]),
            "--DataGrid-t-color-border-base": color.border.default,
          },
        },
        panel: { "--DataGrid-t-spacing-unit": px(space[2]) },
        columnHeader: { paddingInline: space[4] },
        columnHeaderTitle: { ...text.labelS, color: color.text.muted },
        cell: { paddingInline: space[4] },
        row: { "&:hover": { backgroundColor: color.surface.canvas } },
      },
    },

    // These components space themselves with theme.spacing, designed for an 8 px unit; they keep their size.
    MuiContainer: {
      styleOverrides: {
        root: ({ theme }) => ({
          variants: [
            {
              props: { disableGutters: false },
              style: {
                paddingLeft: space[4],
                paddingRight: space[4],
                [theme.breakpoints.up("sm")]: { paddingLeft: space[6], paddingRight: space[6] },
              },
            },
          ],
        }),
      },
    },
    MuiToolbar: {
      styleOverrides: {
        root: ({ theme }) => ({
          variants: [
            {
              props: { disableGutters: false },
              style: {
                paddingLeft: space[4],
                paddingRight: space[4],
                [theme.breakpoints.up("sm")]: { paddingLeft: space[6], paddingRight: space[6] },
              },
            },
          ],
        }),
      },
    },
    MuiAccordionSummary: {
      styleOverrides: {
        root: { padding: `0 ${px(space[4])}` },
      },
    },
    MuiAccordionDetails: {
      styleOverrides: {
        root: { padding: `${px(space[2])} ${px(space[4])} ${px(space[4])}` },
      },
    },
    MuiTreeItem: {
      styleOverrides: {
        content: {
          gap: space[2],
          padding: `${px(space[1])} ${px(space[2])}`,
          paddingLeft: `calc(${px(space[2])} + var(--TreeView-itemChildrenIndentation) * var(--TreeView-itemDepth))`,
        },
      },
    },
    MuiPickersArrowSwitcher: {
      styleOverrides: {
        spacer: { width: space[6] },
      },
    },
    MuiPickersToolbar: {
      styleOverrides: {
        root: { padding: `${px(space[4])} ${px(space[6])}` },
      },
    },
  },
};

import { Box } from "@mui/material";
import surveyGrid from "../img/survey-grid.svg";

// The size of the drawing in the design, and the ellipse that fades it out towards its edges.
const grid = { width: 1440, height: 788 };
const fade = { radiusX: 720, radiusY: 358.18, centerX: 720, centerY: 415.49 };

/**
 * The decorative survey grid behind the home page: grid lines, survey markers and two coordinate labels, faded out
 * towards the edges. It fills the closest positioned ancestor, the main landmark, keeps the drawing centered on it
 * and lies behind the content. As a background image it stays out of the accessibility tree.
 */
export function SurveyGrid({ ref }) {
  return (
    <Box
      ref={ref}
      sx={(theme) => {
        const canvas = theme.palette.background.default;
        const size = `${grid.width}px ${grid.height}px`;
        return {
          position: "absolute",
          inset: 0,
          zIndex: -1,
          pointerEvents: "none",
          backgroundImage: [
            `radial-gradient(${fade.radiusX}px ${fade.radiusY}px at ${fade.centerX}px ${fade.centerY}px,
              ${theme.alpha(canvas, 0)} 0%, ${theme.alpha(canvas, 0.1)} 62%, ${theme.alpha(canvas, 0.96)} 100%)`,
            `url("${surveyGrid}")`,
          ].join(", "),
          backgroundSize: `${size}, ${size}`,
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        };
      }}
    />
  );
}

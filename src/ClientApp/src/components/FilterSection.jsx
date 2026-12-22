import { Box, ButtonBase, Typography } from "@mui/material";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";

const sectionLayout = { borderTop: 1, borderColor: "border.default" };
const headerLayout = (theme) => ({
  width: "100%",
  justifyContent: "space-between",
  gap: 2,
  py: 3,
  borderRadius: 1,
  font: "inherit",
  color: "text.primary",
  textAlign: "left",
  "&:focus-visible": theme.focusVisible,
});
const chevronLayout = (open) => (theme) => ({
  fontSize: 20,
  color: "text.secondary",
  transform: open ? "rotate(180deg)" : "none",
  transition: theme.transitions.create("transform", { duration: theme.transitions.duration.shortest }),
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
});
const contentLayout = { display: "flex", flexDirection: "column", gap: 2, pb: 4 };

/**
 * A group of the filter that opens and closes with its heading, a button that tells screen readers whether the group is
 * open. A closed group leaves its controls out of the page.
 */
export function FilterSection({ id, title, open, onToggle, children }) {
  const contentId = `${id}-content`;
  return (
    <Box component="section" aria-labelledby={`${id}-title`} sx={sectionLayout}>
      <Typography component="h3" variant="h5">
        <ButtonBase
          id={`${id}-title`}
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          onClick={onToggle}
          sx={headerLayout}
        >
          {title}
          <KeyboardArrowDownRoundedIcon sx={chevronLayout(open)} />
        </ButtonBase>
      </Typography>
      {open && (
        <Box id={contentId} sx={contentLayout}>
          {children}
        </Box>
      )}
    </Box>
  );
}

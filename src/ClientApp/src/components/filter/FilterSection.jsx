import { Box, ButtonBase, Typography } from "@mui/material";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import { useTranslation } from "react-i18next";

const sectionLayout = { borderTop: 1, borderColor: "border.default" };
const headerLayout = (theme) => ({
  width: "100%",
  gap: 2,
  py: 3,
  borderRadius: 1,
  font: "inherit",
  color: "text.primary",
  textAlign: "left",
  "&:focus-visible": theme.focusVisible,
});
// The number of selected values: white on navy, a pill 20 px high.
const badgeLayout = {
  minWidth: 20,
  height: 20,
  px: 1.5,
  borderRadius: 999,
  bgcolor: "primary.main",
  color: "primary.contrastText",
  typography: "caption",
  lineHeight: "20px",
  textAlign: "center",
};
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
 * open. A badge in the heading shows how many values the group selects, also while it is closed, and the heading's
 * name tells it to screen readers. A closed group leaves its controls out of the page.
 */
export function FilterSection({ id, title, selectedCount, open, onToggle, children }) {
  const { t } = useTranslation("common");
  const contentId = `${id}-content`;
  return (
    <Box component="section" aria-labelledby={`${id}-title`} sx={sectionLayout}>
      <Typography component="h3" variant="h5">
        <ButtonBase
          id={`${id}-title`}
          aria-label={selectedCount > 0 ? `${title}, ${t("selected-count", { count: selectedCount })}` : undefined}
          aria-expanded={open}
          aria-controls={open ? contentId : undefined}
          onClick={onToggle}
          sx={headerLayout}
        >
          <Box component="span" sx={{ flex: 1 }}>
            {title}
          </Box>
          {selectedCount > 0 && (
            <Box component="span" sx={badgeLayout}>
              {selectedCount}
            </Box>
          )}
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

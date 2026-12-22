import { Box, Checkbox, FormControlLabel, FormGroup, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

// The label fills the row beside its checkbox, its first line centered on the 32 px box, and the number of models
// keeps to the right edge. A label too long for the sidebar ends in an ellipsis, with the whole text on hover.
const optionLayout = {
  width: "100%",
  mr: 0,
  alignItems: "flex-start",
  "& .MuiFormControlLabel-label": { flex: 1, minWidth: 0, display: "flex", gap: 2, pt: 1.5 },
};
const textLayout = { flex: 1, minWidth: 0 };
const lineLayout = { display: "block" };

/**
 * The options of one group of the filter as checkboxes. Each shows its label, an optional `detail` below it, such as
 * a repository's address, and `count`, the number of models it lets through under the filters of the other groups.
 * An option without models is disabled unless it is selected, so a selected value can always be removed. Screen
 * readers hear the label with the number of models, and the detail as the description.
 *
 * `options` are { value, label, detail, count } in the order to show; onChange gets the new list of selected values.
 */
export function FilterOptions({ id, options, selected, onChange }) {
  const { t } = useTranslation("common");
  const change = (value, checked) =>
    onChange(checked ? [...selected, value] : selected.filter((selectedValue) => selectedValue !== value));

  return (
    <FormGroup>
      {options.map((option, index) => {
        const isSelected = selected.includes(option.value);
        const isDisabled = option.count === 0 && !isSelected;
        const secondaryColor = isDisabled ? "text.disabled" : "text.subtle";
        const detailId = option.detail ? `${id}-option-${index}-detail` : undefined;
        return (
          <FormControlLabel
            key={option.value}
            disabled={isDisabled}
            sx={optionLayout}
            control={
              <Checkbox
                checked={isSelected}
                onChange={(event) => change(option.value, event.target.checked)}
                slotProps={{
                  input: {
                    "aria-label": `${option.label}, ${t("model-count", { count: option.count })}`,
                    "aria-describedby": detailId,
                  },
                }}
              />
            }
            label={
              <>
                <Box component="span" sx={textLayout}>
                  <Typography component="span" noWrap title={option.label} sx={lineLayout}>
                    {option.label}
                  </Typography>
                  {option.detail && (
                    <Typography
                      id={detailId}
                      component="span"
                      variant="monoS"
                      noWrap
                      title={option.detail}
                      sx={{ ...lineLayout, color: secondaryColor }}
                    >
                      {option.detail}
                    </Typography>
                  )}
                </Box>
                <Typography
                  component="span"
                  variant="monoS"
                  aria-hidden
                  sx={{ lineHeight: "20px", color: secondaryColor }}
                >
                  {option.count}
                </Typography>
              </>
            }
          />
        );
      })}
    </FormGroup>
  );
}

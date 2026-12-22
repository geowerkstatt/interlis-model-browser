import { memo } from "react";
import { Box, Checkbox, FormControlLabel, FormGroup, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useStableCallback } from "../useStableCallback";

// The label fills the row beside its checkbox, its first line centered on the 32 px box, and the number of models
// keeps to the right edge. A label too long for the sidebar ends in an ellipsis, with the whole text on hover.
const optionLayout = {
  width: "100%",
  mr: 0,
  alignItems: "flex-start",
  "& .MuiFormControlLabel-label": { flex: 1, minWidth: 0, display: "flex", gap: 2, pt: 1.5 },
};
const textLayout = { flex: 1, minWidth: 0 };
const labelLayout = { display: "block" };
// The detail and the number of models in text/subtle, or lighter while the option is disabled.
const detailLayout = (isDisabled) => (isDisabled ? disabledDetailLayout : enabledDetailLayout);
const enabledDetailLayout = { display: "block", color: "text.subtle" };
const disabledDetailLayout = { ...enabledDetailLayout, color: "text.disabled" };
const countLayout = (isDisabled) => (isDisabled ? disabledCountLayout : enabledCountLayout);
const enabledCountLayout = { lineHeight: "20px", color: "text.subtle" };
const disabledCountLayout = { ...enabledCountLayout, color: "text.disabled" };

/**
 * The options of one group of the filter as checkboxes. Each shows its label, an optional `detail` below it, such as
 * a repository's address, and `count`, the number of models it lets through under the filters of the other groups.
 * An option without models is disabled unless it is selected, so a selected value can always be removed. Screen
 * readers hear the label with the number of models, and the detail as the description.
 *
 * A group can hold hundreds of options, so an option renders again only when its own props change: a change of the
 * filter elsewhere or of the page leaves the others as they are.
 *
 * `options` are { value, label, detail, count } in the order to show; onChange gets the new list of selected values.
 */
export function FilterOptions({ id, options, selected, onChange }) {
  const toggle = useStableCallback((value, checked) =>
    onChange(checked ? [...selected, value] : selected.filter((selectedValue) => selectedValue !== value)),
  );

  return (
    <FormGroup>
      {options.map((option, index) => (
        <FilterOption
          key={option.value}
          value={option.value}
          label={option.label}
          detail={option.detail}
          detailId={option.detail ? `${id}-option-${index}-detail` : undefined}
          count={option.count}
          isSelected={selected.includes(option.value)}
          onToggle={toggle}
        />
      ))}
    </FormGroup>
  );
}

/** One option; `onToggle` gets its value and whether it is now checked. */
const FilterOption = memo(function FilterOption({ value, label, detail, detailId, count, isSelected, onToggle }) {
  const { t } = useTranslation("common");
  const isDisabled = count === 0 && !isSelected;
  return (
    <FormControlLabel
      disabled={isDisabled}
      sx={optionLayout}
      control={
        <Checkbox
          checked={isSelected}
          onChange={(event) => onToggle(value, event.target.checked)}
          slotProps={{
            input: { "aria-label": `${label}, ${t("model-count", { count })}`, "aria-describedby": detailId },
          }}
        />
      }
      label={
        <>
          <Box component="span" sx={textLayout}>
            <Typography component="span" noWrap title={label} sx={labelLayout}>
              {label}
            </Typography>
            {detail && (
              <Typography
                id={detailId}
                component="span"
                variant="monoS"
                noWrap
                title={detail}
                sx={detailLayout(isDisabled)}
              >
                {detail}
              </Typography>
            )}
          </Box>
          <Typography component="span" variant="monoS" aria-hidden sx={countLayout(isDisabled)}>
            {count}
          </Typography>
        </>
      }
    />
  );
});

import { Fragment, memo, useId } from "react";
import { Box, Checkbox, FormControlLabel, Radio, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { MarkedMatch } from "../MarkedMatch";

// The label fills the row beside its checkbox or radio button, its first line centered on the 32 px control, and the
// number of models keeps to the right edge. A label too long for the sidebar ends in an ellipsis, with the whole text
// on hover.
const optionLayout = {
  width: "100%",
  mr: 0,
  alignItems: "flex-start",
  "& .MuiFormControlLabel-label": { flex: 1, minWidth: 0, display: "flex", gap: 2, pt: 1.5 },
};
const textLayout = { flex: 1, minWidth: 0 };
const labelLayout = { display: "block" };
// The detail and the number of models in text/subtle, or lighter while the option is disabled. Each line of the detail
// ends in an ellipsis of its own.
const detailLayout = (isDisabled) => (isDisabled ? disabledDetailLayout : enabledDetailLayout);
const enabledDetailLayout = { display: "block", whiteSpace: "pre", color: "text.subtle" };
const disabledDetailLayout = { ...enabledDetailLayout, color: "text.disabled" };
const countLayout = (isDisabled) => (isDisabled ? disabledCountLayout : enabledCountLayout);
const enabledCountLayout = { lineHeight: "20px", color: "text.subtle" };
const disabledCountLayout = { ...enabledCountLayout, color: "text.disabled" };

/**
 * An option of the filter as a checkbox, or with `isRadio` as a radio button in a RadioGroup. It shows its label, an
 * optional `detail` below it, such as a repository's address, on one or more lines, and `count`, the number of models
 * it lets through under the filters of the other groups, if that is known. An option without models is disabled unless
 * something of it is selected, so a selected value can always be removed, or unless it `staysEnabled`. `isPartial`
 * marks an option of which only a part is selected. `term` is what the reader searches for in the group, marked in the
 * label and in each line of the detail. Screen readers hear the label with the number of models, and the detail as the
 * description.
 *
 * A group can hold hundreds of options, so an option renders again only when its own props change: a change of the
 * filter elsewhere or of the page leaves the others as they are. `onToggle` gets the value and whether it is now
 * checked, which a partly selected option always is.
 */
export const FilterOption = memo(function FilterOption({
  value,
  label,
  detail,
  count,
  term = "",
  isRadio = false,
  isSelected,
  isPartial = false,
  staysEnabled = false,
  onToggle,
}) {
  const { t } = useTranslation("common");
  const detailId = useId();
  const isDisabled = count === 0 && !isSelected && !isPartial && !staysEnabled;
  const controlProps = {
    value,
    checked: isSelected,
    onChange: (event) => onToggle(value, event.target.checked),
    slotProps: {
      input: {
        "aria-label": count === undefined ? label : `${label}, ${t("model-count", { count })}`,
        "aria-describedby": detail ? detailId : undefined,
      },
    },
  };
  return (
    <FormControlLabel
      disabled={isDisabled}
      sx={optionLayout}
      control={isRadio ? <Radio {...controlProps} /> : <Checkbox {...controlProps} indeterminate={isPartial} />}
      label={
        <>
          <Box component="span" sx={textLayout}>
            <Typography component="span" noWrap title={label} sx={labelLayout}>
              <MarkedMatch text={label} term={term} />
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
                {detail.split("\n").map((line, index) => (
                  <Fragment key={line}>
                    {index > 0 && "\n"}
                    <MarkedMatch text={line} term={term} />
                  </Fragment>
                ))}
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

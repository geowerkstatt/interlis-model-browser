import { lazy, Suspense, useState } from "react";
import { Box, RadioGroup, Skeleton, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useStableCallback } from "../useStableCallback";
import { FilterOption } from "./FilterOption";
import { FilterSection } from "./FilterSection";
import { noUpdatedFilter, ResultFilterParams, UNDATED, UpdatedChoices } from "./ResultFilter";

// Without a connection, or when a new version of the app has replaced the file, the group says so in its place.
const DateRangeFields = lazy(() =>
  import("./DateRangeFields").then(
    (module) => ({ default: module.DateRangeFields }),
    () => ({ default: DateRangeFieldsMissing }),
  ),
);

const listLayout = { flexWrap: "nowrap" };
// Below the label of the radio button.
const rangeLayout = { display: "flex", flexDirection: "column", gap: 2, pl: 7 };
// A field with its label above it.
const fieldHeight = 60;

const noDates = { from: null, to: null };
const noLeftRange = { dates: noDates, choice: null };
const isEmpty = ({ from, to }) => from === null && to === null;

function DateRangeFieldsMissing() {
  const { t } = useTranslation("common");
  return (
    <Typography role="alert" sx={{ color: "text.secondary" }}>
      {t("date-fields-failed")}
    </Typography>
  );
}

const loadingFields = (
  <>
    <Skeleton variant="rounded" animation={false} height={fieldHeight} />
    <Skeleton variant="rounded" animation={false} height={fieldHeight} />
  </>
);

/**
 * The group of the filter for the date of the last update: all models, one of two periods that end today, or a range of
 * days, one of them at a time (UpdatedChoices). `choice` is the one the filter holds and `range` the dates of the range
 * as { from, to }, undefined while it holds none. `counts` maps the choices, and UNDATED, to the number of models under
 * the other filters. onChange gets the changes of the URL.
 *
 * A range without a date filters nothing, so the URL does not hold it: only this group knows that it is chosen.
 */
export function UpdatedFilter({ choice, range = noDates, counts, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  const [isEmptyRangeChosen, setIsEmptyRangeChosen] = useState(false);
  // The dates of a range that the reader left for `choice`. They come back with the range, so the arrow keys, which
  // choose every option they pass, lose none.
  const [leftRange, setLeftRange] = useState(noLeftRange);
  const isFiltered = choice !== UpdatedChoices.Any;
  const shownChoice = !isFiltered && isEmptyRangeChosen ? UpdatedChoices.Range : choice;
  const undatedCount = counts.get(UNDATED) ?? 0;

  const changeRange = (dates) => {
    setIsEmptyRangeChosen(isEmpty(dates));
    onChange({
      ...noUpdatedFilter,
      [ResultFilterParams.UpdatedFrom]: dates.from,
      [ResultFilterParams.UpdatedTo]: dates.to,
    });
  };

  const choose = useStableCallback((newChoice) => {
    const keptDates = leftRange.choice === shownChoice ? leftRange.dates : noDates;
    if (newChoice === UpdatedChoices.Range) {
      setLeftRange(noLeftRange);
      changeRange(keptDates);
      return;
    }
    setIsEmptyRangeChosen(false);
    setLeftRange({ dates: shownChoice === UpdatedChoices.Range ? range : keptDates, choice: newChoice });
    onChange({
      ...noUpdatedFilter,
      [ResultFilterParams.UpdatedPeriod]: newChoice === UpdatedChoices.Any ? null : newChoice,
    });
  });

  return (
    <FilterSection
      id="filter-updated"
      title={t("last-updated")}
      selectedCount={isFiltered ? 1 : 0}
      open={open}
      onToggle={onToggle}
    >
      <RadioGroup aria-label={t("last-updated")} value={shownChoice} sx={listLayout}>
        {Object.values(UpdatedChoices).map((value) => (
          <FilterOption
            key={value}
            isRadio
            value={value}
            label={t(`updated-${value}`)}
            count={value === UpdatedChoices.Any ? (counts.get(value) ?? 0) : counts.get(value)}
            isSelected={value === shownChoice}
            // The only way to undo another choice.
            staysEnabled={value === UpdatedChoices.Any}
            onToggle={choose}
          />
        ))}
      </RadioGroup>
      {shownChoice === UpdatedChoices.Range && (
        <Box sx={rangeLayout}>
          <Suspense fallback={loadingFields}>
            <DateRangeFields from={range.from} to={range.to} onChange={changeRange} />
          </Suspense>
        </Box>
      )}
      {isFiltered && undatedCount > 0 && (
        <Typography sx={{ color: "text.secondary" }}>{t("undated-hidden", { count: undatedCount })}</Typography>
      )}
    </FilterSection>
  );
}

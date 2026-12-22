import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { FilterSection } from "./FilterSection";
import { DATE_FORMAT, ResultFilterParams } from "./ResultFilter";

// Each date keeps its label beside it when the range wraps.
const dateRangeLayout = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 3 };
const dateLayout = { display: "flex", alignItems: "center", gap: 3 };
const dateFieldWidth = 180;

/**
 * The group of the filter for the date of the last update: a range of days, either end optional. `from` and `to` are
 * the dates of the URL as DATE_FORMAT or null; onChange gets the changed URL parameter, once a typed date is complete
 * or cleared.
 */
export function UpdatedFilter({ from, to, open, onToggle, onChange }) {
  const { t } = useTranslation("common");
  const dates = { [ResultFilterParams.UpdatedFrom]: from, [ResultFilterParams.UpdatedTo]: to };
  // A date the user is still typing; the URL gets it once it is a valid date or empty.
  const [unfinishedDates, setUnfinishedDates] = useState({});

  // An unfinished date counts only as long as the URL keeps the date it was typed over.
  const unfinishedDate = (param) => {
    const unfinished = unfinishedDates[param];
    return unfinished?.over === dates[param] ? unfinished.date : null;
  };

  const dateField = (param) => (
    <DatePicker
      sx={{ width: dateFieldWidth }}
      value={unfinishedDate(param) ?? (dates[param] ? dayjs(dates[param]) : null)}
      onChange={(date, { validationError }) => {
        const isFinished = date === null || (validationError === null && date.isValid());
        setUnfinishedDates((typed) => ({ ...typed, [param]: isFinished ? null : { date, over: dates[param] } }));
        if (isFinished) {
          onChange({ [param]: date?.format(DATE_FORMAT) ?? null });
        }
      }}
    />
  );

  return (
    <FilterSection
      id="filter-updated"
      title={t("last-updated")}
      selectedCount={from || to ? 1 : 0}
      open={open}
      onToggle={onToggle}
    >
      <Box sx={dateRangeLayout}>
        <Box sx={dateLayout}>
          <Typography sx={{ color: "text.secondary" }}>{t("from")}</Typography>
          {dateField(ResultFilterParams.UpdatedFrom)}
        </Box>
        <Box sx={dateLayout}>
          <Typography sx={{ color: "text.secondary" }}>{t("to")}</Typography>
          {dateField(ResultFilterParams.UpdatedTo)}
        </Box>
      </Box>
    </FilterSection>
  );
}

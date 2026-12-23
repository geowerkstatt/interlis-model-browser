import { useId, useState } from "react";
import { Typography } from "@mui/material";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { deDE, frFR, itIT } from "@mui/x-date-pickers/locales";
import dayjs from "dayjs";
import "dayjs/locale/de-ch";
import "dayjs/locale/fr-ch";
import "dayjs/locale/it-ch";
import { useTranslation } from "react-i18next";
import { DATE_FORMAT } from "./ResultFilter";

const locales = {
  de: { texts: deDE, dates: "de-ch" },
  fr: { texts: frFR, dates: "fr-ch" },
  it: { texts: itIT, dates: "it-ch" },
};

// While a year is typed, its first digits already form a date in one of the first centuries.
const earliestDate = dayjs("1900-01-01");
const latestDate = dayjs("2099-12-31");
const isComplete = (date) => date.isValid() && !date.isBefore(earliestDate) && !date.isAfter(latestDate);

const labelLayout = { display: "block", mb: 1, color: "text.secondary" };
const messageLayout = { color: "error.main", "&:not(:empty)": { mt: 1 } };

/**
 * One end of the range. `value` is its date as DATE_FORMAT or null, `minDate` and `maxDate` limit the days the calendar
 * offers. onChange gets the new date once it is typed completely, or null once the field is empty.
 */
function DateField({ label, value, minDate, maxDate, descriptionId, onChange }) {
  const labelId = useId();
  // A date the reader is still typing. It counts only as long as the URL keeps the date it was typed over.
  const [unfinished, setUnfinished] = useState({ date: null, over: null });

  const change = (date) => {
    const isFinished = date === null || isComplete(date);
    setUnfinished(isFinished ? { date: null, over: null } : { date, over: value });
    if (isFinished) {
      onChange(date?.format(DATE_FORMAT) ?? null);
    }
  };

  return (
    <div>
      <Typography id={labelId} component="span" variant="caption" sx={labelLayout}>
        {label}
      </Typography>
      <DatePicker
        value={(unfinished.over === value && unfinished.date) || (value && dayjs(value))}
        minDate={minDate ? dayjs(minDate) : earliestDate}
        maxDate={maxDate ? dayjs(maxDate) : latestDate}
        onChange={change}
        slotProps={{
          textField: {
            fullWidth: true,
            slotProps: { input: { "aria-labelledby": labelId, "aria-describedby": descriptionId } },
          },
        }}
      />
    </div>
  );
}

/**
 * The fields for the first and the last day of a range of dates, either end optional. `from` and `to` are DATE_FORMAT or
 * null; onChange gets both after a change. A range that ends before it starts is passed on like any other, so the reader
 * can move a range by changing its ends in any order; until then a message explains it.
 *
 * This file holds everything of the app that needs the date pickers, so that it loads only once a range is chosen
 * (UpdatedFilter.jsx).
 */
export function DateRangeFields({ from, to, onChange }) {
  const { t, i18n } = useTranslation("common");
  const { texts, dates } = locales[i18n.language];
  const messageId = useId();
  const isReversed = from !== null && to !== null && from > to;
  const descriptionId = isReversed ? messageId : undefined;

  return (
    <LocalizationProvider
      dateAdapter={AdapterDayjs}
      adapterLocale={dates}
      localeText={texts.components.MuiLocalizationProvider.defaultProps.localeText}
    >
      <DateField
        label={t("from")}
        value={from}
        maxDate={to}
        descriptionId={descriptionId}
        onChange={(date) => onChange({ from: date, to })}
      />
      <div>
        <DateField
          label={t("to")}
          value={to}
          minDate={from}
          descriptionId={descriptionId}
          onChange={(date) => onChange({ from, to: date })}
        />
        {/* Always there, so screen readers hear the message when it appears. */}
        <Typography id={messageId} aria-live="polite" sx={messageLayout}>
          {isReversed && t("date-range-reversed")}
        </Typography>
      </div>
    </LocalizationProvider>
  );
}

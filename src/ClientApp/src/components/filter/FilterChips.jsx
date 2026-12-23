import { useMemo, useRef } from "react";
import { Box, Button, Chip, IconButton, Typography } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import dayjs from "dayjs";
import { useTranslation } from "react-i18next";
import { schemaLanguageLabel } from "../SchemaLanguages";
import { formatDate } from "../Utils";
import { issuerLabel, issuersByDomain } from "./issuers";
import { describeRepository, repositoriesByName } from "./repositories";
import { noUpdatedFilter, ResultFilterParams, UpdatedChoices } from "./ResultFilter";
import { useResultFilter } from "./useResultFilter";

const rowLayout = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2, mt: 4 };
const listLayout = { display: "flex", flexWrap: "wrap", gap: 2, maxWidth: "100%", listStyle: "none", m: 0, p: 0 };
const itemLayout = { maxWidth: "100%" };
const valueLayout = { minWidth: 0, fontWeight: "fontWeightMedium", overflow: "hidden", textOverflow: "ellipsis" };

// Interpolated values are names and addresses, which React escapes itself.
const verbatim = { interpolation: { escapeValue: false } };

/** The period or the range of the last update as the chip shows it, in the UI language. */
function updatedLabel({ updated, updatedRanges }, t, language) {
  if (updated !== UpdatedChoices.Range) {
    return t(`updated-${updated}`);
  }
  const format = (date) => formatDate(dayjs(date).toDate(), language);
  const { from, to } = updatedRanges[updated];
  if (from && to) {
    return t("date-range", { from: format(from), to: format(to) });
  }
  return from ? t("date-from", { date: format(from) }) : t("date-until", { date: format(to) });
}

/** One chip per selected value, each with its group, its value and the URL changes that remove it. */
function chipsOf(filter, repositoryTree, issuerDomains, t, language) {
  const repositories = repositoriesByName(repositoryTree);
  const without = (values, value) => values.filter((other) => other !== value);
  const valueChips = (group, param, values, labelOf) =>
    values.map((value) => ({
      key: `${param}=${value}`,
      group,
      value: labelOf(value),
      changes: { [param]: without(values, value) },
    }));
  return [
    ...valueChips(
      t("model-repository"),
      ResultFilterParams.Repositories,
      filter.repositories,
      (name) => describeRepository(name, repositories.get(name), t).label,
    ),
    ...valueChips(t("issuer"), ResultFilterParams.Issuers, filter.issuers, (value) =>
      issuerLabel(value, issuerDomains, t),
    ),
    ...valueChips(
      t("schema-language"),
      ResultFilterParams.SchemaLanguages,
      filter.schemaLanguages,
      schemaLanguageLabel,
    ),
    ...(filter.updated === UpdatedChoices.Any
      ? []
      : [
          {
            key: "updated",
            group: t("filter-chip-updated"),
            value: updatedLabel(filter, t, language),
            changes: noUpdatedFilter,
          },
        ]),
    ...valueChips(
      t("filter-chip-referenced-model"),
      ResultFilterParams.ReferencedModels,
      filter.referencedModels,
      (name) => name,
    ),
    ...(filter.hideReferencedModelResults
      ? [
          {
            key: "direct-hits",
            group: t("filter-chip-hits"),
            value: t("filter-chip-direct-hits-only"),
            changes: { [ResultFilterParams.HideReferencedModelResults]: null },
          },
        ]
      : []),
  ];
}

/**
 * The active filters above the results, one chip per selected value, each with a button that removes it, and a button
 * that resets them all. Nothing shows without an active filter. The focus moves to the next chip when one goes, and
 * `onCleared` takes it when none is left. `models` is the unfiltered result, whose spelling names the issuers.
 */
export function FilterChips({ models, repositoryTree, onCleared }) {
  const { t, i18n } = useTranslation("common");
  const { filter, changeFilter, resetFilter } = useResultFilter();
  const removeButtons = useRef(new Map());
  const issuerDomains = useMemo(() => issuersByDomain(models), [models]);
  const chips = chipsOf(filter, repositoryTree, issuerDomains, t, i18n.language);

  if (chips.length === 0) {
    return null;
  }

  const remove = (index) => {
    const neighbor = chips[index + 1] ?? chips[index - 1];
    if (neighbor) {
      removeButtons.current.get(neighbor.key)?.focus();
    } else {
      onCleared();
    }
    changeFilter(chips[index].changes);
  };

  const resetAll = () => {
    onCleared();
    resetFilter();
  };

  return (
    <Box sx={rowLayout}>
      <Box component="ul" aria-label={t("active-filters")} sx={listLayout}>
        {chips.map((chip, index) => {
          const group = t("filter-chip-group", { group: chip.group, ...verbatim });
          return (
            <Box component="li" key={chip.key} sx={itemLayout}>
              <Chip
                variant="filter"
                label={
                  <>
                    <Typography component="span" sx={{ flex: "none", color: "text.secondary" }}>
                      {group}
                    </Typography>
                    <Typography component="span" title={chip.value} sx={valueLayout}>
                      {chip.value}
                    </Typography>
                    <IconButton
                      ref={(button) => {
                        removeButtons.current.set(chip.key, button);
                        return () => removeButtons.current.delete(chip.key);
                      }}
                      aria-label={t("remove-filter", { filter: `${chip.group} ${chip.value}`, ...verbatim })}
                      onClick={() => remove(index)}
                    >
                      <CloseRoundedIcon />
                    </IconButton>
                  </>
                }
              />
            </Box>
          );
        })}
      </Box>
      <Button variant="text" onClick={resetAll}>
        {t("reset-all")}
      </Button>
    </Box>
  );
}

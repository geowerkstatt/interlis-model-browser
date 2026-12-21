import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  FormGroup,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useTranslation } from "react-i18next";
import { SimpleTreeView } from "@mui/x-tree-view/SimpleTreeView";
import { TreeItem } from "@mui/x-tree-view/TreeItem";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";
import { SchemaLanguages } from "./SchemaLanguages";
import {
  DATE_FORMAT,
  ResultFilterParams,
  hasResultFilter,
  issuerOf,
  noResultFilter,
  readResultFilter,
} from "./ResultFilter";
import { SearchParams, withChanges } from "./SearchParams";

const withoutPrefix = (issuer) => issuer.replace("https://", "").replace("http://", "").replace("www.", "");
const sorted = (values, key = (value) => value) => [...new Set(values)].sort((a, b) => key(a).localeCompare(key(b)));
const without = (values, removed) => values.filter((value) => !removed.includes(value));

/** The options of the panel, taken from the whole result so that a filter never removes the option to undo it. */
const optionsOf = (models) => ({
  issuers: sorted(models.map(issuerOf), withoutPrefix),
  schemaLanguages: sorted(models.map((model) => model.schemaLanguage)),
  referencedModels: sorted(models.flatMap((model) => model.dependsOnModel)),
  hasReferencedModelResults: models.some((model) => model.isDependOnModelResult),
});

/** The names of the repository and the ones below it that hold models; only those have a checkbox. */
const namesWithModels = (repository) => [
  ...(repository.models.length > 0 ? [repository.name] : []),
  ...repository.subsidiarySites.flatMap(namesWithModels),
];

const allNames = (repository) => [repository.name, ...repository.subsidiarySites.flatMap(allNames)];

/** The label of a repository in the panel; its ilisite name often differs, so the panel sorts by this instead. */
const hostnameOf = (repository) => new URL(repository.uri).hostname;

/**
 * The filter panel. It shows the filter of the URL (ResultFilter.js) and writes every change there at once. A change
 * replaces the history entry, so the back button leaves the search instead of undoing filters one by one.
 */
export function Filter({ models, repositoryTree, onClose }) {
  const { t } = useTranslation("common");
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = readResultFilter(searchParams);
  const options = useMemo(() => optionsOf(models), [models]);
  // A date the user is still typing; the URL gets it once it is a valid date or empty.
  const [unfinishedDates, setUnfinishedDates] = useState({});

  // A filter change can shrink the result below the current page, so the list starts over.
  const changeFilter = (changes) =>
    setSearchParams(withChanges(searchParams, { ...changes, [SearchParams.Page]: null }), { replace: true });

  const reset = () => {
    setUnfinishedDates({});
    changeFilter(noResultFilter);
  };

  // Like a tree, a repository takes the repositories below it along.
  const changeRepository = (repository, checked) => {
    const names = namesWithModels(repository);
    const othersExcluded = without(filter.excludedRepositories, names);
    changeFilter({
      [ResultFilterParams.ExcludedRepositories]: checked ? othersExcluded : [...othersExcluded, ...names],
    });
  };

  const renderTree = (repository) => (
    <TreeItem key={repository.name} itemId={repository.name}>
      {repository.models.length > 0 && (
        <FormGroup>
          <FormControlLabel
            control={
              <Checkbox
                checked={!filter.excludedRepositories.includes(repository.name)}
                onChange={(event) => changeRepository(repository, event.target.checked)}
              />
            }
            label={hostnameOf(repository)}
          />
        </FormGroup>
      )}
      {sorted(repository.subsidiarySites, hostnameOf).map(renderTree)}
    </TreeItem>
  );

  // An unfinished date counts only as long as the URL keeps the date it was typed over.
  const unfinishedDate = (param) => {
    const unfinished = unfinishedDates[param];
    return unfinished?.over === filter[param] ? unfinished.date : null;
  };

  const dateField = (param) => (
    <DatePicker
      value={unfinishedDate(param) ?? (filter[param] ? dayjs(filter[param]) : null)}
      onChange={(date, { validationError }) => {
        const isFinished = date === null || (validationError === null && date.isValid());
        setUnfinishedDates((dates) => ({ ...dates, [param]: isFinished ? null : { date, over: filter[param] } }));
        if (isFinished) {
          changeFilter({ [param]: date?.format(DATE_FORMAT) ?? null });
        }
      }}
    />
  );

  return (
    <Paper sx={{ padding: 6, marginTop: 4, bgcolor: "action.hover" }}>
      <Stack direction="row" sx={{ mb: 10, alignItems: "flex-start", justifyContent: "flex-start" }}>
        {hasResultFilter(searchParams) && (
          <Button onClick={reset} variant="text">
            {t("reset")}
          </Button>
        )}
        <Box sx={{ flexGrow: 1 }}></Box>
        <IconButton onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </Stack>
      <Stack direction="row" spacing={4} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <Box>
          <Typography variant="h6"> {t("model-repositories")}</Typography>
          <SimpleTreeView sx={{ marginLeft: -4 }} expandedItems={allNames(repositoryTree)}>
            {renderTree(repositoryTree)}
          </SimpleTreeView>
        </Box>
        <Box>
          <Typography variant="h6">{t("issuer")}</Typography>
          <OptionGroup
            options={options.issuers}
            excluded={filter.excludedIssuers}
            onChange={(excluded) => changeFilter({ [ResultFilterParams.ExcludedIssuers]: excluded })}
            listSx={{ maxHeight: 900, overflowY: "auto", overflowX: "hidden" }}
          />
        </Box>
        <Box>
          {options.schemaLanguages.length > 0 && (
            <>
              <Typography variant="h6"> {t("schema-language")}</Typography>
              <OptionGroup
                options={options.schemaLanguages}
                excluded={filter.excludedSchemaLanguages}
                label={(schemaLanguage) => SchemaLanguages[schemaLanguage]}
                onChange={(excluded) => changeFilter({ [ResultFilterParams.ExcludedSchemaLanguages]: excluded })}
              />
            </>
          )}
        </Box>
      </Stack>
      <Box>
        {options.hasReferencedModelResults && (
          <FormGroup>
            <FormControlLabel
              control={
                <Switch
                  checked={filter.hideReferencedModelResults}
                  onChange={(event) =>
                    changeFilter({ [ResultFilterParams.HideReferencedModelResults]: event.target.checked })
                  }
                />
              }
              label={t("hide-results-for-depends-on-models")}
            />
          </FormGroup>
        )}
        <Typography variant="h6" sx={{ mt: 16 }}>
          {t("referenced-models")}
        </Typography>
        <Autocomplete
          multiple
          // A model name from a shared link stays shown even when this result references no such model.
          options={sorted([...options.referencedModels, ...filter.referencedModels])}
          noOptionsText={t("no-depends-on-model")}
          value={filter.referencedModels}
          onChange={(event, referencedModels) =>
            changeFilter({ [ResultFilterParams.ReferencedModels]: referencedModels })
          }
          renderInput={(params) => (
            <TextField {...params} type="text" variant="standard" placeholder={t("model-name")} />
          )}
        />
        <Typography variant="h6" sx={{ mt: 16 }}>
          {t("last-updated")}
        </Typography>
        <Stack direction="row" spacing={4} sx={{ alignItems: "baseline" }}>
          <Typography>{t("from")}</Typography>
          {dateField(ResultFilterParams.UpdatedFrom)}
          <Typography>{t("to")}</Typography>
          {dateField(ResultFilterParams.UpdatedTo)}
        </Stack>
      </Box>
    </Paper>
  );
}

/**
 * Checkboxes for the options of one filter, each checked unless excluded, below an "all" checkbox for all of them.
 * onChange gets the new list of excluded options.
 */
function OptionGroup({ options, excluded, label = (option) => option, onChange, listSx }) {
  const { t } = useTranslation("common");
  const excludedCount = options.filter((option) => excluded.includes(option)).length;
  const othersExcluded = without(excluded, options);
  return (
    <>
      <FormGroup>
        <FormControlLabel
          control={
            <Checkbox
              checked={excludedCount === 0}
              indeterminate={excludedCount > 0 && excludedCount < options.length}
              onChange={(event) => onChange(event.target.checked ? othersExcluded : [...othersExcluded, ...options])}
            />
          }
          label={t("all")}
        />
      </FormGroup>
      <Box sx={listSx}>
        {options.map((option) => (
          <FormGroup sx={{ marginLeft: 4 }} key={option}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={!excluded.includes(option)}
                  onChange={(event) =>
                    onChange(event.target.checked ? without(excluded, [option]) : [...excluded, option])
                  }
                />
              }
              label={label(option)}
            />
          </FormGroup>
        ))}
      </Box>
    </>
  );
}

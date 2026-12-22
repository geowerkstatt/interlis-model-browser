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
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import KeyboardDoubleArrowLeftRoundedIcon from "@mui/icons-material/KeyboardDoubleArrowLeftRounded";
import { useTranslation } from "react-i18next";
import { SimpleTreeView } from "@mui/x-tree-view/SimpleTreeView";
import { TreeItem } from "@mui/x-tree-view/TreeItem";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";
import { FilterSection } from "./FilterSection";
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
import { readPreference, storePreference } from "./storedPreference";

const withoutPrefix = (issuer) => issuer.replace("https://", "").replace("http://", "").replace("www.", "");
const sorted = (values, key = (value) => value) => [...new Set(values)].sort((a, b) => key(a).localeCompare(key(b)));
const without = (values, removed) => values.filter((value) => !removed.includes(value));

/** The options of the filter, taken from the whole result so that a filter never removes the option to undo it. */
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

/** The label of a repository in the filter; its ilisite name often differs, so the filter sorts by this instead. */
const hostnameOf = (repository) => new URL(repository.uri).hostname;

// Which groups a reader closed, kept by the browser: the referenced models start closed, every other group open.
const collapsedGroupsKey = "filter.collapsedGroups";
const collapsedByDefault = { referencedModels: true };

/** The groups that the filter of the URL narrows, by the names of the groups. */
const filteredGroupsOf = (filter) => ({
  repositories: filter.excludedRepositories.length > 0,
  issuers: filter.excludedIssuers.length > 0,
  schemaLanguages: filter.excludedSchemaLanguages.length > 0,
  updated: !!(filter.updatedFrom || filter.updatedTo),
  referencedModels: filter.referencedModels.length > 0,
});

const storedCollapsedGroups = () => {
  const stored = readPreference(collapsedGroupsKey, {});
  return stored !== null && typeof stored === "object" ? stored : {};
};

/**
 * The groups that start closed: those the reader closed before, but never one the filter of the URL narrows, so a shared
 * link always shows the filters it sets.
 */
function initiallyCollapsedGroups(filter) {
  const filtered = filteredGroupsOf(filter);
  const collapsed = { ...collapsedByDefault, ...storedCollapsedGroups() };
  return Object.fromEntries(Object.entries(collapsed).map(([group, closed]) => [group, closed && !filtered[group]]));
}

const sidebarHeaderLayout = { display: "flex", alignItems: "center", gap: 1, pb: 3 };
const drawerHeaderLayout = {
  ...sidebarHeaderLayout,
  flex: "none",
  py: 2,
  pl: 4,
  pr: 2,
  borderBottom: 1,
  borderColor: "border.default",
};
const titleLayout = (theme) => ({ flex: 1, "&:focus-visible": theme.focusVisible });
const drawerBodyLayout = { flex: 1, overflowY: "auto", overscrollBehavior: "contain", px: 4 };
const drawerFooterLayout = {
  flex: "none",
  display: "flex",
  gap: 2,
  px: 4,
  py: 3,
  borderTop: 1,
  borderColor: "border.default",
};
const switchLayout = { py: 3, borderTop: 1, borderColor: "border.default" };
// Each date keeps its label beside it when the range wraps.
const dateRangeLayout = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 3 };
const dateLayout = { display: "flex", alignItems: "center", gap: 3 };
const dateFieldWidth = 180;

/**
 * The filter: its title, its groups and the controls around them, as `variant` "sidebar" beside the results or
 * "drawer" on narrow windows, where a footer resets the filter and closes the drawer. It shows the filter of the URL
 * (ResultFilter.js) and writes every change there at once. A change replaces the history entry, so the back button
 * leaves the search instead of undoing filters one by one.
 *
 * `titleId` names the sidebar or the drawer around it; `titleRef` lets the results move the focus to the title.
 * `resultCount` is the number of models the filter lets through. `onFold` folds the sidebar away, `onClose` closes
 * the drawer.
 */
export function Filter({ variant, titleId, titleRef, models, repositoryTree, resultCount, onFold, onClose }) {
  const { t } = useTranslation("common");
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = readResultFilter(searchParams);
  const isFiltered = hasResultFilter(searchParams);
  const options = useMemo(() => optionsOf(models), [models]);
  // A date the user is still typing; the URL gets it once it is a valid date or empty.
  const [unfinishedDates, setUnfinishedDates] = useState({});
  const [collapsedGroups, setCollapsedGroups] = useState(() => initiallyCollapsedGroups(filter));
  const inDrawer = variant === "drawer";

  // A filter change can shrink the result below the current page, so the list starts over.
  const changeFilter = (changes) =>
    setSearchParams(withChanges(searchParams, { ...changes, [SearchParams.Page]: null }), { replace: true });

  const reset = () => {
    setUnfinishedDates({});
    changeFilter(noResultFilter);
  };

  // Only the group the reader toggles is stored, so a group a link opened keeps its own stored state.
  const toggleGroup = (group) => {
    const collapsed = !collapsedGroups[group];
    setCollapsedGroups({ ...collapsedGroups, [group]: collapsed });
    storePreference(collapsedGroupsKey, { ...storedCollapsedGroups(), [group]: collapsed });
  };

  const group = (name, title, content) => (
    <FilterSection id={`filter-${name}`} title={title} open={!collapsedGroups[name]} onToggle={() => toggleGroup(name)}>
      {content}
    </FilterSection>
  );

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
      sx={{ width: dateFieldWidth }}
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
    <>
      <Box sx={inDrawer ? drawerHeaderLayout : sidebarHeaderLayout}>
        <Typography ref={titleRef} id={titleId} component="h2" variant="h5" tabIndex={-1} sx={titleLayout}>
          {t("filter")}
        </Typography>
        {!inDrawer && isFiltered && (
          <Button variant="text" size="small" onClick={reset}>
            {t("reset-all")}
          </Button>
        )}
        {inDrawer ? (
          <Tooltip title={t("close")}>
            <IconButton onClick={onClose}>
              <CloseRoundedIcon />
            </IconButton>
          </Tooltip>
        ) : (
          <Tooltip title={t("fold-filter")}>
            <IconButton onClick={onFold}>
              <KeyboardDoubleArrowLeftRoundedIcon />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      <Box sx={inDrawer ? drawerBodyLayout : undefined}>
        {options.hasReferencedModelResults && (
          <FormGroup sx={switchLayout}>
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
        {group(
          "repositories",
          t("model-repositories"),
          <SimpleTreeView expandedItems={allNames(repositoryTree)}>{renderTree(repositoryTree)}</SimpleTreeView>,
        )}
        {group(
          "issuers",
          t("issuer"),
          <OptionGroup
            options={options.issuers}
            excluded={filter.excludedIssuers}
            onChange={(excluded) => changeFilter({ [ResultFilterParams.ExcludedIssuers]: excluded })}
          />,
        )}
        {options.schemaLanguages.length > 0 &&
          group(
            "schemaLanguages",
            t("schema-language"),
            <OptionGroup
              options={options.schemaLanguages}
              excluded={filter.excludedSchemaLanguages}
              label={(schemaLanguage) => SchemaLanguages[schemaLanguage]}
              onChange={(excluded) => changeFilter({ [ResultFilterParams.ExcludedSchemaLanguages]: excluded })}
            />,
          )}
        {group(
          "updated",
          t("last-updated"),
          <Box sx={dateRangeLayout}>
            <Box sx={dateLayout}>
              <Typography sx={{ color: "text.secondary" }}>{t("from")}</Typography>
              {dateField(ResultFilterParams.UpdatedFrom)}
            </Box>
            <Box sx={dateLayout}>
              <Typography sx={{ color: "text.secondary" }}>{t("to")}</Typography>
              {dateField(ResultFilterParams.UpdatedTo)}
            </Box>
          </Box>,
        )}
        {group(
          "referencedModels",
          t("referenced-models"),
          <Autocomplete
            multiple
            // A model name from a shared link stays shown even when this result references no such model.
            options={sorted([...options.referencedModels, ...filter.referencedModels])}
            noOptionsText={t("no-depends-on-model")}
            value={filter.referencedModels}
            onChange={(event, referencedModels) =>
              changeFilter({ [ResultFilterParams.ReferencedModels]: referencedModels })
            }
            renderInput={(params) => <TextField {...params} type="text" placeholder={t("model-name")} />}
          />,
        )}
      </Box>
      {inDrawer && (
        <Box sx={drawerFooterLayout}>
          <Button variant="outlined" disabled={!isFiltered} onClick={reset}>
            {t("reset")}
          </Button>
          <Button variant="contained" onClick={onClose} sx={{ flex: 1 }}>
            {t("show-models", { count: resultCount })}
          </Button>
        </Box>
      )}
    </>
  );
}

/**
 * Checkboxes for the options of one filter, each checked unless excluded, below an "all" checkbox for all of them.
 * onChange gets the new list of excluded options.
 */
function OptionGroup({ options, excluded, label = (option) => option, onChange }) {
  const { t } = useTranslation("common");
  const excludedCount = options.filter((option) => excluded.includes(option)).length;
  const othersExcluded = without(excluded, options);
  return (
    <Box>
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
      {options.map((option) => (
        // Indented to the text of "all"; a label too long for the sidebar ends in an ellipsis, with the whole text on
        // hover and as the checkbox's name.
        <FormGroup sx={{ marginLeft: 7 }} key={option}>
          <FormControlLabel
            sx={{ maxWidth: "100%", "& .MuiFormControlLabel-label": { minWidth: 0 } }}
            slotProps={{ typography: { noWrap: true, title: label(option) } }}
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
  );
}

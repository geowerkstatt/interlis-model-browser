import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Box, Button, FormControlLabel, FormGroup, IconButton, Switch, Tooltip, Typography } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import KeyboardDoubleArrowLeftRoundedIcon from "@mui/icons-material/KeyboardDoubleArrowLeftRounded";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { SearchParams } from "../SearchParams";
import { readPreference, storePreference } from "../storedPreference";
import { IssuerFilter } from "./IssuerFilter";
import { ReferencedModelFilter } from "./ReferencedModelFilter";
import { RepositoryFilter } from "./RepositoryFilter";
import { activeFilterCountOf, countOptions, ResultFilterParams, selectionCountsOf } from "./ResultFilter";
import { SchemaLanguageFilter } from "./SchemaLanguageFilter";
import { UpdatedFilter } from "./UpdatedFilter";
import { useKeptFocus } from "./useKeptFocus";
import { useResultFilter } from "./useResultFilter";

// Which groups a reader closed, kept by the browser: the referenced models start closed, every other group open.
const collapsedGroupsKey = "filter.collapsedGroups";
const collapsedByDefault = { referencedModels: true };

const storedCollapsedGroups = () => {
  const stored = readPreference(collapsedGroupsKey, {});
  return stored !== null && typeof stored === "object" ? stored : {};
};

/**
 * The groups that start closed: those the reader closed before, but never one in which the filter of the URL selects
 * something, so a shared link always shows the filters it sets.
 */
function initiallyCollapsedGroups(filter) {
  const selectionCounts = selectionCountsOf(filter);
  const collapsed = { ...collapsedByDefault, ...storedCollapsedGroups() };
  return Object.fromEntries(
    Object.entries(collapsed).map(([group, closed]) => [group, closed && !selectionCounts[group]]),
  );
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

/**
 * The filter: its title, its groups and the controls around them, as `variant` "sidebar" beside the results or
 * "drawer" on narrow windows, where a footer resets the filter and closes the drawer. It shows the filter of the URL
 * (ResultFilter.js) and writes every change there at once. Nothing selected in a group lets all models through; the
 * options of a group count the models that the other groups let through.
 *
 * `titleId` names the sidebar or the drawer around it; `titleRef` lets the results move the focus to the title.
 * `models` is the unfiltered result, `resultCount` the number of models the filter lets through. `onFold` folds the
 * sidebar away, `onClose` closes the drawer.
 */
export function Filter({ variant, titleId, titleRef, models, repositoryTree, resultCount, onFold, onClose }) {
  const { t } = useTranslation("common");
  const { filter, changeFilter, resetFilter } = useResultFilter();
  // A new search starts the lists over: short, and without a text in their search fields.
  const [searchParams] = useSearchParams();
  const searchTerm = searchParams.get(SearchParams.Query);
  const isFiltered = activeFilterCountOf(filter) > 0;
  // A change of the filter first shows the ticked box and the results; the counts, which change for many options at
  // once, follow in a render of their own that a further click can interrupt.
  const countedFilter = useDeferredValue(filter);
  const counts = useMemo(() => countOptions(models, countedFilter), [models, countedFilter]);
  const hasReferencedModelResults = useMemo(() => models.some((model) => model.isDependOnModelResult), [models]);
  const [collapsedGroups, setCollapsedGroups] = useState(() => initiallyCollapsedGroups(filter));
  // Resetting also drops a date the user is still typing, which lives in the date group until it is complete.
  const [resetCount, setResetCount] = useState(0);
  const groups = useRef(null);
  const keepFocus = useKeptFocus(groups);
  const inDrawer = variant === "drawer";

  // The reset buttons go away or turn disabled without a filter, so the title takes the focus.
  const reset = () => {
    titleRef.current?.focus();
    setResetCount((count) => count + 1);
    resetFilter();
  };

  // Only the group the reader toggles is stored, so a group a link opened keeps its own stored state.
  const toggleGroup = (group) => {
    const collapsed = !collapsedGroups[group];
    setCollapsedGroups({ ...collapsedGroups, [group]: collapsed });
    storePreference(collapsedGroupsKey, { ...storedCollapsedGroups(), [group]: collapsed });
  };

  const groupProps = (group) => ({ open: !collapsedGroups[group], onToggle: () => toggleGroup(group) });
  const changeParam = (param) => (values) => keepFocus(() => changeFilter({ [param]: values }));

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
      <Box ref={groups} sx={inDrawer ? drawerBodyLayout : undefined}>
        {hasReferencedModelResults && (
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
        <RepositoryFilter
          key={`repositories ${searchTerm}`}
          {...groupProps("repositories")}
          models={models}
          repositoryTree={repositoryTree}
          selected={filter.repositories}
          counts={counts.repositories}
          onChange={changeParam(ResultFilterParams.Repositories)}
        />
        <IssuerFilter
          key={`issuers ${searchTerm}`}
          {...groupProps("issuers")}
          models={models}
          selected={filter.issuers}
          counts={counts.issuers}
          onChange={changeParam(ResultFilterParams.Issuers)}
        />
        <SchemaLanguageFilter
          {...groupProps("schemaLanguages")}
          models={models}
          selected={filter.schemaLanguages}
          counts={counts.schemaLanguages}
          onChange={changeParam(ResultFilterParams.SchemaLanguages)}
        />
        <UpdatedFilter
          {...groupProps("updated")}
          key={resetCount}
          from={filter.updatedFrom}
          to={filter.updatedTo}
          onChange={changeFilter}
        />
        <ReferencedModelFilter
          key={`referencedModels ${searchTerm}`}
          {...groupProps("referencedModels")}
          models={models}
          selected={filter.referencedModels}
          counts={counts.referencedModels}
          onChange={changeParam(ResultFilterParams.ReferencedModels)}
        />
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

import dayjs from "dayjs";
import { increase } from "./counts";
import { issuerSelectionOf } from "./issuers";

/**
 * The URL parameters of the filter beside the results. They filter the loaded result in the browser, while the fixed
 * filters of an embedded link (FilterValues.js) go to the backend; the names differ, so one link can hold both.
 *
 * The option groups hold the values a reader selected: nothing selected lets every model through, and a value that a
 * later crawl adds shows up unselected. The `excluded…` parameters of older links are not read, so such a link shows
 * the unfiltered result.
 */
export const ResultFilterParams = {
  /** Names of the repositories whose models stay. */
  Repositories: "repository",
  /** Issuers whose models stay (issuers.js): domains, or single offices such as admin.ch/blw. */
  Issuers: "issuer",
  /** Schema languages whose models stay. */
  SchemaLanguages: "schemaLanguage",
  /** Model names; when given, only models that reference one of them stay. */
  ReferencedModels: "referencedModels",
  /** A period of the last update that ends today (UpdatedChoices), so a shared link moves on with time. */
  UpdatedPeriod: "updated",
  /** First day of the last update, as DATE_FORMAT. Not read together with a period. */
  UpdatedFrom: "updatedFrom",
  /** Last day of the last update, as DATE_FORMAT. Not read together with a period. */
  UpdatedTo: "updatedTo",
  /** "true" hides the models found only because they reference a model that matches the search term. */
  HideReferencedModelResults: "hideReferencedModelResults",
};

/** What the filter offers for the date of the last update. The URL holds the two periods by these values. */
export const UpdatedChoices = {
  Any: "any",
  Last30Days: "30d",
  Last12Months: "12m",
  Range: "range",
};

/** The key under which countOptions counts the models without a date, which every period and range hides. */
export const UNDATED = "undated";

export const DATE_FORMAT = "YYYY-MM-DD";

// A date that the calendar lacks, such as 2025-02-31, would come back as another one.
const readDate = (searchParams, key) => {
  const date = searchParams.get(key);
  return date !== null && dayjs(date).format(DATE_FORMAT) === date ? date : null;
};

// An empty value would select nothing that a model has, and a repeated one would show twice.
const readValues = (searchParams, key) => [...new Set(searchParams.getAll(key).filter(Boolean))];

/** The choice for the date of the last update and the days that each choice with an end covers, `to` null for open. */
function readUpdated(searchParams) {
  const today = dayjs();
  const periods = {
    [UpdatedChoices.Last30Days]: { from: today.subtract(30, "day").format(DATE_FORMAT), to: null },
    [UpdatedChoices.Last12Months]: { from: today.subtract(12, "month").format(DATE_FORMAT), to: null },
  };
  const period = searchParams.get(ResultFilterParams.UpdatedPeriod);
  if (Object.hasOwn(periods, period)) {
    return { updated: period, updatedRanges: periods };
  }
  const from = readDate(searchParams, ResultFilterParams.UpdatedFrom);
  const to = readDate(searchParams, ResultFilterParams.UpdatedTo);
  return from || to
    ? { updated: UpdatedChoices.Range, updatedRanges: { ...periods, [UpdatedChoices.Range]: { from, to } } }
    : { updated: UpdatedChoices.Any, updatedRanges: periods };
}

/**
 * The filter of the URL. `updated` is one of UpdatedChoices, and `updatedRanges` maps the periods, and the range when it
 * is chosen, to their first and last day as DATE_FORMAT, either null for an open end.
 */
export const readResultFilter = (searchParams) => ({
  repositories: readValues(searchParams, ResultFilterParams.Repositories),
  issuers: issuerSelectionOf(searchParams.getAll(ResultFilterParams.Issuers)),
  schemaLanguages: readValues(searchParams, ResultFilterParams.SchemaLanguages),
  referencedModels: readValues(searchParams, ResultFilterParams.ReferencedModels),
  ...readUpdated(searchParams),
  hideReferencedModelResults: searchParams.get(ResultFilterParams.HideReferencedModelResults) === "true",
});

/**
 * The filter parameters of the URL alone, as a query string: it stays the same while other parameters, such as the
 * page or the view, change.
 */
export function resultFilterQueryOf(searchParams) {
  const query = new URLSearchParams();
  Object.values(ResultFilterParams).forEach((key) =>
    searchParams.getAll(key).forEach((value) => query.append(key, value)),
  );
  return query.toString();
}

/** The changes for SearchParams.withChanges that remove every filter beside the results. */
export const noResultFilter = Object.fromEntries(Object.values(ResultFilterParams).map((key) => [key, null]));

/** The changes for SearchParams.withChanges that let models of every date through. */
export const noUpdatedFilter = {
  [ResultFilterParams.UpdatedPeriod]: null,
  [ResultFilterParams.UpdatedFrom]: null,
  [ResultFilterParams.UpdatedTo]: null,
};

/** The number of values the filter selects in each group, as the group's badge shows it; a period counts as one. */
export const selectionCountsOf = (filter) => ({
  repositories: filter.repositories.length,
  issuers: filter.issuers.length,
  schemaLanguages: filter.schemaLanguages.length,
  updated: filter.updated === UpdatedChoices.Any ? 0 : 1,
  referencedModels: filter.referencedModels.length,
});

/** The number of filters that narrow the result, one per selected value: as many as the chips above the results. */
export const activeFilterCountOf = (filter) =>
  Object.values(selectionCountsOf(filter)).reduce((sum, count) => sum + count, 0) +
  (filter.hideReferencedModelResults ? 1 : 0);

/** The names of the models that a model references, each once. */
export const referencedModelsOf = (model) => [...new Set(model.dependsOnModel)].filter(Boolean);

/** Whether the model's day lies in the range, both ends included. A model without a date lies in none. */
const isUpdatedWithin = ({ updatedDay }, { from, to }) =>
  updatedDay !== null && (from === null || updatedDay >= from) && (to === null || updatedDay <= to);

/** The values a model has in each group that shows how many models its values let through. */
const countedValuesOf = {
  repositories: (model) => [model.repositoryName],
  // An issuer counts for its domain and for its office; a model without one has no office.
  issuers: ({ issuerParts: { domain, office } }) => (office ? [domain, office] : [domain]),
  schemaLanguages: (model) => [model.schemaLanguage],
  referencedModels: referencedModelsOf,
  updated: (model, { updatedRanges }) => [
    UpdatedChoices.Any,
    ...(model.updatedDay === null ? [UNDATED] : []),
    ...Object.keys(updatedRanges).filter((choice) => isUpdatedWithin(model, updatedRanges[choice])),
  ],
  // Whether the model was found only through a model it references.
  directHits: (model) => [model.isDependOnModelResult],
};

const isAnySelected = (selected, values) => selected.length === 0 || values.some((value) => selected.includes(value));

/**
 * What each group of the filter asks of a model: within a group one of the selected values is enough, and a model
 * passes the filter when it passes every group.
 */
const groupTests = {
  repositories: (model, filter) => isAnySelected(filter.repositories, countedValuesOf.repositories(model)),
  issuers: (model, filter) => isAnySelected(filter.issuers, countedValuesOf.issuers(model)),
  schemaLanguages: (model, filter) => isAnySelected(filter.schemaLanguages, countedValuesOf.schemaLanguages(model)),
  referencedModels: (model, filter) => isAnySelected(filter.referencedModels, countedValuesOf.referencedModels(model)),
  updated: (model, { updated, updatedRanges }) =>
    updated === UpdatedChoices.Any || isUpdatedWithin(model, updatedRanges[updated]),
  directHits: (model, filter) => !(filter.hideReferencedModelResults && model.isDependOnModelResult),
};

const failedGroupsOf = (model, filter) => Object.keys(groupTests).filter((group) => !groupTests[group](model, filter));

/** Returns the models that pass the filter, in their order. */
export const filterModels = (models, filter) => models.filter((model) => failedGroupsOf(model, filter).length === 0);

/**
 * The number of models per value in each group, a Map per group. A value counts the models that pass the filters of the
 * other groups, so it tells what selecting the value adds, and the values of one group stay selectable side by side.
 * For the date of the last update the values are UpdatedChoices and UNDATED, for the direct hits whether a model was
 * found only through one it references. A range has a number, possibly 0, only while the filter holds one.
 */
export function countOptions(models, filter) {
  const counts = Object.fromEntries(Object.keys(countedValuesOf).map((group) => [group, new Map()]));
  Object.keys(filter.updatedRanges).forEach((choice) => counts.updated.set(choice, 0));
  models.forEach((model) => {
    const failedGroups = failedGroupsOf(model, filter);
    Object.entries(countedValuesOf)
      .filter(([group]) => failedGroups.every((failedGroup) => failedGroup === group))
      .forEach(([group, valuesOf]) => valuesOf(model, filter).forEach((value) => increase(counts[group], value)));
  });
  return counts;
}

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
  /** First day of the last update, as DATE_FORMAT. */
  UpdatedFrom: "updatedFrom",
  /** Last day of the last update, as DATE_FORMAT. */
  UpdatedTo: "updatedTo",
  /** "true" hides the models found only because they reference a model that matches the search term. */
  HideReferencedModelResults: "hideReferencedModelResults",
};

export const DATE_FORMAT = "YYYY-MM-DD";
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const readDate = (searchParams, key) => {
  const date = searchParams.get(key);
  return datePattern.test(date) ? date : null;
};

// An empty value would select nothing that a model has, and a repeated one would show twice.
const readValues = (searchParams, key) => [...new Set(searchParams.getAll(key).filter(Boolean))];

export const readResultFilter = (searchParams) => ({
  repositories: readValues(searchParams, ResultFilterParams.Repositories),
  issuers: issuerSelectionOf(searchParams.getAll(ResultFilterParams.Issuers)),
  schemaLanguages: readValues(searchParams, ResultFilterParams.SchemaLanguages),
  referencedModels: readValues(searchParams, ResultFilterParams.ReferencedModels),
  updatedFrom: readDate(searchParams, ResultFilterParams.UpdatedFrom),
  updatedTo: readDate(searchParams, ResultFilterParams.UpdatedTo),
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

/** The number of values the filter selects in each group, as the group's badge shows it; a date range counts as one. */
export const selectionCountsOf = (filter) => ({
  repositories: filter.repositories.length,
  issuers: filter.issuers.length,
  schemaLanguages: filter.schemaLanguages.length,
  updated: filter.updatedFrom || filter.updatedTo ? 1 : 0,
  referencedModels: filter.referencedModels.length,
});

/** The number of filters that narrow the result, one per selected value: as many as the chips above the results. */
export const activeFilterCountOf = (filter) =>
  Object.values(selectionCountsOf(filter)).reduce((sum, count) => sum + count, 0) +
  (filter.hideReferencedModelResults ? 1 : 0);

/** The names of the models that a model references, each once. */
export const referencedModelsOf = (model) => [...new Set(model.dependsOnModel)].filter(Boolean);

/** The values a model has in each group whose options show how many models they let through. */
const countedValuesOf = {
  repositories: (model) => [model.repositoryName],
  // An issuer counts for its domain and for its office; a model without one has no office.
  issuers: ({ issuerParts: { domain, office } }) => (office ? [domain, office] : [domain]),
  schemaLanguages: (model) => [model.schemaLanguage],
  referencedModels: referencedModelsOf,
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
  updated: (model, filter) => isUpdatedBetween(model, filter.updatedFrom, filter.updatedTo),
  directHits: (model, filter) => !(filter.hideReferencedModelResults && model.isDependOnModelResult),
};

const failedGroupsOf = (model, filter) => Object.keys(groupTests).filter((group) => !groupTests[group](model, filter));

/** Returns the models that pass the filter, in their order. */
export const filterModels = (models, filter) => models.filter((model) => failedGroupsOf(model, filter).length === 0);

/**
 * The number of models per value in each group with options, a Map per group. A value counts the models that pass the
 * filters of the other groups, so it tells what selecting the value adds, and the values of one group stay selectable
 * side by side.
 */
export function countOptions(models, filter) {
  const counts = Object.fromEntries(Object.keys(countedValuesOf).map((group) => [group, new Map()]));
  models.forEach((model) => {
    const failedGroups = failedGroupsOf(model, filter);
    Object.entries(countedValuesOf)
      .filter(([group]) => failedGroups.every((failedGroup) => failedGroup === group))
      .forEach(([group, valuesOf]) => valuesOf(model).forEach((value) => increase(counts[group], value)));
  });
  return counts;
}

/** Compares local calendar days, both ends included. A model without a date fails any range. */
function isUpdatedBetween(model, from, to) {
  if (from === null && to === null) {
    return true;
  }
  if (!model.publishingDate) {
    return false;
  }
  const day = dayjs(model.publishingDate).format(DATE_FORMAT);
  return (from === null || day >= from) && (to === null || day <= to);
}

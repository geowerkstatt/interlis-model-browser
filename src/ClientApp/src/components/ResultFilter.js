import dayjs from "dayjs";

/**
 * The URL parameters of the filter panel. They filter the loaded result in the browser, while the fixed filters of
 * an embedded link (FilterValues) go to the backend. The checkbox groups hold what is unchecked, so the default,
 * everything checked, needs no parameter, and an option that a later crawl adds shows up checked.
 */
export const ResultFilterParams = {
  /** Repository names whose models are hidden. */
  ExcludedRepositories: "excludedRepositories",
  /** Issuers whose models are hidden; NO_ISSUER stands for models without one. */
  ExcludedIssuers: "excludedIssuers",
  ExcludedSchemaLanguages: "excludedSchemaLanguages",
  /** Model names; when given, only models that reference one of them stay. */
  ReferencedModels: "referencedModels",
  /** First day of the last update, as DATE_FORMAT. */
  UpdatedFrom: "updatedFrom",
  /** Last day of the last update, as DATE_FORMAT. */
  UpdatedTo: "updatedTo",
  /** "true" hides the models found only because they reference a model that matches the search term. */
  HideReferencedModelResults: "hideReferencedModelResults",
};

export const NO_ISSUER = "-";
export const DATE_FORMAT = "YYYY-MM-DD";
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const readDate = (searchParams, key) => {
  const date = searchParams.get(key);
  return datePattern.test(date) ? date : null;
};

export const readResultFilter = (searchParams) => ({
  excludedRepositories: searchParams.getAll(ResultFilterParams.ExcludedRepositories),
  excludedIssuers: searchParams.getAll(ResultFilterParams.ExcludedIssuers),
  excludedSchemaLanguages: searchParams.getAll(ResultFilterParams.ExcludedSchemaLanguages),
  referencedModels: searchParams.getAll(ResultFilterParams.ReferencedModels),
  updatedFrom: readDate(searchParams, ResultFilterParams.UpdatedFrom),
  updatedTo: readDate(searchParams, ResultFilterParams.UpdatedTo),
  hideReferencedModelResults: searchParams.get(ResultFilterParams.HideReferencedModelResults) === "true",
});

export const hasResultFilter = (searchParams) => Object.values(ResultFilterParams).some((key) => searchParams.has(key));

/** The changes for SearchParams.withChanges that remove every filter of the panel. */
export const noResultFilter = Object.fromEntries(Object.values(ResultFilterParams).map((key) => [key, null]));

export const issuerOf = (model) => model.issuer ?? NO_ISSUER;

/** Returns the models that pass the filter, in their order. */
export function filterModels(models, repositoryTree, filter) {
  const hiddenModelIds = modelIdsOf(repositoryTree, filter.excludedRepositories);
  return models.filter(
    (model) =>
      !hiddenModelIds.has(model.id) &&
      !filter.excludedIssuers.includes(issuerOf(model)) &&
      !filter.excludedSchemaLanguages.includes(model.schemaLanguage) &&
      (filter.referencedModels.length === 0 ||
        model.dependsOnModel.some((name) => filter.referencedModels.includes(name))) &&
      isUpdatedBetween(model, filter.updatedFrom, filter.updatedTo) &&
      !(filter.hideReferencedModelResults && model.isDependOnModelResult),
  );
}

/** The ids of the models that the named repositories hold themselves, without those of subsidiary repositories. */
function modelIdsOf(repositoryTree, repositoryNames) {
  const ids = new Set();
  const visit = (repository) => {
    if (repositoryNames.includes(repository.name)) {
      repository.models.forEach((model) => ids.add(model.id));
    }
    repository.subsidiarySites.forEach(visit);
  };
  if (repositoryTree && repositoryNames.length > 0) {
    visit(repositoryTree);
  }
  return ids;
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

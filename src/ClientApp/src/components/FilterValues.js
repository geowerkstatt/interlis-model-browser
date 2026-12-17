/**
 * The URL parameters of the fixed filters of an embedded link. Every search and suggestion request sends them to the
 * backend, and the filter panel cannot remove them; it has its own parameters (ResultFilter.js).
 */
export const FilterValues = {
  RepositoryNames: "repositoryNames",
  Issuers: "issuers",
  SchemaLanguages: "schemaLanguages",
  DependsOnModels: "dependsOnModels",
};

/** Reads the fixed filters from the URL in the shape the search hooks take: every key maps to an array. */
export const readFilters = (searchParams) =>
  Object.fromEntries(Object.values(FilterValues).map((key) => [key, searchParams.getAll(key)]));

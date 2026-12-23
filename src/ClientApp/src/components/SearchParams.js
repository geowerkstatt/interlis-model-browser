import { FilterValues } from "./FilterValues";
import { ResultFilterParams } from "./filter/ResultFilter";

/**
 * The URL parameters of the search page besides the filters. The URL is the only place that holds the search, so a
 * reload, a shared link and the way back from a detail page all show the same results.
 */
export const SearchParams = {
  /** The search term. Without it there is no search; an empty one finds all models. */
  Query: "query",
  /** "true" hides the filter panel, for embedded links. */
  HideFilter: "hideFilter",
  /** TABLE_VIEW shows the results as a table, otherwise as a list. */
  View: "view",
  /** The 1-based page of the current view. */
  Page: "page",
  /** The rows per page of the table view, when changed from the default. */
  PageSize: "pageSize",
};

export const TABLE_VIEW = "table";
export const LIST_PAGE_SIZE = 10;
export const TABLE_PAGE_SIZES = [10, 25, 50, 100];
// Few enough rows that the table's sideways scrollbar, below its last row, stays within reach.
const DEFAULT_TABLE_PAGE_SIZE = 10;

// Every search keeps the fixed filters of an embedded link and how the results are shown, and starts on page one.
const keptBySearch = [
  ...Object.values(FilterValues),
  SearchParams.HideFilter,
  SearchParams.View,
  SearchParams.PageSize,
];

/**
 * Returns the search parameters of a new search for `query`. A new search keeps the filter beside the results, also a
 * value that the new result lacks, which the filter then shows with no models. null removes the search and its filter.
 */
export function startSearch(searchParams, query) {
  const kept = query === null ? keptBySearch : [...keptBySearch, ...Object.values(ResultFilterParams)];
  const next = new URLSearchParams();
  if (query !== null) {
    next.set(SearchParams.Query, query);
  }
  searchParams.forEach((value, key) => {
    if (kept.includes(key)) {
      next.append(key, value);
    }
  });
  return next;
}

/**
 * Returns a copy of the search parameters with the changes applied: each value replaces all values of its key, an
 * array as one value per item. null, undefined, false, "" and [] remove the key.
 */
export function withChanges(searchParams, changes) {
  const next = new URLSearchParams(searchParams);
  Object.entries(changes).forEach(([key, value]) => {
    next.delete(key);
    [value]
      .flat()
      .filter((item) => item !== null && item !== undefined && item !== false && item !== "")
      .forEach((item) => next.append(key, String(item)));
  });
  return next;
}

/** The page the URL asks for; anything but a positive whole number means the first page. */
export function readPage(searchParams) {
  const page = Number(searchParams.get(SearchParams.Page));
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** The rows per page of the table view; a size the table does not offer means the default. */
export function readTablePageSize(searchParams) {
  const pageSize = Number(searchParams.get(SearchParams.PageSize));
  return TABLE_PAGE_SIZES.includes(pageSize) ? pageSize : DEFAULT_TABLE_PAGE_SIZE;
}

/** The value of the page size parameter: none for the default size. */
export const tablePageSizeParam = (pageSize) => (pageSize === DEFAULT_TABLE_PAGE_SIZE ? null : pageSize);

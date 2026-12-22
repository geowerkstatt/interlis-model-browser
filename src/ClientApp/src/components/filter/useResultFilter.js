import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { SearchParams, withChanges } from "../SearchParams";
import { noResultFilter, readResultFilter, resultFilterQueryOf } from "./ResultFilter";

/**
 * The filter of the URL (ResultFilter.js) and the ways to change it. The filter keeps its identity while only other
 * parameters change, such as the page, so the counts and options computed from it stay as they are. A change replaces
 * the history entry, so the back button leaves the search instead of undoing filters one by one, and it starts the
 * results over on their first page, as the filter may have shrunk them below the current one.
 */
export function useResultFilter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filterQuery = resultFilterQueryOf(searchParams);
  const filter = useMemo(() => readResultFilter(new URLSearchParams(filterQuery)), [filterQuery]);

  const changeFilter = (changes) =>
    setSearchParams(withChanges(searchParams, { ...changes, [SearchParams.Page]: null }), { replace: true });
  const resetFilter = () => changeFilter(noResultFilter);

  return { filter, changeFilter, resetFilter };
}

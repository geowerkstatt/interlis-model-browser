import { useMemo } from "react";
import { findOptions, toggleValue } from "./options";
import { OptionSearch, useOptionSearch } from "./OptionSearch";
import { ShortList } from "./ShortList";

/**
 * The options of one group of the filter (options.js) as checkboxes, in the order given. onChange gets the new list of
 * selected values, which `toggle` makes of the old one, the clicked value and whether it is now checked.
 *
 * With more options or suboptions than `limit`, the group shows short lists first (ShortList) and a field that searches
 * all of them (OptionSearch), whose texts are `searchTexts`. Without a `limit` it shows all its options.
 */
export function FilterOptions({ options, selected, limit = Infinity, searchTexts, toggle = toggleValue, onChange }) {
  const search = useOptionSearch();
  const { text, term } = search;
  const hits = useMemo(() => (term === "" ? options : findOptions(options, term)), [options, term]);
  const isLong = [options, ...options.map(({ subOptions = [] }) => subOptions)].some((list) => list.length > limit);

  return (
    <>
      {/* A field that holds text stays, also when unticking a value leaves only short lists. */}
      {(isLong || text !== "") && <OptionSearch search={search} texts={searchTexts} hits={hits} />}
      <ShortList
        options={hits}
        limit={limit}
        term={term}
        onToggle={(value, isChecked) => onChange(toggle(selected, value, isChecked))}
      />
    </>
  );
}

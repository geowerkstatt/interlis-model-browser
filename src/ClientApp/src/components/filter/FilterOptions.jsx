import { useMemo } from "react";
import { FilterOption } from "./FilterOption";
import { isHit } from "./options";
import { OptionSearch, useOptionSearch } from "./OptionSearch";
import { ShortList } from "./ShortList";

/**
 * The options of one group of the filter as a flat list of checkboxes (FilterOption). `options` are
 * { value, label, detail, count } in the order to show; onChange gets the new list of selected values.
 *
 * A group with more options than `limit` shows a short list first (ShortList) and a field that searches among all of
 * them (OptionSearch), whose texts are `searchTexts`. Without a `limit` it shows all its options.
 */
export function FilterOptions({ options, selected, limit = Infinity, searchTexts, onChange }) {
  const search = useOptionSearch();
  const { term } = search;
  const hits = useMemo(
    () =>
      options
        .filter((option) => term === "" || isHit(option, term))
        .map((option) => ({ ...option, isSelected: selected.includes(option.value) })),
    [options, selected, term],
  );

  const toggle = (value, isChecked) =>
    onChange(isChecked ? [...selected, value] : selected.filter((selectedValue) => selectedValue !== value));

  return (
    <>
      {/* A field that holds text stays, also when unticking a value leaves no more options than the limit. */}
      {(options.length > limit || search.text !== "") && (
        <OptionSearch search={search} texts={searchTexts} hitCount={hits.length} />
      )}
      <ShortList options={hits} limit={limit} showsAll={term !== ""} onToggle={toggle}>
        {({ value, label, detail, count, isSelected }, onToggle) => (
          <FilterOption
            key={value}
            value={value}
            label={label}
            detail={detail}
            count={count}
            term={term}
            isSelected={isSelected}
            onToggle={onToggle}
          />
        )}
      </ShortList>
    </>
  );
}

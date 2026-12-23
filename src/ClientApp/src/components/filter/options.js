import { foldText } from "../textSearch";

/**
 * What the groups of the filter do with their options, { value, label, detail, count, isSelected, isPartial }: `detail`
 * is an address or several on lines of their own, `count` the number of models the option lets through under the filters
 * of the other groups, and `isPartial` marks an option of which only a part is selected. An option can have
 * `subOptions`, which show below it when `showsSubOptions` is true.
 */

/** The part of an option that is the same in every group. `counts` maps the values of the group to their counts. */
export const optionOf = (value, selected, counts) => ({
  value,
  count: counts.get(value) ?? 0,
  isSelected: selected.includes(value),
});

/** The selected values after the reader ticks or unticks one. */
export const toggleValue = (selected, value, isChecked) =>
  isChecked ? [...selected, value] : selected.filter((other) => other !== value);

const isHit = ({ label, detail }, term) =>
  foldText(label).includes(term) || (!!detail && foldText(detail).includes(term));

/**
 * The options whose label or detail holds the term, which is folded already (foldText). An option found only by its
 * suboptions shows with those, or, when it has a single one that does not show below it, with the address of that one.
 */
export const findOptions = (options, term) =>
  options.flatMap((option) => {
    if (isHit(option, term)) {
      return [option];
    }
    const subHits = (option.subOptions ?? []).filter((subOption) => isHit(subOption, term));
    if (subHits.length === 0) {
      return [];
    }
    return option.subOptions.length === 1 && !option.showsSubOptions
      ? [{ ...option, detail: subHits[0].detail || subHits[0].label }]
      : [{ ...option, subOptions: subHits, showsSubOptions: true }];
  });

/** The number of shown options that hold the term, without those that only head their suboptions. */
export const countHits = (options, term) =>
  options
    .flatMap((option) => (option.showsSubOptions ? [option, ...option.subOptions] : [option]))
    .filter((option) => isHit(option, term)).length;

/**
 * The options a long list shows before the reader asks for all of them, in their order: `limit` options, first of all
 * those with models, so that the filters of the other groups never leave only options without any. Which ones these are
 * does not depend on the selection, so a click in the list moves nothing in it. Selected options and those of
 * `keptValues` show in addition.
 */
export function shortListOf(options, limit, keptValues) {
  const withModels = options.filter(({ count }) => count > 0);
  const withoutModels = options.filter(({ count }) => count === 0);
  const places = new Set([...withModels, ...withoutModels].slice(0, limit));
  return options.filter(
    (option) => places.has(option) || option.isSelected || option.isPartial || keptValues.includes(option.value),
  );
}

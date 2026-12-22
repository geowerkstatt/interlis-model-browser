import { foldText } from "../textSearch";

/**
 * What the groups of the filter do with their options, { value, label, detail, count, isSelected, isPartial }: `detail`
 * is an address or several on lines of their own, `count` the number of models the option lets through under the filters
 * of the other groups, and `isPartial` marks an option of which only a part is selected.
 */

/** Whether the option's label or detail holds the term, which is folded already (foldText). */
export const isHit = ({ label, detail }, term) =>
  foldText(label).includes(term) || (!!detail && foldText(detail).includes(term));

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

import { FormGroup } from "@mui/material";
import { useStableCallback } from "../useStableCallback";
import { FilterOption } from "./FilterOption";

/**
 * The options of one group of the filter as a flat list of checkboxes (FilterOption). `options` are
 * { value, label, detail, count } in the order to show; onChange gets the new list of selected values.
 */
export function FilterOptions({ id, options, selected, onChange }) {
  const toggle = useStableCallback((value, checked) =>
    onChange(checked ? [...selected, value] : selected.filter((selectedValue) => selectedValue !== value)),
  );

  return (
    <FormGroup>
      {options.map((option, index) => (
        <FilterOption
          key={option.value}
          value={option.value}
          label={option.label}
          detail={option.detail}
          detailId={option.detail ? `${id}-option-${index}-detail` : undefined}
          count={option.count}
          isSelected={selected.includes(option.value)}
          onToggle={toggle}
        />
      ))}
    </FormGroup>
  );
}

import { Fragment, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Box, Button, FormGroup } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useStableCallback } from "../useStableCallback";
import { FilterOption } from "./FilterOption";
import { shortListOf } from "./options";

// Without wrapping, a long address cannot widen the list beyond the sidebar.
const listLayout = { flexWrap: "nowrap" };
// Suboptions hang on a line below the middle of their option's box, their own boxes in line with its label.
const subListLayout = {
  display: "flex",
  flexDirection: "column",
  ml: 2,
  pl: 4.5,
  mb: 2,
  borderLeft: 2,
  borderColor: "border.default",
};
// The text of the button lines up with the checkboxes above it.
const buttonLayout = { alignSelf: "flex-start", ml: -2 };

/**
 * A list of options (options.js), each with its suboptions in a list of their own. While it is longer than `limit`, it
 * shows only some of them (shortListOf) and a button that shows them all and folds the list again. An option that the
 * reader unticks in the short list keeps its place until the list is folded, so a wrong click can be undone at once.
 * With a search `term`, every option shows, without the button.
 */
export function ShortList({ options, limit, term, onToggle }) {
  const { t } = useTranslation("common");
  const list = useRef(null);
  const button = useRef(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [keptValues, setKeptValues] = useState([]);
  const isSearching = term !== "";
  const shownOptions = isSearching || isExpanded ? options : shortListOf(options, limit, keptValues);

  const toggle = useStableCallback((value, isChecked) => {
    if (!isChecked && !isSearching) {
      setKeptValues((values) => [...values, value]);
    }
    onToggle(value, isChecked);
  });

  // The button ends up below all the options, so the focus goes to the first new one that can be ticked, if any.
  const expand = () => {
    const boxes = () => [...list.current.querySelectorAll("input")];
    const shownBefore = new Set(boxes().map((box) => box.value));
    flushSync(() => setIsExpanded(true));
    boxes()
      .find((box) => !box.disabled && !shownBefore.has(box.value))
      ?.focus();
  };

  // The button moves up with the end of the list, possibly out of sight.
  const fold = () => {
    flushSync(() => {
      setIsExpanded(false);
      setKeptValues([]);
    });
    button.current.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <FormGroup ref={list} sx={listLayout}>
        {shownOptions.map(({ subOptions, showsSubOptions, ...option }) => (
          <Fragment key={option.value}>
            <FilterOption {...option} term={term} onToggle={toggle} />
            {showsSubOptions && (
              <Box role="group" aria-label={option.label} sx={subListLayout}>
                <ShortList options={subOptions} limit={limit} term={term} onToggle={onToggle} />
              </Box>
            )}
          </Fragment>
        ))}
      </FormGroup>
      {!isSearching && options.length > limit && (
        <Button ref={button} variant="text" size="small" onClick={isExpanded ? fold : expand} sx={buttonLayout}>
          {isExpanded ? t("show-fewer") : t("show-all", { count: options.length })}
        </Button>
      )}
    </>
  );
}

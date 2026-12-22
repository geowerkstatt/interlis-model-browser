import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button, FormGroup } from "@mui/material";
import { useTranslation } from "react-i18next";
import { useStableCallback } from "../useStableCallback";
import { shortListOf } from "./options";

// Without wrapping, a long address cannot widen the list beyond the sidebar.
const listLayout = { flexWrap: "nowrap" };
// The text of the button lines up with the checkboxes above it.
const buttonLayout = { alignSelf: "flex-start", ml: -2 };

/**
 * A list of options (options.js) that shows only some of them while it is longer than `limit` (shortListOf), with a
 * button below it that shows them all and folds the list again. An option that the reader unticks in the short list
 * keeps its place until the list is folded, so a wrong click can be undone at once. `showsAll` shows every option
 * without the button, for the hits of a search.
 *
 * `children` renders an option; it gets the option and the function to call with its value and whether it is now
 * checked, which stays the same across renders. `onToggle` gets both in turn.
 */
export function ShortList({ options, limit, showsAll, onToggle, children }) {
  const { t } = useTranslation("common");
  const list = useRef(null);
  const button = useRef(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [keptValues, setKeptValues] = useState([]);
  const shownOptions = showsAll || isExpanded ? options : shortListOf(options, limit, keptValues);

  const toggle = useStableCallback((value, isChecked) => {
    if (!isChecked && !showsAll) {
      setKeptValues((values) => [...values, value]);
    }
    onToggle(value, isChecked);
  });

  // The button ends up below all the options, so the focus goes to the first one that was not there before, if any of
  // them can be ticked. flushSync renders them first.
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
        {shownOptions.map((option) => children(option, toggle))}
      </FormGroup>
      {!showsAll && options.length > limit && (
        <Button ref={button} variant="text" size="small" onClick={isExpanded ? fold : expand} sx={buttonLayout}>
          {isExpanded ? t("show-fewer") : t("show-all", { count: options.length })}
        </Button>
      )}
    </>
  );
}

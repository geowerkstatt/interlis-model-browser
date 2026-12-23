import { useDeferredValue, useRef, useState } from "react";
import { IconButton, InputAdornment, TextField, Tooltip, Typography } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { useTranslation } from "react-i18next";
import { foldText } from "../textSearch";
import { visuallyHidden } from "../visuallyHidden";
import { countHits } from "./options";

const iconLayout = { fontSize: 20, color: "text.subtle" };
const noHitsLayout = { py: 1.5, color: "text.secondary", overflowWrap: "anywhere" };

/**
 * The state of a search among the options of a group. `text` is what the field shows; `searchedText` and `term`, the
 * same folded for comparing (foldText), follow in a render of their own, so typing never waits for a long list. `term`
 * is empty without a search.
 */
export function useOptionSearch() {
  const [text, setText] = useState("");
  const searchedText = useDeferredValue(text).trim();
  return { text, setText, searchedText, term: foldText(searchedText) };
}

/**
 * The field that searches among the options of a group. `search` comes from useOptionSearch, `texts` holds the
 * translation keys of its `label` and of its message `noHits`, and `hits` are the options found, whose number
 * screen readers hear. Escape and the button in the field clear it; while it holds text, Escape does nothing else, such
 * as closing the drawer around it.
 */
export function OptionSearch({ search, texts, hits }) {
  const { t } = useTranslation("common");
  const input = useRef(null);
  const { text, setText, searchedText, term } = search;
  const hitCount = term === "" ? null : countHits(hits, term);
  const hasNoHits = hitCount === 0;

  // The button goes away with the text, so the focus moves on to the field.
  const clear = () => {
    setText("");
    input.current?.focus();
  };

  const clearOnEscape = (event) => {
    if (event.key === "Escape" && text !== "") {
      event.stopPropagation();
      clear();
    }
  };

  return (
    <>
      <TextField
        inputRef={input}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={clearOnEscape}
        placeholder={t(texts.label)}
        autoComplete="off"
        slotProps={{
          htmlInput: { "aria-label": t(texts.label) },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {text === "" ? (
                  <SearchRoundedIcon sx={iconLayout} />
                ) : (
                  <Tooltip title={t("clear-search-text")}>
                    <IconButton edge="end" onClick={clear}>
                      <CloseRoundedIcon />
                    </IconButton>
                  </Tooltip>
                )}
              </InputAdornment>
            ),
          },
        }}
      />
      <Typography aria-live="polite" sx={hasNoHits ? noHitsLayout : visuallyHidden}>
        {hasNoHits && t(texts.noHits, { term: searchedText, interpolation: { escapeValue: false } })}
        {hitCount > 0 && t("hit-count", { count: hitCount })}
      </Typography>
    </>
  );
}

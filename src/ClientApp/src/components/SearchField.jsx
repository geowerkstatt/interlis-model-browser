import { useImperativeHandle, useRef } from "react";
import { Autocomplete, Box, Button, IconButton, InputAdornment, TextField, Tooltip } from "@mui/material";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { useTranslation } from "react-i18next";

/**
 * The search form: a text field with the clear and search buttons inside it and model names suggested below it. The
 * theme styles it as <Autocomplete size="large">. It takes the width of its container. The home page and the results
 * show the same element at different widths, so it stays mounted while the page changes between them.
 *
 * `text` is what the field shows; `onTextChange` gets what the user types. `onSearch` gets the term to search for,
 * from the search button, the Enter key or a chosen suggestion. The clear button shows while `showClear` is true and
 * calls `onClear`. `ref` gets `focus()`, which puts the keyboard focus into the field, for controls that disappear when
 * the page changes.
 */
export function SearchField({ text, suggestions, showClear, onTextChange, onSearch, onClear, ref }) {
  const { t } = useTranslation("common");
  const inputRef = useRef(null);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);

  const submit = (event) => {
    event.preventDefault();
    onSearch(text);
  };

  // The clear button disappears with the text, so the focus moves on to the field rather than getting lost.
  const clear = () => {
    onClear();
    inputRef.current?.focus();
  };

  return (
    <Box component="form" role="search" name="search-form" onSubmit={submit}>
      <Autocomplete
        freeSolo
        disableClearable
        size="large"
        inputValue={text}
        value={null}
        onChange={(event, option, reason) => {
          // Enter on typed text submits the form, which searches.
          if (reason === "selectOption") {
            onSearch(option);
          }
        }}
        onInputChange={(event, newText, reason) => {
          if (reason === "input") {
            onTextChange(newText);
          }
        }}
        options={suggestions}
        renderOption={({ key, ...optionProps }, option, { inputValue }) => (
          <li key={key} {...optionProps}>
            {/* One inline box: as separate flex items, the parts would be read as separate words. */}
            <span>
              <MarkedMatch text={option} term={inputValue} />
            </span>
          </li>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            inputRef={inputRef}
            placeholder={t("search-instructions")}
            slotProps={{
              ...params.slotProps,
              htmlInput: { ...params.slotProps.htmlInput, "aria-label": t("search-instructions") },
              input: {
                ...params.slotProps.input,
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded />
                  </InputAdornment>
                ),
                endAdornment: (
                  <>
                    {showClear && (
                      <Tooltip title={t("clear-search-text")}>
                        <IconButton onClick={clear}>
                          <CloseRounded />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Button type="submit" variant="contained" size="large" endIcon={<ArrowForwardRounded />}>
                      {t("search")}
                    </Button>
                  </>
                ),
              },
            }}
          />
        )}
      />
    </Box>
  );
}

/** The text with the first occurrence of the term, in any case, marked. */
function MarkedMatch({ text, term }) {
  const trimmedTerm = term.trim();
  const start = trimmedTerm === "" ? -1 : text.toLowerCase().indexOf(trimmedTerm.toLowerCase());
  if (start === -1) {
    return text;
  }
  const end = start + trimmedTerm.length;
  return (
    <>
      {text.slice(0, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

import { useState } from "react";
import { useSearchParams } from "react-router";
import { Autocomplete, Box, Button, CircularProgress, IconButton, TextField, Tooltip, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import { Results } from "./Results";
import { readFilters } from "./FilterValues";
import { SearchParams, startSearch } from "./SearchParams";
import { useLoadSearchResults, useSearchResults, useSuggestions } from "../queries";

const noModels = [];

export function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get(SearchParams.Query);
  // Text typed but not yet searched for, together with the search term it was typed over. Once the URL brings
  // another search, for example with the back button, the field shows that search's term instead.
  const [typed, setTyped] = useState({ text: null, over: query });
  const typedText = typed.over === query ? typed.text : null;
  const filters = readFilters(searchParams);
  const inputText = typedText ?? query ?? "";
  const searchResults = useSearchResults(query, filters);
  const loadSearchResults = useLoadSearchResults();
  // Only typed text asks for suggestions, not the term of a search already made.
  const searchOptions = useSuggestions(typedText ?? "", filters);

  const { t } = useTranslation("common");

  // A failed search shows zero models, as a search without matches does. When only refreshing cached results
  // failed, the query keeps them, and they stay on screen.
  const models = searchResults.data?.models ?? (searchResults.isError ? noModels : null);

  // Repeating the current search adds no history entry, so the back button never seems to do nothing.
  function navigateToSearch(term) {
    const next = startSearch(searchParams, term);
    setTyped({ text: null, over: term });
    setSearchParams(next, { replace: next.toString() === searchParams.toString() });
  }

  function search(term) {
    navigateToSearch(term);
    // Searching the same term again leaves the query key as it is, so TanStack Query has no reason of its own to load
    // it again. loadSearchResults loads a failed or outdated search anew, judged at this moment rather than at the
    // last render, and joins a request still running. The result list shows its outcome, a failure included.
    if (term === query) {
      loadSearchResults(term, filters).catch(() => {});
    }
  }

  const onSubmit = (event) => {
    event.preventDefault();
    search(inputText);
  };

  const clear = () => navigateToSearch(null);

  return (
    <Box name="home">
      <form onSubmit={onSubmit} name="search-form">
        <Stack direction="row" sx={{ mt: 40, justifyContent: "space-between", alignItems: "stretch" }}>
          <Autocomplete
            freeSolo
            inputValue={inputText}
            value={null}
            onChange={(event, option, reason) => {
              // Enter on typed text submits the form, which searches.
              if (reason === "selectOption") {
                search(option);
              }
            }}
            onInputChange={(event, newInputValue, reason) => {
              if (reason === "input") {
                setTyped({ text: newInputValue, over: query });
              }
            }}
            options={searchOptions}
            fullWidth
            renderInput={(params) => (
              <TextField
                {...params}
                margin="normal"
                fullWidth
                label={t("search-instructions")}
                variant="outlined"
                slotProps={{
                  ...params.slotProps,
                  input: {
                    ...params.slotProps.input,
                    style: {
                      padding: 10,
                    },
                    startAdornment: <SearchIcon color="disabled" />,
                    endAdornment: (
                      <Tooltip title={t("reset-search")}>
                        <IconButton
                          sx={{ visibility: inputText !== "" || models?.length > 0 ? "visible" : "hidden" }}
                          onClick={clear}
                        >
                          <ClearIcon />
                        </IconButton>
                      </Tooltip>
                    ),
                  },
                }}
              />
            )}
          />
          <Button
            sx={{
              marginLeft: "-5px",
              marginBottom: "8px",
              marginTop: "16px",
              borderTopLeftRadius: 0,
              borderBottomLeftRadius: 0,
            }}
            type="submit"
            variant="contained"
            aria-label="search"
            color="primary"
          >
            {t("search")}
          </Button>
        </Stack>
      </form>
      {searchResults.isLoading && (
        <Box sx={{ mt: 20 }}>
          <CircularProgress />
        </Box>
      )}
      {models !== null && <Results models={models} repositoryTree={searchResults.data?.repositoryTree} />}
    </Box>
  );
}

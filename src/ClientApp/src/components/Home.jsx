import { useState } from "react";
import { useSearchParams, useLocation } from "react-router";
import { Autocomplete, Box, Button, CircularProgress, IconButton, TextField, Tooltip, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import { useForm } from "react-hook-form";
import { Results } from "./Results";
import { FilterValues } from "./FilterValues";
import { useSearchResults, useSuggestions } from "../queries";

const noModels = [];

// The permanent filters of an embedded link, which every search and suggestion request sends.
const readFilters = (searchParams) =>
  Object.fromEntries(Object.values(FilterValues).map((key) => [key, searchParams.getAll(key)]));

// A URL with a query, or the way back from a detail page, shows its search right away. Null means no search.
function readSearchTerm(searchParams, locationState) {
  const query = searchParams.get("query");
  if (query) {
    return query;
  }
  // Case if user is returning to an empty search after filtering.
  return locationState || searchParams.has("query") ? "" : null;
}

function getSearchUrl(filters, query) {
  const url = new URL(window.location);
  Object.entries(filters).forEach(([key, values]) =>
    values
      .filter((value) => !url.searchParams.getAll(key).includes(value))
      .forEach((value) => url.searchParams.append(key, value)),
  );
  url.searchParams.set("query", query);
  return url;
}

export function Home() {
  const { register, handleSubmit, watch, reset } = useForm();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [inputValue, setInputValue] = useState(searchParams.get("query") || "");
  const [value, setValue] = useState("");
  const [filters] = useState(() => readFilters(searchParams));
  const [searchTerm, setSearchTerm] = useState(() => readSearchTerm(searchParams, location.state));
  const [searchUrl, setSearchUrl] = useState(() => (searchTerm === null ? null : getSearchUrl(filters, searchTerm)));
  const [filterDefaultValues, setFilterDefaultValues] = useState(location.state?.filterDefaultValues || null);
  const searchResults = useSearchResults(searchTerm, filters);
  const searchOptions = useSuggestions(inputValue, filters);

  const { t } = useTranslation("common");

  // A failed search shows zero models, as a search without matches does. When only refreshing cached results
  // failed, the query keeps them, and they stay on screen.
  const models = searchResults.data?.models ?? (searchResults.isError ? noModels : null);

  function search(searchString) {
    setFilterDefaultValues(null);
    searchParams.delete("query");
    searchParams.append("query", searchString);
    setSearchParams(searchParams);
    setSearchUrl(getSearchUrl(filters, searchString));
    setSearchTerm(searchString);
    // Searching the same term again leaves the query key as it is, so TanStack Query has no reason of its own to load
    // it again. A failed or outdated search is loaded anew; one Enter submits twice, so the second call joins the first.
    if (searchString === searchTerm && searchResults.isStale) {
      searchResults.refetch({ cancelRefetch: false });
    }
  }

  const onSubmit = (data) => search(data.searchInput);
  const removeQueryParams = () => {
    searchParams.delete("query");
    setSearchParams(searchParams);
  };

  const clear = () => {
    reset({ searchInput: "" });
    setInputValue("");
    setValue("");
    setSearchTerm(null);
    removeQueryParams();
  };

  return (
    <Box name="home">
      <form onSubmit={handleSubmit(onSubmit)} name="search-form">
        <Stack direction="row" sx={{ mt: 20, justifyContent: "space-between", alignItems: "strech" }}>
          <Autocomplete
            freeSolo
            inputValue={inputValue}
            value={value}
            // fired when search option is selected
            onChange={(event, value) => {
              if (value !== null) {
                search(value);
              }
            }}
            onInputChange={(event, newInputValue, reason) => {
              setInputValue(newInputValue);
              // On mount the Autocomplete resets the input, which must not drop the query of a shared link.
              if (reason !== "reset") {
                removeQueryParams();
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
                {...register("searchInput")}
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
                          sx={{ visibility: watch("searchInput") !== "" || models?.length > 0 ? "visible" : "hidden" }}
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
        <Box sx={{ mt: 10 }}>
          <CircularProgress />
        </Box>
      )}
      {models !== null && (
        <Results
          searchUrl={searchUrl}
          models={models}
          repositoryTree={searchResults.data?.repositoryTree}
          filterDefaultValues={filterDefaultValues}
          setFilterDefaultValues={setFilterDefaultValues}
        ></Results>
      )}
    </Box>
  );
}

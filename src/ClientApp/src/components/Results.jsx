import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router";
import {
  Box,
  Button,
  Chip,
  Pagination,
  Skeleton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import FilterAltRoundedIcon from "@mui/icons-material/FilterAltRounded";
import HubIcon from "@mui/icons-material/Hub";
import MailIcon from "@mui/icons-material/Mail";
import TableRowsRoundedIcon from "@mui/icons-material/TableRowsRounded";
import ViewListRoundedIcon from "@mui/icons-material/ViewListRounded";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import { useTranslation } from "react-i18next";
import { Filter } from "./Filter";
import { ResultCard, ResultCardPlaceholder } from "./ResultCard";
import { filterModels, hasResultFilter, readResultFilter } from "./ResultFilter";
import {
  LIST_PAGE_SIZE,
  SearchParams,
  TABLE_PAGE_SIZES,
  TABLE_VIEW,
  readPage,
  readTablePageSize,
  tablePageSizeParam,
  withChanges,
} from "./SearchParams";
import { ColumnsPanelTrigger, DataGrid, useGridRootProps } from "@mui/x-data-grid";

function ColumnsToolbar() {
  const { localeText } = useGridRootProps();
  return (
    <Stack direction="row" spacing={4} sx={{ marginLeft: "5px" }}>
      <ColumnsPanelTrigger size="small" startIcon={<ViewColumnIcon />}>
        {localeText.toolbarColumns}
      </ColumnsPanelTrigger>
    </Stack>
  );
}

const FILTER_PANEL_ID = "result-filter";
const PLACEHOLDER_CARDS = 3;
const noModels = [];

// The header row: the heading and the view tools, which move below it when both do not fit beside each other. It is at
// least as tall as the tools are designed, 42 px, so the heading sits centered on a whole pixel.
const headerLayout = {
  minHeight: 42,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 3,
};
const headingLayout = (theme) => ({ "&:focus-visible": theme.focusVisible });
const toolsLayout = { display: "flex", flexWrap: "wrap", gap: 3 };
const listLayout = { display: "flex", flexDirection: "column", gap: 3, listStyle: "none", m: 0, mt: 6, p: 0 };

/** Where the detail page of a model is. It carries the current search, which is the detail page's way back. */
const detailLocation = (model, searchParams) => ({
  pathname: `/detail/${model.mD5}/${model.name}`,
  search: `?${searchParams}`,
});

/** Links to the detail page of a model. */
function DetailLink({ model, style }) {
  const [searchParams] = useSearchParams();
  return (
    <Link style={style} to={detailLocation(model, searchParams)}>
      {model.name}
    </Link>
  );
}

/**
 * The results of a search: their number, the view tools, the filter panel and the models as a list of cards or as a
 * table, one page at a time. `models` is null while the search loads, `failed` tells that it failed. What a screen
 * reader should hear without moving its focus, that the search runs, the number of models and any hint, goes into
 * `announcer`, the element of a status region that stays on the page.
 */
export function Results({ models, repositoryTree, failed, announcer }) {
  const { t } = useTranslation("common");
  const [searchParams, setSearchParams] = useSearchParams();
  const isLoading = models === null && !failed;
  // The panel lists the repositories of the tree, which a search without matches does not have.
  const canFilter = searchParams.get(SearchParams.HideFilter) !== "true" && !!repositoryTree;
  // Opening and closing the panel changes no result, so it is no part of the URL. A URL with panel filters opens it.
  const [isFilterOpen, setIsFilterOpen] = useState(() => hasResultFilter(searchParams));
  const heading = useRef(null);
  const filterButton = useRef(null);
  // Without the panel nothing could show or remove its filters, so they do not apply.
  const filteredModels = useMemo(() => {
    if (!models) {
      return noModels;
    }
    return canFilter ? filterModels(models, repositoryTree, readResultFilter(searchParams)) : models;
  }, [canFilter, models, repositoryTree, searchParams]);

  const showsTable = searchParams.get(SearchParams.View) === TABLE_VIEW;
  const pageSize = showsTable ? readTablePageSize(searchParams) : LIST_PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(filteredModels.length / pageSize));
  const page = Math.min(readPage(searchParams), pageCount);

  // View and page change no result, so they replace the history entry instead of adding one.
  const changeSearchParams = (changes) => setSearchParams(withChanges(searchParams, changes), { replace: true });

  const showTable = (table) => {
    if (table !== showsTable) {
      changeSearchParams({ [SearchParams.View]: table ? TABLE_VIEW : null, [SearchParams.Page]: null });
    }
  };

  // Another page starts at the top of the results: the heading comes into view below the search band and takes the
  // focus, so the next Tab reaches the page's first model.
  const showPage = (newPage, newPageSize = pageSize) => {
    if (newPage !== page || newPageSize !== pageSize) {
      changeSearchParams({
        [SearchParams.Page]: newPage > 1 ? newPage : null,
        ...(showsTable && { [SearchParams.PageSize]: tablePageSizeParam(newPageSize) }),
      });
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
  };

  const changeTablePagination = (paginationModel) =>
    paginationModel.pageSize === pageSize ? showPage(paginationModel.page + 1) : showPage(1, paginationModel.pageSize);

  const resultTableColumns = useMemo(
    () => [
      {
        field: "name",
        headerName: t("model-name"),
        hideable: false,
        flex: 2,
        renderCell: (params) => (
          <DetailLink model={params.row} style={{ textDecoration: "inherit", fontWeight: "bold" }} />
        ),
      },
      {
        field: "isDependOnModelResult",
        headerName: t("search-term-was-found-in-depends-on-model"),
        type: "boolean",
        flex: 0.5,
        initVisible: false,
        renderHeader: () => (
          <Tooltip title={t("search-term-was-found-in-depends-on-model")}>
            <HubIcon sx={{ color: "text.secondary", fontSize: "inherit" }} />
          </Tooltip>
        ),
      },
      {
        field: "tags",
        headerName: t("model-tags"),
        flex: 1,
        initVisible: false,
        renderCell: (params) =>
          params.value.map(
            (tag) => tag.length > 0 && <Chip key={tag} size="small" sx={{ margin: "1px" }} label={tag} />,
          ),
      },
      { field: "title", headerName: t("title"), flex: 1, initVisible: false },
      {
        field: "schemaLanguage",
        headerName: t("schema-language"),
        type: "number",
        valueGetter: (value) => ({ ili1: 1, ili2_1: 2.1, ili2_2: 2.2, ili2_3: 2.3, ili2_4: 2.4 })[value],
        flex: 0.5,
      },
      { field: "modelRepository", headerName: t("model-repository"), flex: 2 },
      { field: "version", headerName: t("latest-version"), flex: 1 },
      { field: "issuer", headerName: t("issuer"), flex: 1.5 },
      {
        field: "publishingDate",
        headerName: t("last-updated"),
        type: "date",
        valueGetter: (value) => (value == null ? null : new Date(value)),
        flex: 1,
      },
      {
        field: "file",
        headerName: t("file"),
        flex: 2,
        initVisible: false,
        renderCell: (params) =>
          params.row.uri ? (
            <a href={params.row.uri} target="_blank" rel="noreferrer">
              {params.value}
            </a>
          ) : (
            params.value
          ),
      },
      {
        field: "dependsOnModel",
        headerName: t("referenced-models"),
        flex: 2,
        initVisible: false,
        renderCell: (params) =>
          params.value.map(
            (tag) => tag.length > 0 && <Chip key={tag} size="small" sx={{ margin: "1px" }} label={tag} />,
          ),
      },
      {
        field: "furtherInformation",
        headerName: t("more-information"),
        flex: 1,
        initVisible: false,
        renderCell: (params) => (
          <a href={params.value} target="_blank" rel="noreferrer">
            {params.value}
          </a>
        ),
      },
      {
        field: "technicalContact",
        headerName: t("technical-contact"),
        flex: 0.5,
        initVisible: false,
        renderCell: (params) =>
          params.value && (
            <a href={params.value} target="_blank" rel="noreferrer">
              <MailIcon />
            </a>
          ),
      },
    ],
    [t],
  );

  // The close button leaves with the panel, so the focus goes back to the button that opens it.
  const closeFilter = () => {
    setIsFilterOpen(false);
    filterButton.current?.focus();
  };

  // The shown view stays chosen when clicked again, which gives null.
  const changeView = (event, view) => {
    if (view) {
      showTable(view === TABLE_VIEW);
    }
  };

  const title = failed
    ? t("search-failed")
    : `${filteredModels.length} ${t("models-found", { count: filteredModels.length })}`;
  const hint = hintOf(models, filteredModels, failed, t);
  // Changes with the number of models, for example when a filter changes, but not with the page or the view.
  const announcement = isLoading ? t("searching") : [title, hint].filter(Boolean).join(". ");

  return (
    <Box sx={{ pb: 16 }}>
      {announcer && createPortal(announcement, announcer)}
      <Box sx={headerLayout}>
        <Box sx={{ flex: "1 1 auto" }}>
          {isLoading ? (
            <Skeleton sx={{ typography: "h4", width: 260, maxWidth: "100%" }} />
          ) : (
            <Typography ref={heading} component="h1" variant="h4" tabIndex={-1} sx={headingLayout}>
              {title}
            </Typography>
          )}
        </Box>
        {models && (
          <Box sx={toolsLayout}>
            <ToggleButtonGroup
              exclusive
              aria-label={t("results-view")}
              value={showsTable ? TABLE_VIEW : "list"}
              onChange={changeView}
            >
              <ToggleButton value="list">
                <ViewListRoundedIcon />
                {t("list-view")}
              </ToggleButton>
              <ToggleButton value={TABLE_VIEW}>
                <TableRowsRoundedIcon />
                {t("grid-view")}
              </ToggleButton>
            </ToggleButtonGroup>
            {canFilter && (
              <Button
                ref={filterButton}
                variant="outlined"
                startIcon={<FilterAltRoundedIcon />}
                aria-expanded={isFilterOpen}
                aria-controls={isFilterOpen ? FILTER_PANEL_ID : undefined}
                onClick={() => setIsFilterOpen((isOpen) => !isOpen)}
              >
                {t("filter")}
              </Button>
            )}
          </Box>
        )}
      </Box>
      {canFilter && isFilterOpen && (
        <Filter id={FILTER_PANEL_ID} models={models} repositoryTree={repositoryTree} onClose={closeFilter} />
      )}
      {hint && <Typography sx={{ mt: 6, color: "text.secondary" }}>{hint}</Typography>}
      {isLoading && (
        <Box component="ol" aria-hidden="true" sx={listLayout}>
          {Array.from({ length: PLACEHOLDER_CARDS }, (_, index) => (
            <ResultCardPlaceholder key={index} />
          ))}
        </Box>
      )}
      {filteredModels.length > 0 && showsTable && (
        <Box sx={{ bgcolor: "background.paper", marginTop: 8 }}>
          <DataGrid
            rows={filteredModels}
            columns={resultTableColumns}
            paginationModel={{ page: page - 1, pageSize }}
            onPaginationModelChange={changeTablePagination}
            pageSizeOptions={TABLE_PAGE_SIZES}
            disableColumnMenu
            disableColumnFilter
            disableDensitySelector
            disableRowSelectionOnClick
            initialState={{
              columns: {
                columnVisibilityModel: Object.assign(
                  {},
                  ...resultTableColumns.map((c) => ({ [c.field]: c.initVisible ?? true })),
                ),
              },
            }}
            showToolbar
            slots={{ toolbar: ColumnsToolbar }}
            sx={{
              // disable cell selection style
              ".MuiDataGrid-cell:focus": {
                outline: "none",
              },
            }}
          />
        </Box>
      )}
      {filteredModels.length > 0 && !showsTable && (
        <>
          <Box component="ol" sx={listLayout}>
            {filteredModels.slice((page - 1) * pageSize, page * pageSize).map((model) => (
              <ResultCard key={model.id} model={model} detailLocation={detailLocation(model, searchParams)} />
            ))}
          </Box>
          {pageCount > 1 && (
            <Pagination
              aria-label={t("result-pages")}
              sx={{ mt: 6 }}
              page={page}
              count={pageCount}
              onChange={(event, newPage) => showPage(newPage)}
            />
          )}
        </>
      )}
    </Box>
  );
}

/** What the results say besides their number: why they show no model, if so. Nothing while the search loads. */
function hintOf(models, filteredModels, failed, t) {
  if (failed) {
    return t("search-failed-hint");
  }
  if (models === null) {
    return "";
  }
  if (models.length === 0) {
    return t("no-models-hint");
  }
  return filteredModels.length === 0 ? t("filtered-out-hint") : "";
}

import { useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Box, Button, ButtonGroup, Chip, Pagination, Stack, Tooltip, Typography } from "@mui/material";
import CloudQueueIcon from "@mui/icons-material/CloudQueue";
import SellIcon from "@mui/icons-material/Sell";
import EditIcon from "@mui/icons-material/Edit";
import InfoIcon from "@mui/icons-material/Info";
import RestoreIcon from "@mui/icons-material/Restore";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import FlagIcon from "@mui/icons-material/Flag";
import TitleIcon from "@mui/icons-material/Title";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import HubIcon from "@mui/icons-material/Hub";
import MailIcon from "@mui/icons-material/Mail";
import ViewListIcon from "@mui/icons-material/ViewList";
import GridViewIcon from "@mui/icons-material/GridView";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import { useTranslation } from "react-i18next";
import { Filter } from "./Filter";
import { SchemaLanguages } from "./SchemaLanguages";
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

/** Links to the detail page of a model. The link carries the current search, which is the detail page's way back. */
function DetailLink({ model, style }) {
  const [searchParams] = useSearchParams();
  return (
    <Link style={style} to={{ pathname: `/detail/${model.mD5}/${model.name}`, search: `?${searchParams}` }}>
      {model.name}
    </Link>
  );
}

export function Results({ models, repositoryTree }) {
  const { t } = useTranslation("common");
  const [searchParams, setSearchParams] = useSearchParams();
  // The panel lists the repositories of the tree, which a search without matches does not have.
  const canFilter = searchParams.get(SearchParams.HideFilter) !== "true" && !!repositoryTree;
  // Opening and closing the panel changes no result, so it is no part of the URL. A URL with panel filters opens it.
  const [isFilterOpen, setIsFilterOpen] = useState(() => hasResultFilter(searchParams));
  const heading = useRef(null);
  // Without the panel nothing could show or remove its filters, so they do not apply.
  const filteredModels = useMemo(
    () => (canFilter ? filterModels(models, repositoryTree, readResultFilter(searchParams)) : models),
    [canFilter, models, repositoryTree, searchParams],
  );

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

  return (
    <>
      <Stack direction="row" spacing={4} sx={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <Typography
          ref={heading}
          variant="h4"
          tabIndex={-1}
          sx={(theme) => ({ mt: 12, ml: 2, flexGrow: 1, "&:focus-visible": theme.focusVisible })}
        >
          {filteredModels.length + " " + t("models-found", { count: filteredModels.length })}
        </Typography>
        <ButtonGroup>
          <Button startIcon={<ViewListIcon />} onClick={() => showTable(false)}>
            {t("list-view")}
          </Button>
          <Button startIcon={<GridViewIcon />} onClick={() => showTable(true)}>
            {t("grid-view")}
          </Button>
        </ButtonGroup>
        {canFilter && !isFilterOpen && (
          <Button variant="outlined" startIcon={<FilterAltIcon />} onClick={() => setIsFilterOpen(true)}>
            {t("filter")}
          </Button>
        )}
      </Stack>
      {canFilter && isFilterOpen && (
        <Filter models={models} repositoryTree={repositoryTree} onClose={() => setIsFilterOpen(false)} />
      )}
      {showsTable ? (
        <Box sx={{ bgcolor: "background.paper", marginBottom: 16, marginTop: 8 }}>
          {filteredModels.length > 0 && (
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
          )}
        </Box>
      ) : (
        <Box sx={{ width: "100%", bgcolor: "background.paper", marginBottom: 16 }}>
          {filteredModels.slice((page - 1) * pageSize, page * pageSize).map((model) => (
            <Box key={model.id} direction="column" sx={{ mt: 12, alignItems: "flex-start" }}>
              <Stack direction="row" sx={{ flexWrap: "wrap", alignItems: "center" }}>
                <Button sx={{ color: "text.primary", textTransform: "none" }}>
                  <DetailLink
                    model={model}
                    style={{ color: "inherit", textDecoration: "inherit", fontSize: 20, margin: -1 }}
                  />
                </Button>
                {model.isDependOnModelResult && (
                  <Tooltip title={t("search-term-was-found-in-depends-on-model")}>
                    <HubIcon sx={{ color: "text.secondary", fontSize: 16 }} />
                  </Tooltip>
                )}
                {model.tags &&
                  model.tags.map((tag) => tag.length > 0 && <Chip key={tag} sx={{ margin: 2 }} label={tag} />)}
              </Stack>
              <Stack
                direction={{ xs: "column", sm: "column", md: "row" }}
                sx={{
                  alignItems: { xs: "flex-start", sm: "flex-start", md: "flex-end" },
                  flexWrap: "wrap",
                  color: "text.secondary",
                }}
              >
                {!!model.title && (
                  <Box sx={{ ml: 2, mt: 2 }}>
                    <TitleIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                    {t("title")}: {model.title}
                  </Box>
                )}
                <Box sx={{ ml: 2, mt: 2 }}>
                  <SellIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                  {t("schema-language")}: {SchemaLanguages[model.schemaLanguage]}
                </Box>
                <Box sx={{ ml: 2, mt: 2 }}>
                  <CloudQueueIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                  {t("model-repository")}: {model.modelRepository}
                </Box>
                <Box sx={{ ml: 2, mt: 2 }}>
                  <FlagIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                  {t("latest-version")}: {model.version}
                </Box>
                <Box sx={{ ml: 2, mt: 2 }}>
                  <EditIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                  {t("issuer")}: {model.issuer}
                </Box>
                {model.publishingDate && (
                  <Box sx={{ ml: 2, mt: 2 }}>
                    <RestoreIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                    {t("last-updated")}: {new Date(model.publishingDate).toLocaleDateString()}
                  </Box>
                )}
                <Box sx={{ ml: 2, mt: 2 }}>
                  <InsertDriveFileIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                  {t("file")}:{" "}
                  {model.uri ? (
                    <a href={model.uri} target="_blank" rel="noreferrer">
                      {model.file}
                    </a>
                  ) : (
                    model.file
                  )}
                </Box>
                {model.furtherInformation && (
                  <Box sx={{ ml: 2, mt: 2 }}>
                    <InfoIcon sx={{ marginBottom: -1, marginRight: 1 }} />
                    <a href={model.furtherInformation} target="_blank" rel="noreferrer">
                      {t("more-information")}
                    </a>
                  </Box>
                )}
              </Stack>
            </Box>
          ))}
          {pageCount > 1 && (
            <Pagination
              sx={{ marginTop: 6 }}
              page={page}
              count={pageCount}
              onChange={(event, newPage) => showPage(newPage)}
            />
          )}
        </Box>
      )}
    </>
  );
}

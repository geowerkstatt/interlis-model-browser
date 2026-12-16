FROM node:24-slim AS frontend
WORKDIR /src/ClientApp

# Cypress only runs the e2e tests in CI, so the production build skips its binary download.
ENV CYPRESS_INSTALL_BINARY=0

COPY src/ClientApp/package.json src/ClientApp/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY src/ClientApp/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore dependencies and tools
COPY src/ModelRepoBrowser.csproj .
RUN --mount=type=cache,target=/root/.nuget/packages dotnet restore "ModelRepoBrowser.csproj"

# Create optimized production build with the frontend from the frontend stage
COPY src/ .
COPY --from=frontend /src/ClientApp/dist ClientApp/dist
ARG VERSION
ARG REVISION
# SkipClientAppBuild=true makes the csproj publish ClientApp/dist without running npm.
# If that folder is missing or empty, publish still succeeds and the image serves no UI,
# so test -f fails the build when index.html did not reach wwwroot.
RUN --mount=type=cache,target=/root/.nuget/packages dotnet publish "ModelRepoBrowser.csproj" \
  -c Release \
  -p:VersionPrefix=${VERSION} \
  -p:SourceRevisionId=${REVISION} \
  -p:SkipClientAppBuild=true \
  -o /app/publish \
  && test -f /app/publish/wwwroot/index.html

# The extra variant adds ICU and tzdata to the chiseled image: the daily crawl runs at 01:00 Europe/Zurich time.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-chiseled-extra AS final
ENV TZ=Europe/Zurich
ENV ASPNETCORE_ENVIRONMENT=Production
WORKDIR /app

EXPOSE 8080

# Set default locale
ENV LANG=C.UTF-8
ENV LC_ALL=C.UTF-8

COPY --from=build /app/publish .

USER $APP_UID

# There is no HEALTHCHECK: the chiseled image has no shell or curl to run one, so docker ps shows no health status.
# Kubernetes ignores HEALTHCHECK and probes over HTTP instead (geowerkstatt/geow-ops):
# startup and liveness on /version, readiness on /health, which stays unhealthy until the first crawl filled the database.
ENTRYPOINT ["dotnet", "ModelRepoBrowser.dll"]

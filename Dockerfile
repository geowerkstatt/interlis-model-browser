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

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
ENV HOME=/app
ENV TZ=Europe/Zurich
ENV ASPNETCORE_ENVIRONMENT=Production
WORKDIR ${HOME}

# Install required packages.
# curl runs the HEALTHCHECK below and the health check of the Docker Compose deployment of ilimodels.ch
# (geowerkstatt/ilimodels), which calls curl inside the container.
RUN \
  DEBIAN_FRONTEND=noninteractive && \
  mkdir -p /usr/share/man/man1 /usr/share/man/man2 && \
  apt-get update && \
  apt-get install -y curl && \
  rm -rf /var/lib/apt/lists/*

EXPOSE 8080

# Set default locale
ENV LANG=C.UTF-8
ENV LC_ALL=C.UTF-8

COPY --from=build /app/publish $HOME

USER $APP_UID

HEALTHCHECK CMD curl --fail http://localhost:8080/ || exit 1

ENTRYPOINT ["dotnet", "ModelRepoBrowser.dll"]

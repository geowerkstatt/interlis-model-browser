[![CI](https://github.com/GeoWerkstatt/interlis-model-browser/actions/workflows/ci.yml/badge.svg)](https://github.com/GeoWerkstatt/interlis-model-browser/actions/workflows/ci.yml)
[![Release](https://github.com/GeoWerkstatt/interlis-model-browser/actions/workflows/release.yml/badge.svg)](https://github.com/GeoWerkstatt/interlis-model-browser/actions/workflows/release.yml)

# INTERLIS Modell-Suche («INTERLIS Model Browser»)

Webapplikation zur Suche von INTERLIS-Modellen in öffentlichen Repositories mittels Eigenschaften wie Name, Dateiname, publizierende Stelle/Kanton oder Modell-Version.

Die Applikation liest ausgehend von [models.interlis.ch](https://models.interlis.ch/) den Baum der INTERLIS-Modellrepositories ein, speichert Modelle und Kataloge in einer PostgreSQL-Datenbank und stellt sie über eine Weboberfläche (Deutsch, Französisch, Italienisch) und eine REST-API zur Verfügung.

## Einrichten der Entwicklungsumgebung

Folgende Komponenten müssen auf dem Entwicklungsrechner installiert sein:

* Git
* Docker
* .NET 10 SDK in der Version aus [global.json](./global.json) (neuere Patches desselben Feature-Bands werden ebenfalls akzeptiert)
* Node.js 24 LTS
* Eine Entwicklungsumgebung mit .NET-10-Unterstützung, z.B. Visual Studio 2026 oder Visual Studio Code

## Projekt für die Entwicklung starten

1. Datenbank und pgAdmin starten. PostgreSQL läuft danach auf `localhost:5432`, pgAdmin auf http://localhost:3001 (Zugangsdaten siehe [docker-compose.yml](./docker-compose.yml)). In Visual Studio startet alternativ das Startprofil «Docker Compose» des Projekts _docker-compose_ dieselben Dienste.

   ```sh
   docker compose up -d db pgadmin
   ```

2. Abhängigkeiten des Frontends installieren:

   ```sh
   cd src/ClientApp
   npm ci
   cd ../..
   ```

3. Einmalig dem ASP.NET Core Entwicklungszertifikat vertrauen, damit der Browser das Backend über HTTPS akzeptiert:

   ```sh
   dotnet dev-certs https --trust
   ```

4. Applikation starten, entweder in Visual Studio mit dem Startprofil «ModelRepoBrowser» oder auf der Kommandozeile:

   ```sh
   dotnet run --project src
   ```

   Das Backend startet den Vite-Entwicklungsserver für das Frontend automatisch mit.

| URL                           | Inhalt                                                     |
| ----------------------------- | ---------------------------------------------------------- |
| http://localhost:44416        | Frontend (Vite-Entwicklungsserver mit Hot Reload)          |
| https://localhost:7116        | Backend, leitet im Browser auf das Frontend weiter         |
| https://localhost:7116/api    | Swagger UI der REST-API                                    |
| https://localhost:7116/health | Health Checks (Datenbank und letzter Einlesevorgang)       |

Hinweise:

* Beim Start liest die Applikation sofort alle Repositories ab `Crawler:RootRepositoryUri` ein und wiederholt dies täglich um 01:00 Uhr. Bei einer leeren Datenbank erscheinen Suchresultate erst, wenn der erste Durchlauf abgeschlossen ist.
* Beim Start wendet die Applikation alle ausstehenden Migrationen aus `src/Migrations` an und erstellt die Datenbank, falls sie fehlt. Eine Datenbank, die noch ohne Migrationen erstellt wurde, übernimmt sie samt Daten.

### Datenmodell ändern

Jede Änderung an den Entitäten in `src/Models` oder an `RepoBrowserContext` braucht eine Migration. Dafür einmalig das Werkzeug `dotnet-ef` installieren:

```sh
dotnet tool install --global dotnet-ef
```

Danach die Migration erstellen und die erzeugten Dateien in `src/Migrations` prüfen:

```sh
dotnet ef migrations add <Name> --project src --startup-project src
```

Die Applikation wendet die Migration beim nächsten Start an, auch in Produktion. Fehlt eine Migration, schlägt der Test `ModelHasNoChangesWithoutMigration` fehl.

### Gesamtsystem mit Docker Compose

Um die Applikation wie in Produktion als Docker-Container zu bauen und zu starten:

```sh
docker compose up --build
```

Die Applikation ist danach unter http://localhost:8080 erreichbar.

## Tests und Linting

Die [CI](./.github/workflows/ci.yml) führt bei jedem Push die folgenden Schritte aus.

```sh
dotnet build ModelRepoBrowser.sln /warnaserror
dotnet format ModelRepoBrowser.sln --verify-no-changes
dotnet test ModelRepoBrowser.sln
```

Für die Backend-Tests muss Docker laufen. Die Tests starten mit [Testcontainers](https://dotnet.testcontainers.org/) für jeden Testlauf einen eigenen PostgreSQL-Container mit dem Image des Dienstes `db` aus `docker-compose.yml`, befüllen ihn mit Testdaten und entfernen ihn danach wieder. Die Datenbank aus `docker-compose.yml` wird dafür nicht benötigt, und die Entwicklungsdatenbank `repobrowser` bleibt unverändert.

Warnungen des Compilers und der Code-Analyse (StyleCop, [.editorconfig](./.editorconfig)) gelten auch lokal als Fehler (`TreatWarningsAsErrors` in [Directory.Build.props](./Directory.Build.props)). Die CI baut zusätzlich mit `/warnaserror`, damit auch Warnungen von MSBuild selbst den Build fehlschlagen lassen.

`dotnet format ... --verify-no-changes` meldet Abweichungen von der Formatierung nur. Ohne diesen Schalter behebt `dotnet format ModelRepoBrowser.sln` sie direkt.

Frontend, im Verzeichnis `src/ClientApp`:

```sh
npm run lint                     # Oxlint und Formatierungsprüfung mit Oxfmt
npm run format                   # formatiert JS, JSX, JSON und CSS mit Oxfmt
npx playwright install chromium  # einmalig: lädt den Browser für die End-to-End-Tests
npm test                         # Playwright-End-to-End-Tests gegen eine simulierte API, startet den Vite-Entwicklungsserver selbst
npm run test:ui                  # Playwright im UI-Modus
```

## Konfiguration

| Einstellung                            | Beschreibung                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ConnectionStrings:RepoBrowserContext` | Verbindung zur PostgreSQL-Datenbank. Standard: lokale Datenbank aus `docker-compose.yml`       |
| `Crawler:RootRepositoryUri`            | Repository, ab dem eingelesen wird. Standard: `https://models.interlis.ch/`                    |
| `Crawler:RepositoryIgnoreList`         | Liste von Repository-URLs, die beim Einlesen samt Unterpfaden übersprungen werden              |

Alle Einstellungen lassen sich auch als Umgebungsvariablen setzen, dabei wird `:` durch `__` ersetzt (z.B. `Crawler__RootRepositoryUri`).

## Neue Version erstellen

Ein neuer GitHub _Pre-release_ wird bei jeder Änderung auf [main](https://github.com/GeoWerkstatt/interlis-model-browser) [automatisch](./.github/workflows/pre-release.yml) erstellt. In diesem Kontext wird auch ein neues Docker Image mit dem Tag _:edge_ und der Version des Pre-releases (bspw.: _:v1.2.3_) erstellt und in die [GitHub Container Registry (ghcr.io)](https://github.com/geowerkstatt/interlis-model-browser/pkgs/container/interlis-model-browser) gepusht. Das Image enthält eine SBOM und eine Provenance-Attestation. Änderungen, die Benutzer, Betreiber oder Integratoren betreffen, werden im Abschnitt `## [Unreleased]` der [CHANGELOG.md](./CHANGELOG.md) eingetragen.

Definitiven Release erstellen:

1. Beim neuesten Pre-release die Checkbox _This is a pre-release_ entfernen.
2. Warten, bis der [Release-Workflow](./.github/workflows/release.yml) durchgelaufen ist. Er ergänzt das Docker Image dieses Pre-releases mit dem Tag _:latest_, übernimmt `## [Unreleased]` als Release Notes und öffnet den Pull Request _Mark version x.y.z as released_.
3. Diesen Pull Request vor dem nächsten Release mergen.

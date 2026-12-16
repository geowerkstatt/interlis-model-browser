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
* Das Datenbankschema wird beim Start automatisch erstellt, es gibt keine Migrationen. Nach Änderungen am Datenmodell (`src/Models`) muss die Datenbank `repobrowser` gelöscht werden (z.B. in pgAdmin), damit sie beim nächsten Start neu erstellt wird.

### Gesamtsystem mit Docker Compose

Um die Applikation wie in Produktion als Docker-Container zu bauen und zu starten:

```sh
docker compose up --build
```

Die Applikation ist danach unter http://localhost:8080 erreichbar.

## Tests und Linting

Die [CI](./.github/workflows/ci.yml) führt bei jedem Push die folgenden Schritte aus. Für die Backend-Tests muss die Datenbank laufen (`docker compose up -d db`).

```sh
dotnet build ModelRepoBrowser.sln /warnaserror
dotnet test ModelRepoBrowser.sln
```

> [!WARNING]
> Die Backend-Tests löschen die Datenbank `repobrowser` und befüllen sie neu mit Testdaten. Es ist dieselbe Datenbank, die die Applikation in der Entwicklung verwendet.

Die CI baut mit `/warnaserror`: Warnungen der Code-Analyse (StyleCop, [.editorconfig](./.editorconfig)) lassen den Build fehlschlagen, auch wenn er lokal ohne diesen Schalter durchläuft.

Frontend, im Verzeichnis `src/ClientApp`:

```sh
npm run lint   # ESLint und Prettier
npm test       # Cypress-End-to-End-Tests, startet den Vite-Entwicklungsserver selbst
npm run cy     # Cypress interaktiv, erwartet einen laufenden Entwicklungsserver
```

## Konfiguration

| Einstellung                            | Beschreibung                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ConnectionStrings:RepoBrowserContext` | Verbindung zur PostgreSQL-Datenbank. Standard: lokale Datenbank aus `docker-compose.yml`       |
| `Crawler:RootRepositoryUri`            | Repository, ab dem eingelesen wird. Standard: `https://models.interlis.ch/`                    |
| `Crawler:RepositoryIgnoreList`         | Liste von Repository-URLs, die beim Einlesen samt Unterpfaden übersprungen werden              |
| `SearchQueries:RetentionDays`          | Anzahl Tage, die Suchanfragen in der Tabelle `SearchQueries` aufbewahrt werden. Ältere löscht der tägliche Lauf. Standard: `365` |
| `RateLimiting:Search:BurstLimit`, `RateLimiting:Search:PermitsPerMinute` | Anfragen an `/search`, die ein Client auf einmal bzw. im Mittel pro Minute senden darf. Danach antwortet die API mit `429`. Standard: `60`, `60` |
| `RateLimiting:Suggest:BurstLimit`, `RateLimiting:Suggest:PermitsPerMinute` | Dasselbe für `/search/suggest`, das die Suche bei jedem Tastendruck aufruft. Standard: `200`, `600` |
| `ForwardedHeaders:TrustedNetworks`     | Netzwerke der Reverse Proxies (CIDR), deren `X-Forwarded-For` und `X-Forwarded-Proto` übernommen werden. Als Client gilt die erste Adresse von rechts ausserhalb dieser Netzwerke. Eine gesetzte Liste ersetzt den Standard. Ein Netz mit Präfixlänge 0 (z.B. `0.0.0.0/0`) wird abgelehnt. Standard: private, Shared-Address-Space-, Link-Local- und Loopback-Netzwerke (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10`, `169.254.0.0/16`, `127.0.0.0/8`, `::1/128`, `fc00::/7`, `fe80::/10`) |

Alle Einstellungen lassen sich auch als Umgebungsvariablen setzen, dabei wird `:` durch `__` ersetzt (z.B. `Crawler__RootRepositoryUri`).

Die Limiten gelten pro Client-Adresse, bei IPv6 pro /64-Netz. Hinter einem Reverse Proxy, der nicht aus einem dieser Standardnetze zugreift, muss `ForwardedHeaders:TrustedNetworks` dessen Netz enthalten, sonst teilen sich alle Clients die Adresse des Proxys und damit ein Limit.

## Neue Version erstellen

Ein neuer GitHub _Pre-release_ wird bei jeder Änderung auf [main](https://github.com/GeoWerkstatt/interlis-model-browser) [automatisch](./.github/workflows/pre-release.yml) erstellt. In diesem Kontext wird auch ein neues Docker Image mit dem Tag _:edge_ erstellt und in die [GitHub Container Registry (ghcr.io)](https://github.com/geowerkstatt/interlis-model-browser/pkgs/container/interlis-model-browser) gepusht. Der definitive Release erfolgt, indem die Checkbox _This is a pre-release_ eines beliebigen Pre-releases entfernt wird. In der Folge wird das entsprechende Docker Image in der ghcr.io Registry mit den Tags (bspw.: _:v1.2.3_ und _:latest_) [ergänzt](./.github/workflows/release.yml).

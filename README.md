# UMUAnnotator-Web 0.1.0

A standalone English interface for UMUAnnotator. The layout and ES module structure follow the UMUProsody-Web reference. The circular header link is a typographic placeholder for the official UMUTeam logo. Colours are in css/settings/variables.css.

## Preview

Extract the archive. From the directory containing index.html run

    python3 -m http.server 8080 --bind 127.0.0.1

Open http://127.0.0.1:8080/ on that machine. ES modules and HTML templates require HTTP. No build, Node.js or external scripts are needed.

Choose **View example** to open a separate local analysis, even if the API is unavailable. examples/news.json is an illustrative, shortened fixture based on a Spanish news example. It includes manually constructed token, dependency and relation fields. Use real API output for research. The example never sends a request to the analysis endpoint on its own.

## Connect a deployment

Serve the directory as static files, including templates and examples, under a URL ending in a slash. Serve JS modules with a JavaScript MIME type. Edit apiBaseUrl in js/config.js to match the public nginx API prefix. The default /umuannotator-api is provisional. The site host and API prefix are independent. If the site is on umuteam2.inf.um.es, relative API requests use that same host. Verify the actual location in the existing nginx configuration.

The proxy must map these requests to the corresponding root routes on the backend, removing the public prefix.

- GET /health returns service "umuannotator".
- GET /capabilities returns a configurations array.
- POST /analyze receives config_id, text, metadata and output_profile. It returns one document with text, annotations and relations.

127.0.0.1:8010 on Valencia is reachable locally on Valencia. A proxy on a different machine needs a working route to that service. Do not set a remote user's browser to localhost. A separate API origin needs appropriate CORS settings. A static preview server alone has no reverse proxy. The connection indicator retries discovery on click. Adjust connectionTimeout in js/config.js for slow discovery. Model requests have a cancel button which stops waiting in the browser. The server may continue processing.

## Workspace

Use + for a new analysis. Tabs are held in memory. Editing inputs clears the corresponding previous result. Download from Data before closing or reloading. Upload reads a single UTF-8 TXT file locally. Only Analyse text sends the text and metadata to the configured endpoint. Do not put credentials in the frontend.

- Overview shows counts, layer distribution and public configuration.
- Annotations uses Unicode code point offsets with exclusive ends. Toggle layers, search the table and select highlights. Dotted underlines mark overlapping annotations. Expand each inspector entry to view its fields. Colours use configuration hints and a fallback palette.
- Relations displays expandable predicates, arguments and metadata.
- Linguistic reads metadata.stanza.sentences[].words or falls back to tokens. Select Full and a configuration with Stanza. The compact profile may omit metadata.
- Data copies or downloads the original document as formatted JSON.

## Smoke test

Open the example and check all five views. Toggle ner, inspect the date and expand the reported speech arguments. Download the JSON. Then connect the backend and analyse a short text using food_en. For news_relations_es, try the example with metadata {"source":{"publication_date":"2026-12-27"}} and Full. Verify the server reports both pipelines loaded. Large documents are rendered in memory without pagination.

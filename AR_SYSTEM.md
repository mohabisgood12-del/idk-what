# AR and 3D Reconstruction System

## 1. Honest status first

- **No 3D models or AR experiences are seeded or bundled.** The AR tab shows an explicit empty state explaining
  that no verified reconstruction is available for that location.
- No reconstructions were fabricated, generated or scraped for this MVP.
- There is **no native mobile app** and no custom ARCore/ARKit code. 3D and AR placement rely on the
  `<model-viewer>` web component (`@google/model-viewer` v4) and the platform pathways it exposes.
- No GPS-anchored placement, image tracking, occlusion, multi-user AR or photogrammetry pipeline is implemented.
- What *is* implemented: a provenance-rich data model (`ArModel`, `ArExperience`), admin endpoints to register a
  model and attach it to a location (with audit logging), public delivery of active experiences in the location
  detail response, and a functional `<model-viewer>` component with capability detection and error fallbacks.

## 2. Data model

### `ArModel` — the asset and its provenance

Required when registering through `POST /api/v1/admin/models`: `title`, `format` (`GLB`, `GLTF`, `USDZ`), `url`
(hosted model URL), `creator`, `reconstructionMethod`, `periodLabel`, `license`; optional: `thumbnailUrl`,
`sourceMaterial`, `architecturalReferences`, `estimatedAccuracy`, `knownUncertainties`, `licenseUrl`, `version`,
`verificationStatus` (`VERIFIED`, `PARTIALLY_VERIFIED`, `UNVERIFIED`, `AI_ASSISTED`), `fileSizeBytes`.

Every field exists so that users can judge how trustworthy a reconstruction is: what it was reconstructed from,
by whom, under which licence, for which period, with which known uncertainties. A model without honest
provenance should not be published.

### `ArExperience` — the placement in context

Created with `POST /api/v1/admin/locations/:id/ar-experiences`: `title`, `periodLabel`, `modelId` (must exist),
`anchorType` (`SURFACE`, `IMAGE_TARGET`, `QR`, `GEO_ANCHOR`), optional `placementConfig` (JSON object),
`supportedDevices` (string array), `requiredAssets` (string array), `verificationStatus`, `version`. Starts
`active: true` (the service's public detail includes active experiences; verify in `locations/service.ts` if you
add filtering).

`anchorType` and `placementConfig` are stored as metadata for future placement methods. **The current viewer
does not implement QR, image-target or geo-anchoring**; it uses `<model-viewer>`'s default surface/Quick Look
placement. Do not claim those anchor types work until a viewer supports them.

`Comparison` (historical vs current media) is a separate model and is not part of the AR viewer.

## 3. Web viewer (`apps/web/src/components/ArViewer.tsx`)

- Detects WebGL at mount (`webgl2` then `webgl`). If WebGL is missing it shows: "3D viewing is not supported on
  this device because WebGL is unavailable" and still lists provenance/verification details.
- Renders `<model-viewer src={model.url} poster={model.thumbnailUrl} ar ar-modes="webxr scene-viewer quick-look"
  camera-controls touch-action="pan-y">` with a fixed-height container.
- If the `model-viewer` `error` event fires (network failure, bad asset), shows an explicit load-error message
  and provenance details instead of a broken viewer.
- Checks `canActivateAR` (on `load` and after a short timer) and reports whether the device exposes AR
  capability. If not, it says AR placement is unavailable and the interactive 3D viewer is the fallback.
- States clearly that AR placement uses the model-viewer default anchoring and is **not** locked to the real
  building's GPS position.

Platform behaviour inherited from `<model-viewer>` (not independently tested on physical devices in this
environment):

- Desktop / non-AR browsers: rotate/zoom interactive 3D.
- Android Chrome with ARCore/Scene Viewer: "View in AR" may be offered by the component for supported `GLB`
  models.
- iOS Safari: Quick Look / USDZ pathway where applicable; supply a `USDZ` asset for reliable iOS AR.
- WebXR support depends on browser/device; if unavailable `<model-viewer>` falls back to other `ar-modes` or
  plain 3D.

Actual AR placement on physical devices, model-viewer's WebXR/Scene Viewer/Quick Look output, and the `USDZ`
path have **not** been verified in this development environment (no physical AR device or headless AR runtime
was available). Treat those as platform-provided behaviour requiring QA on target devices.

## 4. How AR experiences reach the page

1. `GET /api/v1/locations/:id` includes `arExperiences: ArExperienceDTO[]` with their `model` (id, title, url,
   thumbnailUrl, creator, reconstruction method, period, accuracy, uncertainties, licence, version,
   verification status).
2. The location page's AR tab lists experiences and renders `ArViewer` for each (or shows the empty state when
   there are none).
3. There is no separate AR discovery endpoint; AR is always in the context of a recorded location.

## 5. Registering a real reconstruction (admin workflow)

Roles: `CONTENT_WRITER_ROLES` (`CONTENT_EDITOR`, `ADMIN`, `SUPER_ADMIN`). Every creation writes an audit log
entry (`model.created`, `ar_experience.created`).

```bash
# 1. Register the model (file must already be hosted at an https URL you control or are licensed to use)
curl -b editor-cookies.txt -H "Content-Type: application/json" -X POST \
  http://localhost:4000/api/v1/admin/models \
  -d '{
    "title": "Hagia Sophia — Justinianic phase (reconstruction)",
    "format": "GLB",
    "url": "https://example.org/models/hagia-sophia-537.glb",
    "thumbnailUrl": "https://example.org/models/hagia-sophia-537.jpg",
    "creator": "Example Digital Heritage Lab",
    "sourceMaterial": "Measured survey drawings, archaeological reports (cite precisely)",
    "reconstructionMethod": "Manual architectural modelling from published plans",
    "periodLabel": "537 CE, Justinianic phase",
    "architecturalReferences": "Cite the exact surveys/plans used",
    "estimatedAccuracy": "Overall dimensions within X%; interior detail interpretive",
    "knownUncertainties": "List what is conjectural (e.g. dome decoration, now-lost structures)",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "version": "1.0",
    "verificationStatus": "PARTIALLY_VERIFIED"
  }'

# 2. Attach it to a location as an experience
curl -b editor-cookies.txt -H "Content-Type: application/json" -X POST \
  http://localhost:4000/api/v1/admin/locations/<locationId>/ar-experiences \
  -d '{
    "title": "Hagia Sophia in the 6th century",
    "periodLabel": "537 CE",
    "modelId": "<modelId>",
    "anchorType": "SURFACE",
    "supportedDevices": ["WebXR-capable Android", "iOS Quick Look (USDZ)"],
    "verificationStatus": "PARTIALLY_VERIFIED",
    "version": "1.0"
  }'
```

The admin API does not upload or store model files; `url` must point to an existing asset under a licence that
permits distribution and derivative viewing. There is no admin UI form for AR records yet (API only; see
ROADMAP).

## 6. Content and licensing requirements

- **Rights first:** an architectural reconstruction is a derivative work. Use your own model, a model with a
  clear licence permitting redistribution/display, or an explicitly commissioned one. Record creator, licence,
  licence URL and source material. Do not upload models of copyrighted modern artworks or scans with
  non-commercial restrictions unless the use complies.
- **Evidence-based accuracy:** state which plans, surveys, archaeological reports or scholarly sources the
  geometry is based on. Mark reconstructions of lost structures as interpretive (`PARTIALLY_VERIFIED` or
  `UNVERIFIED` as appropriate), never `VERIFIED` unless the evidence and review support it.
- **AI-assisted models:** if generative/AI tools contributed, use `AI_ASSISTED` and explain the method and
  uncertainties. `AI_ASSISTED` is a verification value in the schema and is not a mark of reliability.
- **Size and export:** prefer compressed `.glb` (Draco/meshopt where appropriate) and a poster image; avoid
  500 MB+ assets (`fileSizeBytes` max is 500,000,000 in validation). Mobile devices need lightweight geometry.
- **Hosting:** `url` must be publicly reachable over HTTPS with permissive CORS for the web origin; third-party
  hosts must allow hot-linking. Self-host large assets on object storage/CDN before launch.
- **Attribution:** the location AR tab lists creator, licence and uncertainties from the DTO so attribution is
  visible next to the model.

## 7. Verification labels for AR

| Label | Meaning in practice |
| --- | --- |
| `VERIFIED` | Reviewed against cited evidence; uncertainties documented |
| `PARTIALLY_VERIFIED` | Grounded in evidence but with interpretive elements or incomplete documentation |
| `UNVERIFIED` | Not yet reviewed; treat as illustrative |
| `AI_ASSISTED` | Produced with AI/generative assistance; verify provenance before relying on it |

These labels are metadata set by editors; there is no automated validation of a model against reality.

## 8. Limitations and future work

- No seeded models; no evidence-based open assets were selected and shipped in this iteration.
- No AR admin UI; model registration and experience linking are API-only.
- No in-app model hosting/upload, thumbnail generation, glTF validation or size optimisation pipeline.
- No device QA performed for ARCore/ARKit/WebXR/Quick Look.
- No GPS anchoring, visual-inertial tracking, occlusion or site-specific alignment.
- WebXR/Quick Look AR button behaviour is delegated to `<model-viewer>`; CSP and asset CORS must allow the
  model origin in production.
- No automated viewer tests (jsdom/WebGL unavailable); only typecheck/build verify the component compiles.

See [ROADMAP.md](ROADMAP.md) for planned improvements.

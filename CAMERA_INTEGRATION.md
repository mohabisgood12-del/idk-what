# Camera Integration Policy and Operations

HeritageAR can list **explicitly authorized public camera sources** near a historical location. The feature is
intentionally conservative: no camera sources are seeded, nothing is discovered or scanned automatically, and no
stream is embedded by the bundled web app.

## 1. Non-negotiable rules

1. **Only public, publisher-authorized sources.** A camera may be listed only if its publisher explicitly
   permits public viewing and the operator has checked the publisher's terms. Record that verification in the
   camera's `verificationNotes`.
2. **No scanning, scraping, credential use or SSRF.** HeritageAR never discovers cameras on networks, never
   accesses private CCTV, never bypasses logins/paywalls and never accepts camera URLs from untrusted users.
   Cameras are entered manually by staff with camera-management roles.
3. **Nothing goes live automatically.** New records default to `PENDING_REVIEW` / `NOT_VERIFIED`. The public
   API only returns records with `active=true`, `authorizationState='AUTHORIZED'`, `lastKnownStatus != 'OFFLINE'`
   and within the radius.
4. **Never show offline as live.** `OFFLINE`, `TEMPORARILY_UNAVAILABLE`, `NOT_VERIFIED`, `RESTRICTED` and
   `EXTERNAL_ONLY` are shown with their real status and are never labelled "live". Offline cameras are omitted
   from nearby results.
5. **Honest empty states.** When no camera qualifies, the API returns an explanation and the UI shows "No
   authorized public live camera is available for this location" alongside historical/present-day media.
6. **Link out, don't re-host.** The UI links to the official publisher viewing page. The web app does not
   proxy, restream, record or embed arbitrary streams.

## 2. Roles and separation of duties

| Step | Who | Endpoint |
| --- | --- | --- |
| Enter / edit / retire camera metadata | `CAMERA_MANAGER`, `ADMIN`, `SUPER_ADMIN` | `POST/PATCH/DELETE /admin/cameras` |
| Trigger reachability check of publisher page | same roles | `POST /admin/cameras/:id/check` |
| Authorize / revoke / mark unauthorized (with notes) | `ADMIN`, `SUPER_ADMIN` only | `PATCH /admin/cameras/:id/authorization` |
| View camera list / health history | any admin-area role (read-only reviewers included) | `GET /admin/cameras`, `/admin/cameras/:id/health` |

The camera manager who enters a record **cannot** authorize it. A record cannot be created directly as
`AUTHORIZED`; the API rejects that with `400 BAD_REQUEST`.

## 3. Data captured per camera (`CameraSource`)

Required on create (see `cameraCreateSchema`): `name`, `publisher`, `publisherWebsite`, `locationId` (or
coordinates), `category` (from `CAMERA_CATEGORIES`: tourism, city, museum, historical site, public square,
public landscape, panoramic), `latitude`, `longitude`, `viewerPageUrl`, `streamType` (`HLS`, `DASH`, `WEBRTC`,
`IFRAME`, `EXTERNAL_LINK`), `embeddable`, `accessConditions`, `authorizationState` (not `AUTHORIZED`),
`streamUrl?`, `license?`, `coverage?`, `verificationNotes?`.

Stored automatically: `lastKnownStatus` (`NOT_VERIFIED` on create), `lastCheckedAt`, `lastVerifiedAt`,
`verifiedBy`, `active`, `createdAt`, `updatedAt`; health checks append to `CameraHealthCheck`.

All URLs must be absolute `http://` or `https://`. The public `CameraDTO` exposes the publisher page URL,
publisher website, access conditions, licence, last known status (with `statusLabel`/`sourceVerified` computed
in the mapper), verification/check timestamps and distance in km. It does not expose internal notes? — check the
mapper: `verificationNotes` is intentionally not in `CameraDTO`.

## 4. Authorization state machine (operational)

```
(new record) ──► PENDING_REVIEW ──► AUTHORIZED ──► REVOKED / UNAUTHORIZED
                      │                  │
                      └──► UNAUTHORIZED  └──► (can be re-authorized with notes)
```

`PATCH /api/v1/admin/cameras/:id/authorization` body: `{ authorizationState, notes? }`. When the requested state
is `AUTHORIZED`, non-blank `notes` are required (the reason/evidence of the verification decision); `lastVerifiedAt`
is set and `verifiedBy` records the actor. Any transition writes `camera.authorization.<state>` to the audit log.
Revoking hides the camera from public output on the next request.

`DELETE /api/v1/admin/cameras/:id` does not physically delete: it sets `active=false`,
`authorizationState='REVOKED'`, `lastKnownStatus='NOT_VERIFIED'` and writes `camera.revoked`.

## 5. Public visibility rules

`getNearbyCameras(lat, lng, radiusKm)`:

1. Bounding-box prefilter on `latitude`/`longitude`.
2. `active=true`, `authorizationState='AUTHORIZED'`, `lastKnownStatus not in ('OFFLINE')`.
3. Haversine distance ≤ `radiusKm`, sorted nearest first, `take: 100` candidates.
4. Returns `{ cameras, searchRadiusKm, message }` where `message` is an honest sentence only when `cameras` is
   empty.

Radii: `GET /api/v1/cameras/nearby` defaults to **1.5 km** (`CAMERA_NEARBY_RADIUS_KM`, overridable up to 200 km
by query for explicit map queries). A location detail computes cameras around the location's coordinates with
the 1.5 km default.

The camera's `locationId` is informational; proximity is coordinate-based. Historical and present-day
photographs remain visible when no camera is available.

## 6. Health checks — what they do and do not prove

`POST /api/v1/admin/cameras/:id/check` (camera-manager roles):

- Runs `assertSafeExternalUrl(viewerPageUrl)` (http/https only, no embedded credentials, hostname cannot
  resolve to loopback/private/link-local/CGNAT/multicast/reserved addresses — see SECURITY.md).
- Performs an HTTP `GET` on the **official publisher page** (following redirects) with
  `CAMERA_CHECK_TIMEOUT_MS` (default 8000 ms) and cancels the body.
- Maps the outcome:
  - 2xx → `AVAILABLE` ("Publisher page responded with a success status at check time.")
  - 5xx or 429 → `TEMPORARILY_UNAVAILABLE`
  - other non-OK status → `OFFLINE`
  - network/timeout error → `OFFLINE`
- Appends a `CameraHealthCheck` row `{ status, httpStatus, latencyMs, note, checkedAt }`, updates
  `CameraSource.lastKnownStatus` and `lastCheckedAt`, writes `camera.checked`.

**Limitations:** this checks reachability of the HTML page, not that a video stream is actually broadcasting,
not its content, and not whether the page still embeds a live player. `AVAILABLE` is labelled "publisher page
last responded" semantics (`statusLabel`), not a guarantee of live video. The check follows redirects; the
final redirect target is not re-validated against private IP ranges by the fetch implementation (residual SSRF
risk documented in SECURITY/ROADMAP). Checks are only run manually by authorized staff.

## 7. What the web app renders

`CameraAvailability` + `CameraCard` in `apps/web/src/components/LocationSections.tsx`:

- Empty list → notice "No authorized public live camera is available for this location" with the API message
  and a statement that only verified public sources are listed.
- Non-empty → cards showing name, status code and human label, distance, publisher + website link, access
  conditions, licence, last check and authorization verification date.
- If `lastKnownStatus === 'AVAILABLE'`, `embeddable` is true, `streamUrl` exists and `streamType === 'HLS'`, the
  card notes that an HLS URL is registered but in-browser HLS playback is not bundled; it does not render a
  video player.
- Always offers "Open official viewing page ↗" (`viewerPageUrl`, new tab with `rel="noreferrer noopener"`).
- If the status is not `AVAILABLE`, it explicitly says the source is not reported as available and is not shown
  as live.
- No iframes, no proxying, no embedded third-party scripts. If embedding is added later, review publisher
  terms, iframe/CSP requirements and privacy implications first.

## 8. Operator checklist before adding a real camera

- [ ] Identify the official publisher (municipality, museum, tourism authority, etc.) and the official viewing
      page URL. Confirm it is a public page intended for general viewing.
- [ ] Read the publisher's terms of use / copyright / camera policy. Confirm linking and (if applicable)
      embedding are allowed. Keep a record of the date and what you checked.
- [ ] Do not use private, login-protected, paywalled, residential or law-enforcement cameras.
- [ ] Confirm coordinates and the related `locationId`.
- [ ] Create the record as `PENDING_REVIEW` with evidence in `verificationNotes`, `accessConditions` and licence.
- [ ] Run a check and inspect the result; remember it only proves page reachability.
- [ ] Have a second administrator authorize it with notes (`AUTHORIZED`). The creator cannot authorize it alone.
- [ ] Re-check periodically. Revoke or deactivate immediately if the publisher changes terms or the page moves.
- [ ] Do not download, record, restream or archive the feed without explicit permission.

## 9. API examples

Camera manager creates a record (cookie jar from login not shown):

```bash
curl -b camera-cookies.txt -H "Content-Type: application/json" -X POST \
  http://localhost:4000/api/v1/admin/cameras \
  -d '{
    "name": "Example Public Square Webcam",
    "publisher": "Example Municipality",
    "publisherWebsite": "https://example.org/",
    "latitude": 41.02, "longitude": 28.97,
    "category": "PUBLIC_SQUARE_CAMERA",
    "viewerPageUrl": "https://example.org/webcams/square",
    "streamType": "EXTERNAL_LINK",
    "embeddable": false,
    "accessConditions": "Public webcam page published for general viewing.",
    "license": "Publisher terms",
    "authorizationState": "PENDING_REVIEW",
    "verificationNotes": "Visited official page; public tourism webcam."
  }'
```

Administrator authorizes (notes required):

```bash
curl -b admin-cookies.txt -H "Content-Type: application/json" -X PATCH \
  http://localhost:4000/api/v1/admin/cameras/<cameraId>/authorization \
  -d '{"authorizationState":"AUTHORIZED","notes":"Terms checked 2026-12-19: public page, linking permitted."}'
```

Check and health history:

```bash
curl -b camera-cookies.txt -X POST http://localhost:4000/api/v1/admin/cameras/<cameraId>/check
curl -b admin-cookies.txt http://localhost:4000/api/v1/admin/cameras/<cameraId>/health
```

Retire a camera:

```bash
curl -b camera-cookies.txt -X DELETE http://localhost:4000/api/v1/admin/cameras/<cameraId>
```

## 10. Current status

- No camera sources are seeded, and none were verified against real publishers for this MVP.
- The admin API, RBAC, audit logging, URL safety checks and public filtering are implemented and covered by the
  test suite with **synthetic fixture** cameras (authorized, unauthorized, offline and inactive) — those fixtures
  exist only in tests, never in the seeded application database.
- There is no camera discovery, scraping, stream probing, recording, transcoding, WebRTC/HLS playback engine,
  or automated scheduling of health checks. These are intentionally absent or listed in ROADMAP.md.

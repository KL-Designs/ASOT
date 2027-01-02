# Part B — Operations + J2 API

Scope: 43 files under `app/api/operations/**`, 12 files under `app/api/j2/**`. All read in full.

---

## `app/api/operations/` (top-level and flat routes)

#### /api/operations
- **Security:** the list branch is reachable unauthenticated and now projects out `internalNotes`, `zeusNotes`, `missionDevelopment` and `acknowledgements`. Excluded by name rather than allow-listed, so a new *private* field must be added to that list. The `?id=` branch is separate — it returns a full document and is gated on `operations.viewInDevelopment` for in-development missions.
- **GET** — list/search operations; supports `?id=` (single mission), `?month`/`year`, `?status` (comma list), `?search`, `?limit`, `?authorId`. Non-HQ (no `PERMISSIONS.operations.viewInDevelopment`) never sees `In Development` ops. Gate: none required for read (HQ check only gates visibility filtering). Collections: `Db.operations`.

#### /api/operations/activity
- **GET** — returns last 100 `operationActivity` log entries for `?id=` operation, newest first. Gate: any authenticated user (cookie token check only, no role check). Collections: `Db.operationActivity`.

#### /api/operations/bin
- **GET** — lazy-purges operations/campaigns/campaign-missions soft-deleted >180 days ago, then returns all soft-deleted operations (recycle bin view). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`, `Db.operationCampaigns`, `Db.campaignMissions`.

#### /api/operations/content
- **POST** — sets `content` field (ProseMirror JSON) on an operation by `id`. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.

#### /api/operations/delete
- **GET** — soft-deletes an operation (`?id=`), sets `deletedAt`/`deletedBy`/`deletedByName`; logs action. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`. Side effects: `logAction('operation.delete')`; notifies the J2 leads (`PERMISSIONS.departmentLeads.j2`, minus the deleter) by site notification + `sendMeetingDM`, not awaited into the response.

#### /api/operations/duplicate
- **GET** — duplicates an operation (`?id=`) into a new doc titled "X (Copy)". Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.

#### /api/operations/duplicate-partial
- **POST** — copies selected `sections[]` (by id) from a source op to a target op; optional `replacePlatoon11` does a text find/replace ("1-1" → "1-2") across ProseMirror text nodes. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.

#### /api/operations/image
- **GET** — serves an uploaded operation image by `?id=` (UUID) + `?ext=`; validates UUID pattern and allowed extension, reads from `./uploads/operations/`. Gate: none (public). Collections: none (filesystem).

#### /api/operations/maps
- **GET** — returns available terrain worlds via `getAvailableWorlds()` (from `lib/maps`). Gate: none. Collections: none.

#### /api/operations/new
- **GET** — creates a new blank operation (status `In Development`, default Zeus Notes + OCAP pages), stamps `ownedBy`/`ownedByName`. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`, `Db.users` (lookup display name). Side effects: `logAction('operation.create')`.

#### /api/operations/notes
- **POST** — sets `internalNotes` on an operation by `id`. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.

#### /api/operations/purge
- **GET** — clears `deletedAt`/`deletedBy`/`deletedByName` on an op (undo soft-delete before restore semantics — actually identical to restore). Gate: `PERMISSIONS.departments.j4`. Collections: `Db.operations`.

#### /api/operations/restore
- **GET** — clears `deletedAt`/`deletedBy`/`deletedByName` on an op (`?id=`) to restore from recycle bin. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.

#### /api/operations/update
- **GET** — bulk field-update endpoint driven entirely by query params (`title`, `date`, `loreDate`, `department`, `themeColor`, `pageTheme`, `coverImage`, `status`, `mapWorld`, `customTheme`, `isSingleMission`, `ownedBy`+`ownedByName`, `billetPoints`). `ownedBy`/`billetPoints` changes require J2 lead or `members.editRestricted`; **`status` requires `operations.overrideLifecycle`** — setting it by hand is an override, not an edit ("In Development" suspends every automation), and normal lifecycle progression no longer comes through here at all (the stage write derives it — see `attendance/platoons` + `statusForStage`). Gate: `PERMISSIONS.operations.write` (plus extra checks for status, owner and billet fields). Collections: `Db.operations`, `Db.operationAttendance` (a `date` change recomputes the derived `rsvpOpenAt` from the stored `rsvpOpenOffsetMins`, so the RSVP window follows the operation). Side effects: `logAction('operation.edit')`.

#### /api/operations/upload
- **POST** — uploads an image file (multipart `file` field), validates extension + magic-byte signature, bounds and re-encodes it via `normaliseImage(..., OPERATION_PRESET)`, writes to `./uploads/operations/{uuid}.{ext}`, returns URL for `/api/operations/image`. Gate: `PERMISSIONS.operations.write`. Collections: none (filesystem). The preset **preserves format** and the stored extension is taken from what was actually written, since this route serves images back by that extension — deriving it from the upload's own filename would let name and bytes disagree after a re-encode.

#### /api/operations/zeus-notes
- **GET** — paginated list of recent operations (title/date/status/zeusNotes) with `?search`/`?page` for the J6 notes tab. Gate: `PERMISSIONS.departments.j6`. Collections: `Db.operations`.
- **POST** — sets `zeusNotes` on an operation by `id`. Gate: `PERMISSIONS.departments.j6`. Collections: `Db.operations`.

---

## `app/api/operations/templates/`

#### /api/operations/templates
- **GET** — lists all operation templates, newest first. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationTemplates`.
- **POST** — creates a template snapshot (sections/pages/extraPageSections) from an existing operation (`sourceOperationId`). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationTemplates`, `Db.operations` (read source).
- **PATCH** — `{ id, kind?: 'single' | 'campaign', isDefault }` sets or clears the one template new single missions (`isDefault`) or a campaign's mission slots (`isCampaignDefault`) start from (clears all others first). GET also returns `canSetDefault`. Gate: `PERMISSIONS.operations.write` AND `PERMISSIONS.departmentLeads.j2`. Collections: `Db.operationTemplates`. Side effects: `logAction('operation.template.setDefault' | 'clearDefault')`.
- **PUT** — `{ id }` refreshes a template's sections, pages and `yjsState` from its `sourceOperationId` (recorded by POST since 2026-10-30; older templates get 409). Gate: `PERMISSIONS.operations.write`. Side effects: `logAction('operation.template.refresh')`. UI: J2 → Admin → Templates (`app/dashboard/j2/tabs/TemplatesTab.tsx`, `?view=settings&admin=templates`), whose Open link edits the source mission with `?from=j2-templates`.
- **DELETE** — deletes a template by `?id=`. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationTemplates`.

#### /api/operations/templates/apply
- **POST** — creates a new operation pre-populated with a template's `sections`/`pages`/`extraPageSections`; title defaults to "New Mission DD/MM/YYYY". Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationTemplates`, `Db.operations`.

---

## `app/api/operations/campaigns/`

#### /api/operations/campaigns
- **GET** — lists campaigns; `?includeDeleted=true` requires write access, otherwise excludes soft-deleted. Gate: none for normal read; `PERMISSIONS.operations.write` for `includeDeleted`. Collections: `Db.operationCampaigns`.
- **POST** — creates a campaign (name/description/startDate/endDate). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationCampaigns`.
- **PATCH** — renames/re-describes a campaign, or restores from soft-delete (`restore: true`), or status-only update (validates against `['Active','Upcoming','Completed','In Development']`). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationCampaigns`.
- **DELETE** — soft-deletes a campaign (`?id=`), keeps linked ops intact, reversible via PATCH restore. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationCampaigns`. Side effects: notifies J2 leads + campaign creator via `createNotification` + `sendMeetingDM` (async, best-effort).

#### /api/operations/campaigns/assign
- **POST** — sets `campaignId` on an operation (`operationId`, `campaignId` in body). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.
- **DELETE** — unsets `campaignId` on an operation (`?operationId=`). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`.

#### /api/operations/campaigns/[id]/normalise
- **POST** — auto-groups unlinked ops in a campaign by Roman-numeral + day-slot (Sat/Sun) suffix parsed from titles, creates missing `CampaignMission` docs, and stamps `campaignMissionId`/`daySlot` on each op. Idempotent (skips already-linked ops). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`, `Db.operationCampaigns`, `Db.campaignMissions`.
- The pass itself lives in `lib/operations/normalise-campaign-run.ts` (grouping in `lib/operations/normalise-campaign.ts`) so `normalise-all` below can run exactly the same one — a route file may not export a helper under `typedRoutes`. Response shape unchanged.

#### /api/operations/campaigns/[id]/shift
- **GET** `?opId=&deltaMs=` — preview of moving the rest of a campaign after mission `opId`'s date moved by `deltaMs`: the campaign's current and new start/end (shifted by whole days) and every non-deleted mission's current and new date. Completed/Archived missions and the edited mission itself don't move. **POST** `{ opId, deltaMs }` — applies it: each other mission's `date`, its `rsvpOpenAt` (from `rsvpOpenOffsetMins`, as `/api/operations/update` does) and the `date` in its collab doc's `meta` map; then the campaign's `startDate`/`endDate`. Asked by `CampaignShiftDialog` in the editor. Logs `campaign.shift`. Gate: `can(me, 'orders.details')`. Collections: `Db.operationCampaigns`, `Db.operations`, `Db.operationAttendance`.

#### /api/operations/campaigns/normalise-all
- **POST** — runs the per-campaign normalise pass over every non-deleted campaign, sequentially. Same gate and same `runCampaignNormalise` as `[id]/normalise`, so the two cannot disagree about what a title means. Returns `{ ok, totals, campaigns[] }`: per campaign the name, `created`, `linked` and the **titles of every op it could not group** (no Roman numeral suffix), plus an `error` string for any campaign whose pass threw — one failure is reported and the rest still run, mirroring `app/api/gallery/admin/bulk`. `maxDuration = 300`. Logs `operation.campaign.normaliseAll` via `logAction`. Gate: `PERMISSIONS.operations.write`. Collections: `Db.operationCampaigns`, `Db.operations`, `Db.campaignMissions`, `Db.actionLogs`.

---

## `app/api/operations/campaign-missions/`

#### /api/operations/campaign-missions
- **GET** — lists missions for `?campaignId=` sorted by `sequence`; `?includeDeleted=true` returns only soft-deleted. Gate: any authenticated user. Collections: `Db.campaignMissions`.
- **POST** — creates a campaign mission (`campaignId`, `name`, `sequence`). Gate: `PERMISSIONS.operations.write`. Collections: `Db.campaignMissions`.

#### /api/operations/campaign-missions/[id]
- **PATCH** — updates mission `name`/`sequence`, or restores from soft-delete (`body.restore`) and re-links previously-unlinked Saturday/Sunday ops. Gate: `PERMISSIONS.operations.write`. Collections: `Db.campaignMissions`, `Db.operations`.
- **DELETE** — soft-deletes a mission, unlinks its Saturday/Sunday ops (`campaignMissionId`/`daySlot` unset, keeps op itself), then async-notifies J2 leads + mission/campaign creator. Gate: `PERMISSIONS.operations.write`. Collections: `Db.campaignMissions`, `Db.operations`, `Db.operationCampaigns` (read), `Db.users` (recipients). Side effects: `createNotification` + `sendMeetingDM` (best-effort, async).

#### /api/operations/campaign-missions/[id]/link
- **POST** — links an operation to a mission's `saturdayOpId`/`sundayOpId` slot; stamps op with `campaignMissionId`, `daySlot`, and parent `campaignId`. Gate: `PERMISSIONS.operations.write`. Collections: `Db.campaignMissions`, `Db.operations`.
- **DELETE** — unlinks an operation from a mission slot (`?daySlot=`), unsets `campaignMissionId`/`daySlot`/`campaignId` on the op. Gate: `PERMISSIONS.operations.write`. Collections: `Db.campaignMissions`, `Db.operations`.

---

## `app/api/operations/ocap/` (After-Action recording integration)

#### /api/operations/ocap/inspect
- **GET** — debug endpoint: `?filename=` downloads an OCAP recording and streams-parses it to report unique event types, sample entity frames, and framesFired samples (developer diagnostics). Gate: `PERMISSIONS.pages.operationsEdit`. Collections: none (external OCAP file + `lib/ocap`). Side effects: fetches from `OCAP_API_URL`.

#### /api/operations/ocap/recordings
- **GET** — proxies `OCAP_API_URL/api/v1/operations`, filters to `conversionStatus === 'completed'`, maps into a slim `OcapRecording[]` shape sorted by date desc. Gate: `PERMISSIONS.pages.operationsEdit`. Collections: none. Side effects: external fetch to OCAP API.

#### /api/operations/ocap/sync
- **POST** — SSE streaming endpoint: downloads an OCAP recording, parses kill/player stats, matches players to website members, and saves `ocap` data onto the operation doc; also persists live `ocapSync.stage` progress on the op for polling. `maxDuration = 300`. Gate: `PERMISSIONS.pages.operationsEdit`. Collections: `Db.operations`. Side effects: downloads from `OCAP_API_URL`, streams SSE progress events.

#### /api/operations/ocap/sync-status
- **GET** — returns the current `ocapSync` progress sub-document for `?operationId=` (poll target for the sync SSE above). Gate: `PERMISSIONS.pages.operationsEdit`. Collections: `Db.operations`.

---

## `app/api/operations/[id]/` (per-operation routes)

#### /api/operations/[id]/acknowledge
- **GET** — returns whether current user acknowledged a doc page (`?pageId=`, default "main"), full ack list, eligible users (`PERMISSIONS.attendance.confirm` roles), and not-yet-acknowledged list. Gate: public view allowed (me optional) but requires op to exist. Collections: `Db.operations` (existence check), `Db.operationDocAcks`, `Db.users` (eligible list).
- **POST** — records current user's read-receipt acknowledgement for a page (idempotent — returns `alreadyAcknowledged` if repeat). Gate: `PERMISSIONS.attendance.confirm`. Collections: `Db.operationDocAcks`, `Db.operations` (existence check).

#### /api/operations/[id]/comments
The comment thread under an operation's orders (rendered by `components/comments/OrdersComments.tsx`). Shared logic in `lib/operations/comments.ts`.
- **GET** — the thread (live comments plus deleted "shells" that still have a visible reply, stripped server-side), each with the author's callsign colour, plus `myId`, `canModerate`, `missionMakerName` (null when the op has no `ownedBy` or the reader is the owner). Gate: `commentViewer()` = signed in + `hasDashboardAccess`. Collections: `Db.operationComments`, `Db.operations`, `Db.orbatPositions`, `Db.orbatSectionMeta`.
- **POST** — adds a comment (`content`, optional `parentId`, optional `notifyMissionMaker`). Gate: same. Collections: `Db.operationComments` (insert). Side effects: `createNotification` + `sendMeetingDM` to `operation.ownedBy` when notify is ticked; `createNotification` to the parent comment's author on a reply.

#### /api/operations/[id]/comments/[commentId]
- **PATCH** — edits own comment; sets `isEdited`. Gate: author only. Collections: `Db.operationComments`.
- **DELETE** — soft-deletes. Gate: author OR `PERMISSIONS.operations.write`. Collections: `Db.operationComments`.

#### /api/operations/[id]/live-status
- **GET** — lightweight poll endpoint for the operation viewer status bar: returns op `status`/`date` + attendance `rsvpOpen`/`rsvpOpenAt`/`rsvpCloseOffsetMins`/`confirmationOpen`/`confirmationOpenedAt`/`stage`. Gate: none (public). Collections: `Db.operations`, `Db.operationAttendance` (projections only).

#### /api/operations/[id]/mission-development
- **POST** — records a dev-check completion (`checkId`, `reviewerName`, `comments`, `outcome`) into `missionDevelopment.completions.{checkId}` on the op. Gate: `await hasPermission(me, 'departmentLeads.j2')`. Collections: `Db.operations`.
- **DELETE** — removes a dev-check completion (`?checkId=`). Gate: `await hasPermission(me, 'departmentLeads.j2')`. Collections: `Db.operations`.

#### /api/operations/[id]/orders-check
- **GET** — returns the active (uncompleted) `orders_check` task for this op, if any. Gate: `PERMISSIONS.departments.j2`. Collections: `Db.tasks`.
- **POST** — J2 member requests an orders check from J2 leads (`preferredAt`, `comments`); creates a `Task` (`type: 'orders_check'`), errors if one already pending. Gate: `PERMISSIONS.departments.j2`. Collections: `Db.operations` (read), `Db.tasks`, `Db.users` (J2 leads lookup). Side effects: `createNotificationForRole(j2Lead)` + `sendTaskAssignedDM` to each J2 lead.
- **DELETE** — requester (or J2 lead) cancels their pending orders-check task (`?taskId=`). Gate: `PERMISSIONS.departments.j2` (+ ownership or lead check). Collections: `Db.tasks`. Side effects: `createNotificationForRole(j2Lead)`.
- **PATCH** — J2 lead `confirm`s or `propose`s an alternate time on a pending check; any J2 member can `set_reminder` (personal reminder timestamp). Gate: `PERMISSIONS.departments.j2` for `set_reminder`; `await hasPermission(me, 'departmentLeads.j2')` for `confirm`/`propose`. Collections: `Db.tasks`. Side effects: `createNotification` to requester on confirm/propose.

#### /api/operations/[id]/publish
- **POST** — transitions operation status `In Development` → `Upcoming` (409 if not currently In Development). Gate: `PERMISSIONS.operations.write`. Collections: `Db.operations`, `Db.users` (performer display name). Side effects: `createNotificationForRole('All Staff')` + J2 leads via `getGrantedUserIds('departmentLeads.j2')`; `logAction('operation.publish')`.
- **DELETE** — unpublish: `Upcoming` → `In Development` (409 otherwise, or once the attendance stage has reached `op_running`). If sign-ups were open or closed the stage goes back to `preparing`; RSVPs already given are kept. Notifies All Staff (withdrawn) and J2 leads; `logAction('operation.unpublish')`. Gate: `can(me, 'orders.write')`. Button: the editor header's Publish button reads ↓ Unpublish while the op is Upcoming.

#### /api/operations/[id]/remind
- **POST** — notifies all "All Staff" users who haven't yet acknowledged orders for this op. Gate: `PERMISSIONS.operations.write` OR `await hasPermission(me, 'departmentLeads.j2')`. Collections: `Db.operations` (read title+acknowledgements), `Db.users` (All Staff list). Side effects: `createNotification` per unacknowledged user.

---

## `app/api/operations/[id]/attendance/` (attendance sub-resource)

#### /api/operations/[id]/aar (and sub-routes)
- The After Action Report; the page and its rules are described under `app/operations/[id]/aar/` in G. **GET/PUT** `/aar` (own report and feedback including `enjoyment`; `unlocked`, `bypass`, `viewableSections`, `canCommend`, `missionAar`; PUT logs `operations.aar.editOther` when writing someone else's). Row 328/330 additions: **GET** `/aar/consolidated`, **PUT** `/aar/mission` (Mission AAR block, `operation_mission_aars`), **POST** `/aar/settings` (toggle the block, campaign or operation), **POST/DELETE** `/aar/commendations` (`operation_commendations`), **GET** `/aar/members?on=1` (search the night's attendees). Gates: `can(me,'aar.view'|'aar.write'|'aar.manage')` plus the positional checks in `lib/operations/aar-access.ts`. All writes logged.

#### /api/operations/[id]/intel (and sub-routes)
- Rows 331, 332: the **Intelligence Report**. Every route opens with `intelGate` (`intel/gate.ts`: signed in, real operation, `loadIntelContext`). **GET** `?view=active|review|deleted` (players only ever get Active, filtered on the server by `playerCanSee`; `?source=aar` returns the caller's own submissions from this operation for the AAR block). **POST** adds an entry (`fromAar`, `starting` for assessors, `hiddenUntil` for assessors; `pending` when the campaign requires approval and the author is not an assessor). **GET/PATCH/DELETE** `/intel/{entryId}` (PATCH `action`: `edit` pushes the old text to `versions`, `assess`, `approve`, `release`, `hide`, `restore`; DELETE soft-deletes with a reason). **POST** `/intel/{entryId}/vote` (`1`/`-1`/`0`, one per member, unique index). **POST/DELETE** `/intel/{entryId}/comments` (staff only both ways). **PUT** `/intel/settings` (saved on the campaign, or the operation outside one; `intel.manage`). Gates: `can(me,'intel.add'|'intel.assess'|'intel.manage')` plus `intelStanding` (staff on the night may add; the owner holds all three). Collections: `intel_entries`, `intel_votes`, `intel_comments`, `campaign_missions` (sequence), `operation_campaigns`. All writes logged (`intel.entry.*`, `intel.comment.*`, `intel.settings.update`). Indexes: `scripts/2026-10-29-intel-indexes.mjs`.

#### /api/operations/[id]/doctrine
- Rows 334, 335. **GET** the operation's Enemy Doctrine, resolved Faction → Campaign → Mission and, once the operation has happened, pinned to the versions in force on the night (`operationDoctrine` / `resolve` in `lib/doctrine/db.ts`); without one, the published factions to start from. **POST** `{factionId}` sets it up, reusing or creating the campaign's doctrine for that faction inside a campaign. Gate: `doctrineStanding` (`app/api/doctrines/gate.ts`): view needs `doctrine.view`; writing a campaign or mission level also opens to `orders.write` and the operation's owner.

#### /api/operations/[id]/attendance
- **GET** — builds the full attendance roster view: merges ORBAT positions (ordered by category/section/position) with existing attendance records, includes reservists in uncovered slots, resolves display names/avatars from `Db.users`, and returns `sectionRolesMap` + `sectionMeta` (per `(category, sectionTitle)`, now including `patch` so the board can render unit badges) (with Discord role colors) for the UI. Gate: none explicit (public read). Collections: `Db.operationAttendance`, `Db.orbatPositions`, `Db.orbatSectionMeta`, `Db.roles`, `Db.users`.
- **POST** — initialises/upserts the attendance doc for an op (`rsvpOpen`, `confirmationOpen` flags); stamps `confirmationOpenedAt` when confirmation transitions open and triggers section-leader task creation. Gate: any authenticated user (`client.fetchMe()` only, no role check). Collections: `Db.operationAttendance`. Side effects: `createAttendanceTasksForOperation()` (lib/attendance/tasks) when confirmation newly opens.

#### /api/operations/[id]/attendance/confirm
- **POST** — section leaders (or HQ/All Staff) confirm which RSVPed members actually attended (`confirmedUserIds[]`, optional `sectionTitle` for HQ scoping); auto-creates minimal records for ORBAT members who never RSVPed; defaults `attendanceType` to `'ATTENDED'`; rolls up confirmed nights into `milpac.billetCounts.primaryNightOps`/`secondaryNightOps` on `Db.users` via bulkWrite. Gate: section leader (`orbatPositions.isSenior`) or `PERMISSIONS.attendance.confirm` roles or `'HQ Staff'`; requires `attendance.confirmationOpen === true`. Collections: `Db.operationAttendance`, `Db.orbatPositions`, `Db.users` (bulkWrite billet counts).

#### /api/operations/[id]/attendance/roles
- **GET** — the roles the board's add-position picker can offer: `_id`, `name`, `tag`, `categories` and nothing else. A deliberately narrow projection: the Roles Manager's own `/api/admin/orbat/roles` returns whole role documents (Discord role ids, TS group ids, granted permission keys) and is gated on `admin.manageOrbat` for that reason — widening *that* gate to everyone who can manage attendance would hand out the unit's grant configuration to make a dropdown work. `categories` is returned rather than filtered server-side because the picker needs it per section and there are five categories on one board. Gate: `attendance.manage` (three-armed). Collections: `Db.orbatRoles`.

#### /api/operations/[id]/attendance/simulate
- **POST** — **development only**; fills the board with plausible attendance for looking at. The `NODE_ENV === 'production'` check runs *before* authentication, so no configuration exposes it in production — a permission check alone would leave it one bad grant away from wiping a live operation's attendance. Uses real members (the roster's ORBAT holders plus whoever actually sits in the reservist categories, minus anyone counted twice), so a generated board shows how real names wrap. Overwrites `roster` and every RSVP answer, bumps `rosterRev`. Optional `seed` for a reproducible run, and `turnout` (`quiet` | `medium` | `busy`, default `medium` — an unrecognised value is an ordinary night rather than a 400, since the only caller is the dev panel). Gate: not-production **and** `attendance.manage` (three-armed). Collections: `Db.operationAttendance`, `Db.orbatPositions`. Model: `lib/attendance/simulate.ts`.

#### /api/operations/board
- **GET** — everything the public operations board draws, in one request: the upcoming band, a
  page of the archive, facet counts, a month histogram, and the campaign/mission refs the client
  groups with. Query: `q`, `campaign`, `unit`, `terrain`, `mine=1`, `from`/`to` (`YYYY-MM`), `skip`.
- **Separate from `/api/operations` on purpose.** That endpoint has four other callers (dashboard
  overview, J2 tab, calendar modal, and search) and none of them want attendance joined in, facet
  aggregations or paging — widening it would make all of them pay for this page.
- **Past and future are split by the clock, not by `status`.** Status drifts: an operation that ran
  last month can still read `Upcoming` because nobody advanced it. Partitioning on the date means a
  mission that has happened is in the archive whatever its status says.
- **In-development operations are excluded everywhere.** Staff get a *count* (gated on
  `pages.operationsEdit`) pointing at the J2 dashboard; the operations themselves never leave it.
- Attendance is joined only for the operations on screen — a `$lookup` across the collection would
  read every attendance document to render twenty rows. Turnout is the *confirmed* count, which is
  what a section leader recorded actually happened; the pre-op number is the `attending` RSVP count.
- Facet counts ignore their own facet's selection, so "Unit" still shows what switching to another
  unit would give rather than reading `1-3 · 142` and zero everywhere else. The histogram likewise
  ignores the range selection, so bars outside it can be dimmed rather than dropped.
- Fields are **allow-listed**, not excluded by name: this route is reachable signed out, and a field
  added to the operation model later must not become public by default.
- Gate: public (personal fields resolve only when signed in). Collections: `Db.operations`,
  `Db.operationAttendance`, `Db.operationCampaigns`, `Db.campaignMissions`. Model:
  `lib/operations/board.ts`.

#### /api/operations/[id]/attendance/roster
- **POST** — every write to the live attendance board, for both audiences. Member actions (`attend` / `decline` — answer the RSVP; `attend` reclaims the member's own ORBAT position if they are not already standing somewhere — the decline-then-change-your-mind case — displacing whoever took it back to the pool and **notifying them** (site notification + Discord DM, `attendance_position_reclaimed`), while leaving alone anyone who had deliberately claimed a position elsewhere; `decline` gives up any position held so it reopens rather than sitting reserved all window; `claim` a specific open position, `leave` it, `prefer` a section/role and sit in the pool) are allowed only while `stage === 'rsvp_open'` — **the RSVP freeze is enforced here, not by a disabled button**. Staff actions (`assign` — which swaps when the destination is occupied, `autofill` the pool honouring preferences, `addSlot` — takes a `roleId`, and **re-checks the role's category scope server-side** via `roleAllowedIn` before writing, because a picker that filters its own dropdown is a convenience and not a rule; `removeSlot`; `resnapshot` — throws the roster away and cuts a fresh one from the ORBAT, destructive and the escape hatch for a roster that no longer matches its assigned units, also the only way to cut a board for an operation whose RSVP opened before rosters existed) need `attendance.manage` and are not bound by the window. Every write is computed from `rosterRev` and only lands if that revision is still current, retrying up to 3× against the winner — two members claiming the same position is the normal case on op night, not the edge case. `rosterRev` is also what the live board broadcasts over Y.js. Gate: authenticated for member actions; `attendance.manage` (three-armed, see `platoons`) for staff actions. Collections: `Db.operationAttendance`. Side effects: `logAction('attendance.*')`. Action shapes: `lib/attendance/actions.ts`.
- **Responds with `{ ok, rev, roster, member }`** — `member` being the acting member's record as it now stands, whenever the write touched it. The client applies both rather than refetching. Sending the roster alone was a 30-second bug: everything RSVP-shaped on the board (which button is lit, whether a position reads held or declined, who is in the pool) derives from the *record*, and `attend` does not necessarily change the roster at all, so the person who pressed the button watched their own answer do nothing until the backstop poll came round.

#### /api/operations/[id]/attendance/manage
- **POST** — HQ-only bulk record editor: `moves` (change `reservistSection`), `removals`, `additions` (new records), `roleChanges` (update `orbatRole`) applied to `attendance.records`. Gate: `PERMISSIONS.admin.manageOrbat`. Collections: `Db.operationAttendance`.

#### /api/operations/[id]/attendance/rsvp
- **POST** — member's own RSVP submission (`status: 'attending' | 'not_attending'`, optional `reservistSection`/`reservistRole`); updates existing record or inserts new one keyed off ORBAT position; requires `attendance.rsvpOpen === true`. **No longer writes `orbatRole` on update** — it used to overwrite it with the role taken in another section and overwrite it back on leaving, destroying the only record of where a member belongs; per-operation position is the roster's business now (`roster[].occupantUserId`), so this record keeps ORBAT identity and the roster keeps the assignment. **Declining here also releases the member from the roster** (`releaseMember`, bumping `rosterRev` so a board write already in flight cannot silently overwrite it) — this route predates the board and only ever wrote the record, which left members stored as the occupant of a position they had declined. Only the release: reclaiming a home position on the way back in displaces somebody and owes them a notification, and both of those live in the board's own roster route. Gate: any authenticated user. Collections: `Db.operationAttendance`, `Db.orbatPositions`.

#### /api/operations/[id]/attendance/type
- **POST** — sets or clears a visual `attendanceType` flag on a member's record (`userId`, `attendanceType | null`); no `confirmationOpen` gate — can be set any time; creates a minimal record if none exists yet. Gate: section leader, `'HQ Staff'`, or `PERMISSIONS.attendance.confirm`. Collections: `Db.operationAttendance`, `Db.orbatPositions`.

#### /api/operations/[id]/attendance/platoons
- **POST** — HQ sets `assignedPlatoons[]`, `reservistAssignments[]`, and toggles `rsvpOpen`/`confirmationOpen`/`rsvpOpenOffsetMins`/`rsvpCloseOffsetMins`/`stage` on the attendance doc (upsert); **derives `rsvpOpenAt` from `rsvpOpenOffsetMins` and the op date** — the open end is authored as a lead time, never as an instant; auto-opens RSVP immediately if that derived instant is already in the past and the op isn't `In Development`; mirrors `assignedPlatoons` onto the operation doc; creates section-leader tasks when confirmation newly opens; **derives the operation's `status` from the `stage`** (`op_running` → Active, `confirmations_open` → Completed, via `statusForStage`), which the editor used to do client-side with its own `update?status=` calls; **cuts the attendance roster** via `ensureRosterSnapshot()` the first time the op reaches `rsvp_open` (idempotent — the cron may get there first). Gate: `attendance.manage` (dynamic grant OR its Discord roles OR the legacy `admin.manageOrbat`) — widened from `admin.manageOrbat`, which is J4-only and had been locking out the J2 staff who actually run operations. Collections: `Db.operationAttendance`, `Db.operations`, `Db.orbatPositions`. Side effects: `createAttendanceTasksForOperation()`, `ensureRosterSnapshot()`.

#### /api/operations/[id]/attendance/custom-units
- **GET** — returns `customUnits[]` for the op's attendance doc. Gate: any authenticated user. Collections: `Db.operationAttendance`.
- **POST** — appends a new custom unit (`name`, optional `color`) with a generated id. Gate: `PERMISSIONS.admin.manageOrbat`. Collections: `Db.operationAttendance`.
- **PATCH** — updates an existing custom unit's `name`/`color` by `unitId`. Gate: `PERMISSIONS.admin.manageOrbat`. Collections: `Db.operationAttendance`.
- **DELETE** — removes a custom unit (`?unitId=`). Gate: `PERMISSIONS.admin.manageOrbat`. Collections: `Db.operationAttendance`.

#### /api/operations/[id]/attendance/lead-zeus
- **PATCH** — CHQ nominates or clears the Lead Zeus (`userId`/`userName` in body; `userId: null` clears); resolves display name from `Db.users` if not supplied; sends a Discord DM to the nominee. Gate: `PERMISSIONS.admin.manageOrbat`. Collections: `Db.operationAttendance`, `Db.operations` (title lookup), `Db.users` (name resolution). Side effects: `sendLeadZeusDM()`.

---

## `app/api/j2/workspace/` (J2 member workspace — files, docs, activity)

#### /api/j2/workspace/activity
- **GET** — paginated action-log feed filtered to `department: 'j2'` + `action` matching `^workspace\.`; supports `?memberId`, `?actionType` (whitelist of workspace.* actions), `?from`/`?to` date range, `?limit` (max 200), `?page`. Gate: `PERMISSIONS.departments.j2` OR `await hasPermission(me, 'departmentLeads.j2')` OR `PERMISSIONS.pages.admin`. Collections: `Db.actionLogs`.

#### /api/j2/workspace/members
- **GET** — lists all active J2 members (from `Db.users.departments: 'j2'`) with aggregated workspace metadata: file count, doc count, linked-op count (`ownedBy`), last-activity timestamp, and position label (Department Leader / Team Leader / Creator Trainer derived from whether the member's `departmentRoleIds` includes J2's `linkedSlot: 'leader'`/`'2ic'`/`'3ic'` `DepartmentRole` id). Gate: `PERMISSIONS.departments.j2` OR `await hasPermission(me, 'departmentLeads.j2')` OR `PERMISSIONS.pages.admin`. Collections: `Db.users`, `Db.departmentRoles`, `Db.workspaceFiles` (aggregate), `Db.workspaceDocs` (aggregate), `Db.operations` (aggregate).

#### /api/j2/workspace/docs
- **GET** — lists workspace docs for `?memberId=`, excludes `deleted`/`yjsState` binary from projection. Gate: J2 member/lead/admin. Collections: `Db.workspaceDocs`.
- **POST** — creates a new workspace doc (`memberId`, `memberName`, `title`). Gate: J2 member/lead/admin. Collections: `Db.workspaceDocs`. Side effects: `logAction('workspace.doc.create')`.

#### /api/j2/workspace/docs/[id]
- **PATCH** — updates a doc's `title`. Gate: J2 member/lead/admin. Collections: `Db.workspaceDocs`. Side effects: `logAction('workspace.doc.edit')` (only if title changed).
- **DELETE** — soft-deletes a doc (`deleted: true`); only doc owner/creator or J2 lead/admin may delete. Gate: J2 member/lead/admin base + ownership/lead check. Collections: `Db.workspaceDocs`. Side effects: `logAction('workspace.doc.delete')`.

#### /api/j2/workspace/docs/[id]/versions
- **GET** — lists version-history snapshots for a doc (excludes `yjsDiff` field), newest first. Gate: J2 member/lead/admin. Collections: `Db.workspaceVersions`, `Db.workspaceDocs` (existence check).
- **POST** — saves a named version snapshot (`label?`); extracts plaintext server-side from the doc's live Yjs binary state (walks `pageOrder`/`sectionOrder` arrays and converts each section's Y.Doc content to ProseMirror JSON → plain text via `yDocToProsemirrorJSON`). Gate: J2 member/lead/admin. Collections: `Db.workspaceVersions`, `Db.workspaceDocs`. Side effects: `logAction('workspace.version.save')`.

#### /api/j2/workspace/docs/[id]/versions/[versionId]/restore
- **POST** — restores a version snapshot; `mode: 'overwrite'` clears the doc's `yjsState` (forces fresh collab init) and records a new "Restored from X" version; `mode: 'copy'` creates a brand-new doc seeded from the version's content snapshot. Gate: J2 member/lead/admin. Collections: `Db.workspaceDocs`, `Db.workspaceVersions`. Side effects: `logAction('workspace.version.restore')`.

#### /api/j2/workspace/files
- **GET** — lists workspace files for `?memberId=`. Gate: J2 member/lead/admin. Collections: `Db.workspaceFiles`.
- **POST** — uploads a file (multipart: `file`, `memberId`, `memberName`, `description?`); writes to `storage/j2/{uuid}{ext}` on disk. Gate: J2 member/lead/admin. Collections: `Db.workspaceFiles`. Side effects: `logAction('workspace.file.upload')`.
- **DELETE** — deletes a file (`?id=`) from disk + DB; only uploader/owner or J2 lead/admin may delete. Gate: J2 member/lead/admin base + ownership/lead check. Collections: `Db.workspaceFiles`. Side effects: `logAction('workspace.file.delete')`.

#### /api/j2/workspace/files/[id]/download
- **GET** — streams a workspace file's raw bytes from `storage/j2/{storedName}` as an attachment download. Gate: J2 member/lead/admin. Collections: `Db.workspaceFiles`.

---

## `app/api/j2/dev-checks/` (mission development check tracking)

#### /api/j2/dev-checks
- **GET** — lists all `In Development`/`Active` (or `+Upcoming` with `?filter=all`) ops with computed dev-check status rows: for campaign ops uses `CAMPAIGN_CHECK_WEEKS = [16,12,10,8,6,4]` relative to campaign `startDate`, for standalone ops uses `SINGLE_CHECK_WEEKS = [12,10,8,6,4]` relative to op `date`; each check reports due date, overdue flag, days-until, linked completion (from `missionDevelopment.completions`), and assigned task info. Supports `?filter=active|overdue|completed|all`. Gate: `await hasPermission(me, 'departmentLeads.j2')` or `PERMISSIONS.departments.j2`. Collections: `Db.operations`, `Db.operationCampaigns`, `Db.tasks`.

#### /api/j2/dev-checks/[opId]/[checkId]
- **POST** — assigns a reviewer to a specific dev check (`reviewerId`, `reviewerName`); computes `dueDate` as `referenceDate − weeksOut*7 days` (reference = campaign startDate if op is campaign-linked, else op date), reminder = dueDate + 7 days; deletes any existing task for this op+check and inserts a fresh `Task` (`type: 'dev_check'`). `CHECK_WEEKS` maps `w16|w12|w10|w8|w6|w4` → week counts. Gate: `await hasPermission(me, 'departmentLeads.j2')`. Collections: `Db.operations`, `Db.operationCampaigns` (reference date), `Db.tasks`. Side effects: `createNotification` (task_assigned) + `sendTaskAssignedDM` to reviewer.
- **DELETE** — removes the reviewer assignment (`deleteMany` on matching dev_check tasks for opId+checkId). Gate: `await hasPermission(me, 'departmentLeads.j2')`. Collections: `Db.tasks`.

---

## `app/api/j2/acronyms/` (J2 AI acronym dictionary)

#### /api/j2/acronyms
- **GET** — returns all acronym entries sorted `approved DESC, abbreviation ASC`. Gate: `PERMISSIONS.departments.j2` (J4 admin bypass). Collections: `Db.j2Acronyms`.
- **POST** — creates a new acronym (`abbreviation`, `expansion` required); sets `approved: true` and `createdAt`; J2 lead only. Gate: `PERMISSIONS.departments.j2` + `await hasPermission(me, 'departmentLeads.j2')` (J4 bypass). Collections: `Db.j2Acronyms`. Side effects: `logAction('j2.acronym.create', category: 'system')`.

#### /api/j2/acronyms/[id]
- **PATCH** — updates `abbreviation`, `expansion`, and/or `approved` fields; used to approve AI-suggested entries or correct existing ones. Gate: J2 lead only (same as POST). Collections: `Db.j2Acronyms`. Side effects: `logAction('j2.acronym.update', category: 'system')`.
- **DELETE** — deletes the acronym document. Gate: J2 lead only. Collections: `Db.j2Acronyms`. Side effects: `logAction('j2.acronym.delete', category: 'system')`.

AI-suggested acronyms (inserted automatically by `POST /api/ai/summarise` after each summary generation) arrive with `approved: false` and a `suggestedFrom` context string. They are reviewed and approved/rejected by J2 leads via the *AI Acronyms* tab in `J2Panel.tsx`. Approved entries feed back into the summarise route's system-prompt glossary on the next call.

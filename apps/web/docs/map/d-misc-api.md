# Part D — Misc API

Covers `app/api/{teamspeak,cron,applications,me,gallery,community,uploads,minigame,members,notifications,upload,services-asot,recruit-session,maps,map-presets,loadouts,dev,tfar,shoot,preferences,ping,orbat,milpacs,membercount,logout,generate,credits,award-request,auth,dashboard,ai,forms}/**/route.ts` (excludes `gallery/admin/**`, which belongs to the admin catalog). 90+ route files.

### dashboard (1 file)

#### /api/dashboard/status
- **GET** — connectivity + dev-mode state for the `/dashboard` header's `ServiceStatusIcons`. Runs 5 checks in parallel, each racing a 5s timeout: Website (always reports online — reaching this route at all is the check), Database (`Db.users.findOne` with a `_id`-only projection), Backups (`checkResticHealth()` from `lib/backups.ts` — is the restic binary present and runnable), Discord (`GET https://discord.com/api/users/@me` with the bot token, same check `/api/admin/discord-bot-test` uses), TeamSpeak (`getConnection()` from `lib/teamspeak/cache.ts`, reusing the persistent connection). Also reads `Db.siteSettings` for `discordDevMode`/`teamspeakDevMode` (no caching — this route's own 30s client poll interval is cache enough). Auth: any authenticated user (`client.fetchMe()`), no admin gate — matches `/dashboard`'s own visibility. Collections: `Db.users`, `Db.siteSettings`.

---

### help (6 files) — the site-wide help wiki

All gates come from `resolveHelpViewer()` (`lib/help/viewer.ts`): signed-out readers are `level: 'public'`, members (`ai.use` role or dashboard access) `'member'`, staff and reviewers `'staff'`; `canAsk` is `PERMISSIONS.ai.use`; `canReview` is `PERMISSIONS.help.review` (J7) **or** the granted `help.review` key. Readers also have `departments` (their own plus the department roles they hold) and `allDepartments` (reviewers): a guide with `departments` set shows only to those departments' members. Collections: `helpArticles`, `helpSuggestions`, `helpRevisions`, `helpQuestions`, plus the built-in articles in `lib/help/articles.ts`.

#### /api/help
- **GET** — public. The whole wiki the reader may see (built-in articles overlaid by `help_articles`, filtered by audience; reviewers also get hidden ones) plus `viewer` flags and `faq` (the living FAQ from `loadFaq`: asked questions answered for 2+ people or pinned, scoped to what this reader may see), in one `no-store` response. The client searches it locally.

#### /api/help/ask
- **POST** `{question, pathname?, pageTitle?, history?}` — signed in + `ai.use`. Picks the relevant articles the asker may read (`pickArticles`), calls `callText` with feature `help.ask` (budgets, the J4 master switch and usage logging apply). The model ends with a `STATUS:` line (`answered` / `unanswered` / `site-issue: …`) that `parseAskReply` strips. A first question (no `history`) is folded into `help_questions` by `recordQuestion` (`lib/help/questions-db.ts`), which may raise an assistant-authored suggestion with J7 (unanswered → `question`, site issue → `bug`, answered for 3+ people → `new` FAQ draft) and notify `help.review` roles. Returns `{answer, sources, outcome, raised}`. 503 `{unavailable: true}` when AI is off or over budget.

#### /api/help/suggestions
- **GET** `?status=pending|approved|rejected|all&mine=1` — reviewers get every author's (plus pending `counts` by kind); anyone else only their own.
- **POST** — any signed-in reader: `kind` `edit` (needs `articleSlug`, carries `baseVersion`) | `new` | `bug` | `question`, with `pagePath`. Max 15 pending per author. Notifies `PERMISSIONS.help.review` roles (`help_suggestion_submitted`).

#### /api/help/suggestions/[id]
- **PATCH** `{action: 'approve'|'reject', note?, fields?, slug?, force?}` — reviewer. Approving `edit` publishes the proposal (409 `stale` if the article moved on, unless `force`); approving `new` creates the article under `slug`; `bug`/`question` are marked handled (`articleSlug` links the guide that answers one). For an assistant-raised suggestion (`questionId`) no author is notified; on approval the question's `articleSlug` is set and up to 50 askers are notified. `fields` lets the reviewer tidy before publishing. Notifies the author (`help_suggestion_reviewed`), logs `help.suggestion.approved|rejected` (category `system`, department `j7`).

#### /api/help/questions
- **GET** `?filter=all|faq|unanswered|issues|hidden` — reviewer. Every asked question (`HelpQuestionView`, no asker ids), pinned then most-asked first, plus counts.

#### /api/help/questions/[id]
- **PATCH** `{pinned?, hidden?, question?, answer?, articleSlug?, outcome?}` — reviewer. Pin, hide, reword (new words are added to the match tokens), own answer (`editedAnswer`, empty clears; settles `outcome` to answered), link a guide. **DELETE** removes the entry. Logs `help.question.update|delete`.

#### /api/help/articles/[slug]
- **PUT** `{...fields, baseVersion?, create?}` — reviewer. Edits (409 on a stale `baseVersion`) or creates (`create: true`) an article; hiding is the `hidden` field. Logs `help.article.edit|create`.

#### /api/help/articles/[slug]/revisions
- **GET** — reviewer; earlier copies, newest first. **POST** `{revisionId}` — restore one (itself a new version). Logs `help.article.restore`.

---

### mod-wiki (5 files) — ASOT Mod and Features wiki (unit/mod-features)

All gates come from `resolveModWikiViewer()` (`lib/mod-wiki/viewer.ts`): `canSuggest` is any signed-in dashboard user; `canReview` is J7 department **or** J4 department **or** the granted `mod-wiki.review` key. Articles overlaid on built-in seeds in `lib/mod-wiki/articles.ts` by `mod_wiki_articles` (same slug overrides, new slug adds). Collections: `modWikiArticles`, `modWikiSuggestions`, `modWikiRevisions`.

#### /api/mod-wiki
- **GET** — any authenticated user. Returns `{ viewer, articles }` — all visible articles (hidden ones only for reviewers) plus `ModWikiViewer` flags. `force-dynamic`, no-store.

#### /api/mod-wiki/articles/[slug]
- **PUT** `{...fields, baseVersion?, create?}` — reviewers only. Creates (`create:true`) or edits (409 on stale `baseVersion`). Copies to revisions before writing. Logs `mod-wiki.article.create|edit`.

#### /api/mod-wiki/articles/[slug]/revisions
- **GET** — reviewers; up to 50 revisions newest-first. **POST** `{revisionId}` — restore a revision. Logs `mod-wiki.article.restore`.

#### /api/mod-wiki/suggestions
- **GET** `?status=pending|approved|rejected&mine=1` — reviewers get all; others get their own. Returns `{ suggestions, counts }`. **POST** `{kind, articleSlug?, baseVersion?, title, body, summary?, category?, note?}` — any signed-in user. Max 15 pending per author.

#### /api/mod-wiki/suggestions/[id]
- **PATCH** `{action:'approve'|'reject', note?, force?, slug?}` — reviewers only. Reject marks status. Approve for `edit`/`new` calls `saveModWikiArticle` with reason `'suggestion'`; for `bug` just marks approved. Logs `mod-wiki.suggestion.approved|rejected`.

---

### aar-reports (2 files)

#### /api/aar-reports
- **GET** `?scope=mission|campaign|6m|1y&ref=&level=section|platoon|company` — rows 329 and 330. Gate: `PERMISSIONS.pages.admin`, then `reportViewer` from the caller's current `Db.orbatPositions` plus `departments.j4` decides what they may read (a viewer with none gets `level: null`). Returns `levels`, `options` (recent operations, campaigns), `groups[{unit, entries, summary}]` (summary from `Db.aarSummaries`, `stale` when the entries changed), `commendations`, `commendationsPost`, `aiEnabled`. Collections: `operations`, `operationCampaigns`, `operationAttendance` (roster → platoon), `operationAars`, `operationCommendations`, `users`, `aiConfig`.

#### /api/aar-reports/summary
- **POST** `{scope, ref, level, unit, force?}` — AI summary of one unit via `callText` feature `aar.summary`, cached in `Db.aarSummaries` by `summaryKey` and reused while `sourceSignature` matches. Commendations and member names are never sent. 503 with the reason when AI is off or over budget. Logs `aar.summary.generate`.

### doctrines (5 files)

#### /api/doctrines
- Rows 334, 335. **GET** the faction library (`?pending=1` adds everything waiting on the J2 Lead: significant changes and custom options). **POST** `{name}` creates a faction doctrine (`doctrine.edit`).

#### /api/doctrines/[id]
- **GET** one level: published (resolved through its parents, with provenance), draft (for editors), versions, pending change, options (approved globals from `doctrine_options` plus the chain's custom ones). **PUT** `{values}` saves the builder's values as this level's draft; only what differs from the parent is stored (`diffOverrides`).

#### /api/doctrines/[id]/publish
- **POST** `{reason?}`. First publish, minor changes and J2 Lead publishes go live. A significant change measured against the last **approved** version (`baselineVersion`, so splitting a change does not get round it) returns `needs-reason`, then with a reason becomes `pending` plus a `doctrine_review` task to the `J2 - Department Leader` role; the live version is unchanged until approved. Pending custom options raise their own review task here.

#### /api/doctrines/[id]/review
- **POST** `{decision: approve|reject|revise, note}` (`doctrine.approve`). Approve writes the pending change as a new approved version; the task closes with the note.

#### /api/doctrines/[id]/options
- **POST** `{fieldKey, label, description}` adds a custom option to this doctrine, usable at once and pending global review. **PATCH** `{optionId, action: approve|edit|merge|reject, label?, mergeInto?, note?}` (`doctrine.approve`): approve adds it to `doctrine_options` (no duplicates); reject keeps it valid where used. All logged as `doctrine.*`.

### teamspeak (11 files)

#### /api/teamspeak/clients
- **GET** — `?type=online|offline|all`. online/offline served from in-memory cache (`lib/teamspeak/cache.ts`) with background refresh; `all` does a full live TS query (server groups + paginated clientDbList + group memberships), ~60s. Auth: `PERMISSIONS.departments.j4`. Collections: none directly (uses TS3 query API + in-memory cache). Side effects: TeamSpeak ServerQuery calls.
- **POST** — triggers a background refresh of the offline client cache (no-op if already refreshing). Auth: `PERMISSIONS.departments.j4`.

#### /api/teamspeak/clients/[cldbid]/ban
- **POST** — bans a TS client by UID via `banadd` (body: `uid`, `duration`, `reason`; duration 0 = permanent). Auth: `PERMISSIONS.departments.j4`. Side effects: TeamSpeak ban.

#### /api/teamspeak/clients/[cldbid]/groups
- **POST** — adds a TS server group to a client; auto-applies any required "spacer" groups (`lib/teamspeak/tags.ts`); blocked if `checkTsGate()` denies (TS dev mode). Auth: `PERMISSIONS.departments.j4`.
- **DELETE** — removes a TS server group (`?sgid=`); auto-removes orphaned spacer groups if no longer needed; same dev-mode gate. Auth: `PERMISSIONS.departments.j4`.

#### /api/teamspeak/clients/[cldbid]/kick
- **POST** — kicks a client from the TS server (`clientkick`, reasonid 5). Auth: `PERMISSIONS.departments.j4`.

#### /api/teamspeak/clients/[cldbid]/poke
- **POST** — sends a TS poke message to a client (body: `clid`, `message`). Auth: `PERMISSIONS.departments.j4`.

#### /api/teamspeak/groups
- **GET** — returns cached TS server group list (`lib/teamspeak/cache.ts` `getGroupCache`), live-fetches if cache empty. Auth: `PERMISSIONS.admin.manageOrbatStructure`.

#### /api/teamspeak/roles-ordered
- **GET** — returns regular TS server groups sorted by TS's native `sortid` display order. Auth: `PERMISSIONS.departments.j4`.

#### /api/teamspeak/servergroups
- **GET** — returns regular TS server groups (id, name, iconId) alphabetically. Auth: `PERMISSIONS.departments.j4`.

#### /api/teamspeak/snapshots
- **GET** — lists all TS snapshot metadata (no `data` field), newest first. Auth: `PERMISSIONS.departments.j4`. Collections: `Db.teamspeakSnapshots`.
- **POST** — creates a manual TS snapshot (`ts.createSnapshot()`), stores blob in Mongo, enforces `MAX_SNAPSHOTS = 14` retention (deletes oldest). Auth: `PERMISSIONS.departments.j4`. Collections: `Db.teamspeakSnapshots`. Side effects: TeamSpeak snapshot creation.

#### /api/teamspeak/snapshots/[id]/restore
- **POST** — deploys a stored TS snapshot back onto the live server (`ts.deploySnapshot`). Auth: `PERMISSIONS.departments.j4`. Collections: `Db.teamspeakSnapshots`. Side effects: destructive TeamSpeak deploy.

#### /api/teamspeak/snapshots/[id]
- **DELETE** — deletes a stored snapshot document by id. Auth: `PERMISSIONS.departments.j4`. Collections: `Db.teamspeakSnapshots`.

---

### cron (11 files)

All routes gated by `verifyCronSecret(request)` from `lib/cron-auth.ts` (Bearer `CRON_SECRET`), called on a schedule by `server.mjs`.

#### /api/cron/application-reminders
- **GET** — finds J1 applications `status: 'reviewing'` past `reviewDueAt` and not yet reminded; marks linked `application_review` task overdue, notifies assigned reviewer + assigning J1 Lead, sets `overdueReminderSentAt`. Collections: `Db.j1Applications`, `Db.tasks`. Side effects: `createNotification`, `sendDM` (Discord).

#### /api/cron/award-postage
- **GET** — every 5 min; row 384. `rollOver()` moves Ready and Awaiting items from past months into the current one (keeping `carriedFrom`), then `sendDuePreferenceDMs()` sends the preference DMs that are due: the first one a couple of minutes after an award (so awards given together share one DM), then every two weeks while the member is Unassigned with awards waiting. A failed DM waits for the next two-weekly mark. Collections: `Db.awardPostageItems`, `Db.awardPostagePrefs`, `Db.users`, `Db.siteSettings`. Side effects: `sendDM()` with Yes / No buttons.

#### /api/cron/backups
- **GET** — runs both restic-backed backup repos (`runAllBackups()` — DB dump + media, sequentially) if `autoEnabled` config and no operation already in progress; each side's failure is caught independently. No DB collections directly (uses restic repos + file-based status/config via `lib/backups.ts`).

#### /api/cron/calendar-reminders
- **GET** — three-part pass: (1) fires due `Db.calendarReminders` → notification + `sendCalendarReminderDM`; (2) drains `Db.meetingNotifQueue` (meeting_started/reminder/task_chaseup/attendance_overdue), resolves per-user or per-role recipients, skips LOA members, personalises reminder body by RSVP status, sends notification + `sendMeetingDM`; (3) fires due `Db.trainingReminders` for attending members → notification + `sendTrainingReminderDM`. Collections: `Db.calendarReminders`, `Db.meetingNotifQueue`, `Db.meetings`, `Db.trainingReminders`, `Db.trainingAttendance`, `Db.users`.

#### /api/cron/dev-check-escalation
- **GET** — runs hourly; for overdue `dev_check` tasks, checks whether the *next* check stage's due date (computed from op/campaign date minus weeks-out) has arrived; if so marks task `escalatedAt`/`overdue`, notifies J2 Department Leader + HQ Staff role, and creates an HQ escalation task. Collections: `Db.tasks`, `Db.operations`, `Db.operationCampaigns`. Side effects: `createNotificationForRole` x2, `Db.tasks.insertOne` (escalation task).

#### /api/cron/meeting-reminders
- **GET** — processes `Db.meetingNotifQueue` (fireAt <= now, not fired): resolves recipients by user/role, skips LOA for `meeting_reminder`, skips `meeting_attendance_overdue` if all confirmed, personalises body, sends notification + `sendMeetingDM`, marks fired. Collections: `Db.meetingNotifQueue`, `Db.meetings`, `Db.users`.

#### /api/cron/operations
- **GET** — runs every 5 min; multi-stage operations lifecycle driver: (0) RSVP auto-open at `rsvpOpenAt`; (1) RSVP auto-close (configurable offset before op date) + notifies section leaders via `getSectionLeaders`; (1b) CHQ allocation reminder 1hr before op start if unassigned reservists exist; (2) auto-activate Upcoming→Active at op start, mirrors attendance `stage` to `op_running`; (3) confirmation auto-open when op Completed, calls `createAttendanceTasksForOperation`; (4) confirmation auto-close 24h after opened. Collections: `Db.operationAttendance`, `Db.operations`, `Db.orbatPositions`. Side effects: `createNotification`, `lib/attendance/tasks.ts` task creation.

#### /api/cron/selection-countdown
- **GET** — every 5 min; `syncSelectionCountdown()` (`lib/recruitment/selection-countdown-sync.ts`): when enabled, posts the Want to Join "next Selection" embed once and then edits that same message whenever the date, override, text or image changes (fingerprinted, so an unchanged post is not touched); a deleted message is reposted, a new channel gets a new post, and a Discord failure is stored as `lastError`. Collections: `Db.siteSettings` (`selectionCountdown`), `Db.courseInstances`. Side effects: `upsertChannelPost()`.

#### /api/cron/task-reminders
- **GET** — runs every minute; (1) chase-up reminders for tasks past `reminderDateTime` not yet notified → notification + `sendTaskReminderDM`; (1b) one-shot "orders check maker" reminders for `orders_check` tasks; (2) due/overdue notifications for tasks past `dueDate` → sets status `overdue`, notification + `sendTaskOverdueDM`; (3) task-limit escalation — counts incomplete tasks per member against `Db.notifPolicyConfig` policy thresholds, escalates via `createNotification` + `sendTaskEscalationDM` to configured recipient roles, sets `escalationLevel`. Collections: `Db.tasks`, `Db.notifPolicyConfig`, `Db.users`.

#### /api/cron/teamspeak-cache
- **GET** — triggers background refresh of the TeamSpeak offline client cache (`lib/teamspeak/cache.ts`), no-op if already refreshing. Called every 15 min.

#### /api/cron/teamspeak-snapshots
- **GET** — creates a daily auto TS snapshot (direct `ts3-nodejs-library` connection, not via cache module) and enforces 14-snapshot retention. Collections: `Db.teamspeakSnapshots`. Side effects: TeamSpeak snapshot creation.

---

### applications (8 files)

Public J1 recruitment/application flow (unauthenticated except `dev-login`).

#### /api/applications/check-name
- **GET** — `?name=` public in-game-name availability check; Levenshtein-distance ≤2 similarity warning. Auth: public/no auth. Collections: `Db.users`.

#### /api/applications/dev-login
- **GET** — dev-only (blocked outside `NODE_ENV=development`); returns current admin session info and sets `discord_join_session` cookie for local testing of the join flow. Auth: existing admin `token` cookie via `client.fetchMe()`.

#### /api/applications/discord-callback
- **GET** — Discord OAuth2 callback for the public "join" flow: exchanges code for token, fetches user + guilds, verifies guild membership, blocks users who already have the "ASOT Member" role, sets `discord_join_session` httpOnly cookie (30 min), redirects to `/join`. Auth: public/no auth. Collections: `Db.roles`. Side effects: Discord OAuth token exchange, `botRequest` guild member lookup.

#### /api/applications/discord-login
- **GET** — redirects to Discord OAuth2 authorize URL for the join flow. Auth: public/no auth.

#### /api/applications/discord-session
- **GET** — reads `discord_join_session` cookie, returns verified Discord identity or `{verified:false}`. Auth: public/no auth (cookie-based).
- **DELETE** — clears the `discord_join_session` cookie. Auth: public/no auth.

#### /api/applications/resolve-steam
- **GET** — `?url=` resolves a Steam profile URL/vanity name/raw SteamID64 to a SteamID64 (uses Steam community XML endpoint for vanity names, no API key). Auth: public/no auth.

#### /api/applications
- **POST** — public unauthenticated J1 application form submission; validates Discord session cookie, required fields, length limits, IP rate limit (max 2/24h via `x-real-ip`/`x-forwarded-for`), inserts into `Db.j1Applications`, notifies `J1-Recruiting`/`J1-Staff` roles, assigns Discord "Applicant" role, sets Discord nickname, clears session cookie. Collections: `Db.j1Applications`, `Db.roles`. Side effects: `createNotificationForRole` x2, `addGuildRole`, `setGuildNickname`.

#### /api/applications/steam-callback
- **GET** — Steam OpenID callback; verifies assertion with Steam, extracts SteamID64, redirects to `/join?steamId64=...`. Auth: public/no auth.

---

### me (7 files)

#### /api/me/orbat
- **GET** — returns the current user's ORBAT position entry (`getOrbatEntryByUserId`). Auth: any authenticated user (`client.fetchMe()`).

#### /api/me/promotion-progress
- **GET** — the caller's progress toward their next rank, for the navbar account menu: `{ currentRank, progress }`. Runs the same `loadConfirmedOps` → `resolvePromotionPoints` → `getPromotionProgress` chain (`lib/military/milpac-stats.ts`) the milpac file renders its bar from, so the two can never disagree. `progress` is `null` (no rank / rank on no known track), `{ atMax }`, `{ billetOnly }`, or the full `{ nextRank, required, current, pct }`. Auth: any authenticated user (`client.fetchMe()`). Collections: `Db.operationAttendance`, `Db.operations` (via `loadConfirmedOps`).

#### /api/me/induction
- **GET** — the signed-in member's induction (row 213): welcome, links, steps from `Db.siteSettings` `inductionPack`, steps done, completion, Selection interest, next Selection. Marks `openedAt` the first time for a member who was sent the pack. **POST** — `{ action: 'step', stepId, done }` ticks or unticks a step (completion is recorded once, when every current step is done); `{ action: 'selection-interest' }` registers interest in the next Selection (Q4: interest only, J3 adds the candidate), notifies the J3 leads (`selection_interest`) and logs `j3.selection.interest`. Auth: any authenticated user. Collections: `Db.inductionProgress`.

#### /api/tutorials/progress
- **GET** — the caller's user id and `completed` (tutorial id -> ISO time last finished), for the Tutorial button's ticks and the tutorial's practice data. **POST** — `{ tutorialId }` (must be in `lib/tutorial/registry.ts`): records that the caller finished it (upsert; `runs` counts replays). The only write a guided tutorial makes; sent through the sandbox's `realFetch`. Auth: any authenticated user. Collections: `Db.tutorialProgress`.

#### /api/me/roles
- **GET** — `?has=role1,role2` checks whether current user holds any of the given Discord roles. Auth: any authenticated user.

#### /api/me/permission
- **GET** — `?key=<permissionKey>` checks whether the current user holds a single migrated permission key via `hasPermission()` (`@/lib/orbat/hasPermission`), returning `{ access: boolean }`. Mirrors `/api/me/roles`'s shape but for the new DB-backed permission system — the client-side counterpart to `hasPermission()` for client components that can't call the server-only function directly. Auth: any authenticated user.

#### /api/me
- **GET** — returns current user document plus computed `isStaff`/`isMember` flags. Auth: any authenticated user.
- **POST** — `{ timezone }` sets the member's timezone; `{ content }` submits a biography edit, which is NOT published: it is stored as `bioPending` with approvers resolved from the ORBAT (`lib/military/bio-approval.ts`) and they are notified once per request. Submitting the live text withdraws a pending edit. Collections: `Db.users`, `Db.orbatPositions`.

#### /api/milpac/bio-approvals
- **GET** `?member=<discordId>` — that member's pending biography edit for a viewer who may decide it (one of `bioPending.approverIds`, or J4; never the member); `{ pending: null }` otherwise. Collections: `Db.users`.
- **POST** `{ memberId, action: 'approve'|'reject', reason? }` — publishes the pending text to `bio.content`, or sends it back with a reason (`bioRejected`). Same gate. Notifies the member; `logAction('milpac.bio.approve'|'milpac.bio.reject')`.

#### /api/me/teamspeak
- **POST** — multi-action TS account linking flow via body `action`: `init` (auto-match online TS client by expected nickname, stores verify code), `poke` (poke a manually chosen client with the code), `verify` (confirm code, saves `teamspeak` field on user), `notify` (poke linked account with expected nickname), `list` (list online clients for manual pick). Auth: any authenticated user. Collections: `Db.users`. Side effects: TeamSpeak `clientPoke`/`clientList` calls.
- **DELETE** — unlinks the current user's TeamSpeak account (`$unset teamspeak/tsVerifyCode/tsPending`). Collections: `Db.users`.

#### /api/me/accent
- **PUT** — sets the caller's own `profileAccent` (body `{accent: '#rrggbb'}`, validated by
  `normaliseHex`). **DELETE** — clears it and returns what they will now resolve to. Own-record only
  by construction: no id parameter, no staff override, so it cannot recolour anyone else. Gate:
  `client.fetchMe()`. Collections: `Db.users`. Side effects: `logAction('milpac.accent_set'|
  'milpac.accent_clear')`.

#### /api/me/token
- **GET** — reads `token` cookie directly (no client.fetchMe() gate beyond cookie presence), resolves display name/color/avatar via `client.fetchMe(token)`; returns raw token to caller (used by TipTap collab client-side for `x-collab-token` header). Auth: `token` cookie presence only.

#### /api/me/reset-token
- **POST** — "log out of all devices": regenerates the caller's `token` field (`GenerateToken()` from `lib/encryption.ts`), invalidating every other browser/device's cookie in one shot (single-token-per-user auth, see CLAUDE.md). Sets the new token as this request's own `token` cookie so the current session isn't logged out. Auth: any authenticated user. Collections: `Db.users`. Logs `member.reset-login-token` via `logAction()`. Used by `app/me/ResetTokenButton.tsx`.

---

### nav (1 file)

#### /api/nav/status
- **GET** — the numbers behind the navbar's status rail: `{ nextOp, teamspeakOnline, roster }`. `nextOp` is the soonest `Upcoming`/`Active` operation starting less than six hours ago or later (an op runs for hours, so "next" is not simply `date >= now`); `In Development` is excluded because this route is **public and unauthenticated** — the rail renders on every page including signed-out landing. It carries `{ id, title, date, status, stage, rsvpOpen, attending, confirmed }`, the last four read off the op's `Db.operationAttendance` doc (only `records.rsvp`/`records.confirmed` are projected — `records` snapshots every member's unit/section/role and the rail needs two counts off it). `stage`/`rsvpOpen` are what let the rail tell "nobody has signed on yet" apart from "nobody can sign on yet". `teamspeakOnline` reads `getOnlineCache()` without refreshing it (cold cache → `null`); `roster` is a **distinct** count of `userId`s holding a filled `Db.orbatPositions` slot, excluding `category: 'inactiveReservist'` — reservists share that collection with platoon/HQ/gamemaster slots and are told apart only by `category`, so a plain filled-slot count both includes members flagged inactive and double-counts anyone holding two slots. Every field is independently nullable and each source is caught separately, so one failure drops a segment rather than the rail. `Cache-Control: no-store`. Collections: `Db.operations`, `Db.orbatPositions`. Consumed by `components/nav/useNavStatus.ts`.

---

### gallery (6 files, excludes admin/*)

#### /api/gallery/media/[id]/thumb
- **GET** — a downscaled WebP resized once from the original (or, for a video/embed, from its existing `posterKey` still — no ffmpeg on this path) and cached on disk under `storage/gallery/thumbs/{id}-{width}.webp`. Exists because the J5 Media tab was rendering full-size originals in 178px tiles: 4,781 archive files averaging 3.8MB, sixty a page, ~200MB per page view. **`?w=` picks one of three widths and is an allow-list, never a free integer** — 400 (default, J5 grid tile), 800 (public featured rail, home-page mosaic single-column tiles), 1600 (home-page mosaic double-width tiles). Every distinct width is a file written into the bind-mounted thumb cache and never evicted, so a free `?w=` would be a resize-on-demand endpoint an anonymous visitor could loop over to fill the volume; `parseThumbWidth` folds anything unrecognised back to 400 rather than erroring, because there is no caller to correct and a broken image would be the only effect. Size/format/path logic is in `lib/gallery/thumbs.ts` (`ThumbWidth`, `THUMB_WIDTHS`, `THUMB_WIDTH`, `FEATURED_THUMB_WIDTH`, `FEATURED_WIDE_THUMB_WIDTH`, `THUMB_QUALITY`, `parseThumbWidth`, `thumbPath`, `thumbUrl` — the id is re-validated against `/^[0-9a-f]{24}$/` and the resolved path asserted inside `THUMB_DIR`). Cache entries are invalidated against the **source's** mtime, and the weak ETag is over the source's size+mtime plus the RESOLVED width (which is what stops a client holding a 400px thumbnail being told its 800px request is unchanged — with three live widths on one URL, nothing else in the tag differs) — no `immutable`, for the reason `/api/gallery/media/[id]` documents. Generation writes to a temp name and `rename()`s into place so concurrent requests never read a half-written file; any resize failure logs and 307-redirects to the full-size media/poster route, so a broken pipeline degrades to slow rather than to blank tiles. Auth: same gate as `/api/gallery/media/[id]` — public for `live`, author or `gallery.review` for `pending`/`processing`, 404 (never 403) otherwise. Collections: `Db.galleryMedia`. Consumed by `MediaGrid.tsx` and `MediaTable.tsx` via `AdminMediaAPI.thumb` from `/api/gallery/admin/library` (400); by `FeaturedRail.tsx` and the J5 Featured tab's rotation tiles via `FeaturedItemAPI.thumb` from `/api/gallery` (800); and by `GalleryStrip.tsx` via `GalleryTile.thumb`/`thumbWide` from `lib/landing.ts` (800/1600). The gallery **lightbox** deliberately keeps `src`, the full original — someone who opens a photograph is asking to look at it.

#### /api/gallery/submissions/scope
- **GET** — `{ all, callsigns }`: what the viewer may review. `all` for `gallery.review`; otherwise the callsigns they staff (`isSenior` in that section). Grants nothing — `submissions/pending`, `submissions/[id]` (PATCH/POST/DELETE) and the three `media/[id]` preview routes each resolve `reviewScope()` again and filter or 404 by `GalleryMedia.callsign`. `POST /api/gallery/submissions` accepts `callsign` (`'1'` / `true`) and resolves the member's own section itself.

#### /api/gallery/featured
- **GET** — `?img=` serves a static file from `./gallery/featured/<img>` (no path-traversal guard beyond existence check). Auth: public/no auth.

#### /api/gallery/fetch
- **GET** — `?year&operation&stage&img` serves a gallery content image from `./gallery/content/...`; validates each path segment against `SAFE_SEGMENT` regex and resolves within `CONTENT_BASE` to block traversal. Auth: public/no auth.

#### /api/gallery
- **GET** — the public gallery as one flat list of `GalleryItemAPI`, plus the curated `featured` rail and the tag vocabulary. Reads `Db.galleryMedia` (`ARCHIVE_FILTER`: `status: 'live'`, excluding `featured:`/`sotm:` fixtures), `Db.galleryTags` and the `featuredOrder` rail — **not** a directory walk, despite what this entry said before the Mongo migration. `opOrder` is the operation's date as epoch milliseconds (`takenAt`), `MAX_SAFE_INTEGER` when undated so it sorts last: it is **not** read from a `{n}. ` folder prefix any more, because new folders carry none and the number was insertion order rather than date order even when they did. `sortPhotos`/`FacetRail` both sort on it. The **featured rail sorts `{ featuredOrder: 1, _id: 1 }`** — the `_id` tie-break is not decoration: the per-item toggle on `/api/gallery/admin/media/[id]` appends at "current highest + 1", so two concurrent featurings can write the same number, and on `featuredOrder` alone the rail's order then flips between requests. Same fix, same reason, as the `{ order: 1, _id: 1 }` on the tag query beside it. Auth: public/no auth. Collections: `Db.galleryMedia`, `Db.galleryTags`.

#### /api/gallery/sotm/image
- **GET** — serves the current "Screenshot of the Month" image file from `./gallery/sotm/<filename>` per `Db.siteSettings` doc `_id: 'screenshotOfMonth'`. Auth: public/no auth. Collections: `Db.siteSettings`.

#### /api/gallery/sotm
- **GET** — returns SOTM metadata (filename, dateTaken, credit, operation link) sans `_id`. Auth: public/no auth. Collections: `Db.siteSettings`.
- **PUT** — points SOTM at a live library still (`{ mediaId, credit }`); writes the flat siteSettings record plus `sotmAt`/`sotmCredit` on the media doc. **POST** — uploads a new still instead (multipart: `file`, `credit`, optional `caption`/`operationId`): staged through `lib/gallery/direct-upload.ts`, processed in-request via `processNow`, published into the content tree, then pointed at through the same code as PUT, so an uploaded winner is an ordinary archive item. Images only. Logs `gallery.media.upload`. Auth: `departmentLeads.j5` or `gallery.manage` (every write here). Collections: `Db.siteSettings`, `Db.galleryMedia`.
- **PATCH** — sets (`{ focalX, focalY }`, percentages) or clears (`{ focalX: null }`) the current pick's focal point; cleared automatically when a new image is picked. Auth: `departmentLeads.j5`. Collections: `Db.siteSettings`.
- **DELETE** — clears current SOTM (deletes file + doc). Auth: `await hasPermission(me, 'departmentLeads.j5')`.

---

### gallery/admin (4 files catalogued here)

The rest of `app/api/gallery/admin/**` — the J5 media console's facets/tree/bulk/health endpoints — is not yet catalogued in any part file; this section holds the ones that are.

#### /api/gallery/admin/upload
- **POST** — J5 direct upload from the Media tab, one file per request (multipart: `file`, optional `operationId`, `caption`, `tags` JSON, `batchId`). Same limits/staging/facets as a member submission (`lib/gallery/direct-upload.ts`) but sets `publishOnProcess`, so the queue publishes it as soon as it is processed instead of parking it for review; a failed transcode still lands in the review queue. Progress is polled through `/api/gallery/submissions/status?batch=`. Logs `gallery.media.upload`. Auth: `gallery.manage`. Collections: `Db.galleryMedia`, `Db.galleryTags`, `Db.actionLogs`.

#### /api/gallery/admin/media/[id]
- **PATCH** — edits one archive item: `caption`, `tags`, the author PAIR (`authorId` + `authorName`, resolved through `lib/gallery/author.ts` so the two can never name different people), `mission`, `operationId`, and `featured`. **Reassigning the operation moves the file on disk** via `relocateMedia`, and whether that happens is derived from the REQUEST, never from the document: an unlinked archive item (folder-derived `operation`/`opLabel`/`year`/`mission`, no `operationId`) relocates only when the payload actually asks to change its operation, because relocateMedia would otherwise resolve `Unknown/` and erase all four. **`featured` is deliberately outside that condition** — it is rail membership, not filing. Featuring appends (`featuredOrder` = current highest + 1, re-stating the existing slot rather than re-appending when the item is already in the rail, so a curated position survives a double click); unfeaturing `$unset`s the field, because the rail's query is `featuredOrder: { $exists: true }` and any sentinel number would still be in it. Refuses at `MAX_FEATURED` (`lib/gallery/featured.ts`), the same cap the order route enforces. Auth: `hasPermission(me, 'gallery.manage')`. Collections: `Db.galleryMedia`, `Db.galleryTags`, `Db.users`, `Db.operations`.
- **DELETE** — the only removal path for a media record: deletes the document first, then its bytes and poster, then its votes. Record-then-bytes on purpose — a failed unlink leaves an orphan the Health view reports, while the reverse would leave a permanently broken tile. Auth: same. Collections: `Db.galleryMedia`, `Db.galleryVotes`.
- Tests: `route.test.ts` beside it (operation reassignment on bytes-less/bytes-missing items, the author pair, the featured rail).

#### /api/gallery/admin/library
- **GET** — the Media tab's centre pane: one page of `AdminMediaAPI` rows plus `total`, filtered/sorted/paged by `lib/gallery/library-query.ts`. Separate from the facets route because this refetches on every keystroke while the facets aggregate the whole collection. Carries what the public route deliberately does not — `storageKey`, `authorId` — plus `thumb` (the ~400px cached WebP, not the original) and `featured` (whether `featuredOrder` is set; the number itself is not sent, because arrangement belongs to the Featured tab). Auth: `hasPermission(me, 'gallery.manage')`. Collections: `Db.galleryMedia`.

#### /api/gallery/admin/featured/order
- **PUT** — sets the public featured rail's ORDER from a complete, front-to-back `ids` array; anything live and currently ordered but absent from it drops out. De-duplicates before applying the `MAX_FEATURED` cap (`lib/gallery/featured.ts`) and silently ignores ids that are no longer live. Writes the new `featuredOrder`s **first** and unsets the departed **second**, deliberately: a crash between the two shows a visitor a duplicated tile rather than an empty strip. It owns arrangement; `PATCH /api/gallery/admin/media/[id]` owns membership, and both refuse at the same cap. Auth: `hasPermission(me, 'gallery.manage')`. Collections: `Db.galleryMedia`.

#### /api/gallery/admin/members
- **GET** — `{ members: [{ id, displayName, skeleton }] }`, the J5 author picker's roster. Deliberately **not** `/api/members` (gated on `PERMISSIONS.admin.massImport`, which a J5 curator does not hold, and excludes skeleton accounts) and **not** `/api/community/members` (any authenticated user, also excludes skeletons). Skeleton accounts are *included* here — the CSV-imported roster of the era the 2021 archive was photographed in is most of the people worth crediting — and flagged so the picker can label them; naming one as a photographer writes to the media document, never to the user, so the read-only-stub rule still holds. Display name via `memberDisplayName()` in `lib/gallery/author.ts` (`guild.displayName → guild.nickname → globalName → username → id`), sorted in JS because no index can order a fallback chain. Auth: `await hasPermission(me, 'gallery.manage')`. Collections: `Db.users`. Consumed by `app/dashboard/j5/controls/AuthorPicker.tsx` via `useMembers.ts`.

---

### community (5 files)

#### /api/community/callsigns
- **GET** — returns distinct ORBAT section titles grouped by category label (for complaint/callsign forms). Auth: any authenticated user. Collections: `Db.orbatPositions`.

#### /api/community/members
- **GET** — returns all active (non-skeleton, non-discharged) members with computed display names, for community-facing forms. Auth: any authenticated user. Collections: `Db.users`.

#### /api/community/quiz/[attemptId]
- **GET** — returns quiz definition (`getQuizById`) + the caller's own attempt; 403 if attempt doesn't belong to caller. Auth: any authenticated user (ownership check). Collections: `Db.quizAttempts`.
- **PATCH** — actions `start`/`save`/`submit` on the caller's own quiz attempt; `submit` computes time taken, sets `currentReviewerId` to assigning trainer, notifies the trainer. Auth: any authenticated user (ownership check). Collections: `Db.quizAttempts`, `Db.notifications` (direct insert).

#### /api/community/retired
- **GET** — public memorial-wall list of GD/HD discharged members; deduplicates against currently-active "ASOT Member" role holders by Discord ID and normalised callsign, resolves join year from `milpac.enlistedDate` or earliest `j1Applications` submission. Auth: public/no auth. Collections: `Db.retiredMembers`, `Db.roles`, `Db.users`, `Db.j1Applications`.

#### /api/community/retired/snapshot
- **GET** — `?discordId=` returns a retired member's frozen MilPac snapshot (intentionally public for the memorial wall). Auth: public/no auth. Collections: `Db.dischargeSnapshots`.

---

### uploads (3 files)

#### /api/uploads/bio
- **GET** — `?id=` serves `./uploads/bio/<id>.jpg` bio photo. Auth: public/no auth (read).
- **POST** — uploads/overwrites the caller's own bio photo (`./uploads/bio/<me.id>.jpg`). Auth: `hasPermission(user, 'uploads.bio')`. Bounded and re-encoded via `normaliseImage(..., BIO_PRESET)`. Animation is flattened here deliberately: the file is written as `.jpg` and served as `image/jpeg` unconditionally, so a stored GIF would be bytes and content-type disagreeing. Its **GET** also validates `id` as a snowflake — it was interpolated straight into a filesystem path.

#### /api/uploads/cover
- **GET** — `?id=` serves `./uploads/cover/<id>.png` cover photo. Auth: public/no auth (read). `id` must be a Discord snowflake — it is interpolated into a filesystem path, and before that check `?id=../../../../etc/passwd` resolved. `Content-Type` is sniffed from the bytes rather than assumed `image/png`, because covers are stored under a `.png` name whatever was uploaded and some are GIFs. `?still=1` returns the first frame of an animated cover as a real PNG (decoded via `@napi-rs/canvas`, imported lazily; falls through to the raw bytes if it will not decode) — the /milpacs roster asks for that so it can hold animation back until hover.
- **POST** — uploads/overwrites the caller's own cover photo. Auth: any authenticated user. Bounded and re-encoded via `normaliseImage(..., COVER_PRESET)`: >20MB is refused with 413 before the body is materialised, and everything else is scaled into 2560x1440 and compressed under 3MB. GIFs stay GIFs (the roster animates covers on hover).
- **DELETE** — deletes the caller's own cover photo file. Auth: any authenticated user.

#### /api/uploads
- **GET** — entirely commented-out stub handler; returns `undefined` (effectively no-op / 200 empty body). Auth: public/no auth (dead code — not wired to any real logic).

---

### minigame (3 files)

#### /api/minigame/live
- **GET** — returns currently-active players (seen <8s) + recently-dead players (died <10s) for the live minigame leaderboard overlay. Auth: public/no auth. Collections: `Db.minigameLive`.
- **POST** — heartbeat/death update for the caller's live player state (score, collectScore, dead flag); emits `minigameEmitter.emit('live', ...)` for SSE subscribers. Auth: any authenticated user. Collections: `Db.minigameLive`.
- **DELETE** — removes the caller's live player entry (on page close) and re-broadcasts. Auth: any authenticated user. Collections: `Db.minigameLive`.

#### /api/minigame/live/stream
- **GET** — SSE stream of live minigame player list; subscribes to `minigameEmitter` `'live'` events, 25s heartbeat. Auth: public/no auth (no `client.fetchMe()` call).

#### /api/minigame/score
- **GET** — `?all=true` returns all scores else top 10, sorted by total desc. Auth: public/no auth. Collections: `Db.minigameScores`.
- **POST** — submits a score; only overwrites if it's a new personal best, always increments `totalGems`. Auth: any authenticated user. Collections: `Db.minigameScores`.

---

### members (3 files)

#### /api/members
- **GET** — admin-only list of all Discord-linked (non-skeleton) users for lookup/matching; calls `client.updateRoles()` first. Auth: `PERMISSIONS.admin.massImport`. Collections: `Db.users`.

#### /api/members/[username]/confirmed-ops
- **GET** — returns the target member's confirmed-attendance operations history (cross-references `Db.operationAttendance` records with `confirmed: true`). Auth: `PERMISSIONS.members.edit`. Collections: `Db.operationAttendance`, `Db.operations`, `Db.users`.

#### /api/members/[username]
- **GET** — returns full member document by username. Auth: `PERMISSIONS.members.editStandard`. Collections: `Db.users`.
- **PUT** — updates milpac fields; splits into "standard" fields (promotions/awards/qualifications/name — `PERMISSIONS.members.editStandard`) and "restricted" fields (enlistedDate/bioRank/billetCounts/j4Points/disciplineHistory/disciplineDeductions — `PERMISSIONS.members.editRestricted`); stamps entries with the editor as issuer **only when the entry carries no `issuedByName` key at all** (i.e. a brand-new row). The presence of that key — including an empty string — is authoritative, because the editor deliberately clears `issuedById` whenever a name is typed by hand, and keying the stamp off the *id* meant every manually entered officer was silently overwritten with the editor's own name on save. A blank issuer is a decision and stays blank; `MilpacEditor` warns about it instead; checks name uniqueness; triggers async Discord nickname rebuild via `buildNickname` + `setGuildNickname`. When awards are sent it reads the old list first and passes the added ones (`addedAwards`, matched on name and date) to `onAwardsAdded()` for row 384's postage. Collections: `Db.users`. Side effects: `setGuildNickname` (fire-and-forget).

---

### notifications (3 files)

#### /api/notifications
- **GET** — fetches caller's undismissed notifications (max 50, newest first); also opportunistically fires any due `Db.calendarReminders` for the caller inline (avoids needing external cron for this path). Auth: any authenticated user. Collections: `Db.notifications`, `Db.calendarReminders`. Side effects: `createNotification`, `sendCalendarReminderDM`.
- **DELETE** — dismisses (soft-deletes) all of the caller's notifications. Collections: `Db.notifications`.
- **PATCH** — marks all of the caller's notifications as read. Collections: `Db.notifications`.

#### /api/notifications/stream
- **GET** — SSE stream of live notifications for the caller; subscribes to `notificationEmitter` on `user:{userId}`, 25s heartbeat. Auth: any authenticated user (401 if not).

#### /api/notifications/[id]
- **PATCH** — marks a single notification (scoped to caller) as read. Collections: `Db.notifications`.
- **DELETE** — dismisses a single notification (scoped to caller). Collections: `Db.notifications`.

---

### upload (2 files)

#### /api/upload/image
- **GET** — `?id=<uuid>&ext=` serves a generic uploaded document image from `./uploads/documents/<id>.<ext>`; validates UUID format and extension whitelist. Auth: public/no auth (read).

#### /api/upload
- **POST** — generic authenticated image upload; validates extension + magic-byte signature (jpg/png/gif/webp), writes to `./uploads/documents/<uuid>.<ext>`, returns retrieval URL. Auth: any authenticated user.

---

### services-asot (2 files)

Driver's license tracker (India Company specific feature, role-gated by raw Discord role names, not `PERMISSIONS` constant).

#### /api/services-asot/drivers-license
- **GET** — returns all driver's license entries; seeds hardcoded `SEED_DATA` on first empty call. Auth: Discord role `'1-2'` (`VIEW_ROLES`). Collections: `Db.driversLicense`.
- **POST** — creates a new license entry (name/section/status). Auth: Discord role `'1-2-0 Command'` (`EDIT_ROLES`). Collections: `Db.driversLicense`.

#### /api/services-asot/drivers-license/[id]
- **PATCH** — updates an entry's status (Active/Under Review/Revoked). Auth: `'1-2-0 Command'`. Collections: `Db.driversLicense`.
- **DELETE** — deletes an entry by id. Auth: `'1-2-0 Command'`. Collections: `Db.driversLicense`.

---

### recruitment-break (1 file)

#### /api/recruitment-break
- **GET** — public, no auth. Returns `{ active: true, startDate, endDate }` if a break is configured, active, and today (UTC) falls within the date range; otherwise `{ active: false }`. The join page's `RecruitmentBreakPopup` client component fetches this on mount and shows a 5-second-countdown modal when active. Settings are managed via `GET/PUT /api/admin/recruitment-break`. Collections: `Db.recruitmentBreak`. Row 391.

---

### recruit-session (2 files)

#### /api/recruit-session
- **POST** — creates a new live recruitment "follow-along" session (recruiter shares a link, applicant views live form progress); generates `sessionId`/`recruiterToken`, 8h expiry. Auth: `PERMISSIONS.departments.j1`. Collections: `Db.recruitSessions`.

#### /api/recruit-session/[id]
- **GET** — public fetch of session state (step, raisedHand, applicant/recruiter names) for the applicant-facing follow-along page; 410 if expired. Auth: public/no auth. Collections: `Db.recruitSessions`.

---

### maps (3 files)

#### /api/maps/assets/[...path]
- **GET** — serves static map tile/terrain assets from `./maps/<...path>` (png/jpg/gz/json); path-traversal guarded via `resolve()` + prefix check. Auth: public/no auth.

#### /api/maps/sat-tile
- **GET** `?world=<name>&col=<n>&row=<n>` — serves a downscaled (max 512×512 WebP) satellite tile for the operations map. Resizes on first request using `sharp`, caches beside the original as `sat/<col>/<row>.thumb.webp`, validates via ETag. Falls back to the original if resizing fails. Auth: public/no auth.

#### /api/maps/worlds
- **GET** — returns available map worlds (`lib/maps.ts` `getAvailableWorlds()`). Auth: public/no auth.

---

### map-presets (2 files)

#### /api/map-presets
- **GET** — returns the caller's saved map icon/metis presets, newest first. Auth: any authenticated user. Collections: `Db.mapPresets`.
- **POST** — creates a new preset (`name`, `type: 'a3icon'|'a3metis'`, `a3Props`). Auth: any authenticated user. Collections: `Db.mapPresets`.

#### /api/map-presets/[id]
- **DELETE** — deletes a preset scoped to the caller (`userId` match required). Auth: any authenticated user. Collections: `Db.mapPresets`.

---

### loadouts (4 files)

#### /api/loadouts
- **POST** — creates a loadout for the authenticated member from `{raw, name, description?, shared?, icon?, tags?}`. `icon` is checked against `isKitIcon` (`lib/loadout/kit-icons.ts`) and dropped if unknown, so a stored value is always renderable. `tags` goes through `normaliseTags` (`lib/loadout/tags.ts`) — unknown keys dropped, capped at `MAX_KIT_TAGS`, always in declared order. Validates by parsing (`lib/loadout/parse.ts`); stores `raw` only. Bounds come from `lib/loadout/limits.ts` (64KB, 12 per member, 40-char name, 160-char description) — shared with the import form so the field that stops typing and the value the server truncates agree. `shared` defaults to **false**: publication is the one thing here that cannot be undone after the fact, so it is never inferred. First loadout becomes the default. Auth: any logged-in member, own records only.

#### /api/loadouts/[id]
- **PATCH** — rename, edit `description`, `icon` (same key-list check as create) or `tags` (`normaliseTags`; `undefined` means "not editing tags", `[]` means "clear them"), `shared` toggle, or `isDefault: true` (which clears the member's other defaults first). `description` is accepted with no UI behind it yet, so a line written at import time is correctable rather than permanent-until-reimport.
- **DELETE** — removes it; deleting the default promotes the most recently updated survivor. Also best-effort `deleteMany`s the loadout's rows out of `loadout_ratings` and `loadout_copies` (no transaction — ObjectIds are never reused, so a row left behind on failure is a leak, not a correctness bug).
- Both scope every query by `userId` from `fetchMe()`, never the URL id alone. Collections: `Db.loadouts`, `Db.loadoutRatings`, `Db.loadoutCopies`.

#### /api/loadouts/[id]/rating
- **PUT** — sets, changes or withdraws the caller's 1-5 star rating on a *shared* kit (`{stars: 1-5}` or `{stars: null}` to withdraw). Anonymous: the response never says who rated a kit, including to its owner — only `{mine, avg, count}` (the caller's own rating, plain mean, count) ever leaves the route. No self-rating (403) and no `GET` (both pages that show a rating read Mongo server-side). The write is a `findOneAndUpdate`/`findOneAndDelete` on `loadout_ratings` (`returnDocument: 'before'`, or the deleted doc) to get the member's previous rating atomically, then a single aggregation-pipeline `findOneAndUpdate` on the loadout that `$inc`s `ratingSum`/`ratingCount` by the computed delta and derives `ratingAvg` from those same written fields in a second `$set` stage — deliberately not a read-then-recompute-then-write, which could desync under concurrent raters. `ratingCount` floored at 0 via `$max`. Auth: any logged-in member, not the kit's owner. Collections: `Db.loadouts`, `Db.loadoutRatings`.

#### /api/loadouts/[id]/copy
- **POST** — counts a copy of a *shared* kit by a distinct actor: a signed-in member (Discord id) or a signed-out visitor identified by the `httpOnly` `kit_visitor` cookie (`anon:<uuid>`, set on first copy, 1-year `maxAge`). Only a first copy by a given actor moves `MemberLoadout.copyCount` — repeats increment `LoadoutCopy.copies` but not the headline number. Excludes the owner copying their own kit (not a signal). The increment and its read happen as one atomic `findOneAndUpdate` (`returnDocument: 'after'`) rather than write-then-arithmetic-on-a-snapshot, so two actors' first-ever copies landing concurrently can't both report the same stale count. Auth: none (public). Collections: `Db.loadouts`, `Db.loadoutCopies`.

---

### dev (2 files)

Both explicitly marked "DEV-ONLY — delete before deploying to production" in source comments.

#### /api/dev/grant-all-roles
- **POST** — grants the caller every department + department-lead Discord role by name (hardcoded `TARGET_ROLE_NAMES` list), 1s delay between calls to avoid Discord rate limits. Auth: any authenticated user (no role/dev-mode gate beyond being logged in). Side effects: `botRequest` guild roles fetch, `addGuildRole` per role (Discord API mutations).

#### /api/dev/test-application
- **POST** — creates a pre-filled dummy J1 application (`TEST_xxxxx` in-game name) for testing the recruitment workflow; skips Discord role assignment/notifications. Auth: any authenticated user. Collections: `Db.j1Applications`.

---

### tfar (1 file)

#### /api/tfar/download
- **GET** — streams the current TFAR (Task Force Arrowhead Radio) plugin binary from `./storage/j1/<storedName>` per `Db.tfarPlugins` doc with `isCurrent: true`, as an attachment download. Auth: public/no auth. Collections: `Db.tfarPlugins`.

---

### shoot (1 file)

#### /api/shoot/avatars
- **GET** — public list of member display names + avatar URLs for the `/shoot` minigame's target sprites. Auth: public/no auth. Collections: `Db.users`.

---

### preferences (1 file)

#### /api/preferences
- **GET** — returns the caller's notification/UI preferences merged with type defaults (`NOTIFICATION_TYPES`) and any forced org-wide policy overrides. Auth: any authenticated user. Collections: `Db.userPreferences`, `Db.notifPolicyConfig`.
- **PUT** — updates caller's preferences (`cursorCustom`, per-type `notifications`, and `dashboardLayout` — the member's arrangement of the dashboard home panels, sanitised by `lib/dashboard/layout.ts`; `null` resets it; GET returns it or null), enforcing `forceWebsite`/`forceDiscord` policy flags server-side regardless of client input. Collections: `Db.userPreferences`, `Db.notifPolicyConfig`.

---

### ping (1 file)

#### /api/ping
- **GET** — returns 204 No Content; lightweight latency check for the applicant follow-along page. Auth: public/no auth.

---

### orbat (1 file)

#### /api/orbat/patch
- **GET** — `?category&section` serves an ORBAT section/category patch image from `./uploads/orbat/<file>`; falls back to any category-level patch if no exact section match. Auth: public/no auth. Collections: `Db.orbatSectionMeta`.

---

### milpacs (1 file)

#### /api/milpacs/[name]
- **GET** — `?type=medals` serves a generated milpac PNG (`./milpacs/<name>.png` or `<name>-medals.png`). Auth: public/no auth (read). Path-safety via `SAFE_NAME_RE`.
- **POST** — uploads/overwrites a milpac image file for a member. Auth: `PERMISSIONS.members.editStandard`.

---

### membercount (1 file)

#### /api/membercount
- **GET** — returns count of ORBAT positions with an assigned `userId` (excluding `inactiveReservist`). Auth: public/no auth. Collections: `Db.orbatPositions`. (Note: contains large commented-out dead code path that used to hit the Discord guild members API directly.)

---

### logout (1 file)

#### /api/logout
- **POST** — clears the `token` auth cookie (maxAge 0). Auth: public/no auth (self-service logout).

---

### generate (1 file)

#### /api/generate/milpac/[username]
- **POST** — regenerates a member's MilPac uniform + box renders from current user/ORBAT data, computes and stores `milpac.uniformHash` for change detection. Delegates to `generateMilpacForUser`, which posts to the `apps/milpac` render service via `lib/milpac-gen/client.ts` and writes the returned bytes to `storage/milpacs/`. Auth: `client.hasRoles(me, PERMISSIONS.pages.admin)` — deliberately still the legacy Discord-role gate; `pages.admin` has not migrated, and switching this route alone would have locked it to the `OVERRIDE` list (see the route's own comment). Collections: `Db.users`. Returns 502 when the render service is unreachable.

---

### credits (1 file)

#### /api/credits
- **GET** — returns site credits data (`lib/credits.ts` `getCreditsData()`). Auth: public/no auth.

---

### award-request (1 file)

#### /api/award-request
- **POST** — any authenticated guild member nominates another member for an award; validates against `lib/military/awards.ts` `AWARDS` list, blocks self-nomination, creates a `j4-award` ticket. Auth: any authenticated user. Collections: `Db.tickets` (type `'j4-award'`, department `'j4'`).

---

### auth (1 file)

#### /api/auth/collab
- **GET** — Hocuspocus collab-auth endpoint; reads `x-collab-token` header (not the `token` cookie) and `?doc=` query param to resolve document-specific permission: `sop-*` docs → any member (`hasPermission(user, 'pages.member')`); `ws-*` docs → J2 member/lead/admin; all others (operation briefings) → `hasPermission(user, 'auth.collab')`. Auth: bespoke per-document logic, no single gate. Returns `{authorized, userId, userName, userAvatar}` consumed by the Hocuspocus WS server on each connection.

## /api/milpac/certificate/[username]

- **GET** `?type=promotion|award&cert={code}` — renders a member's certificate on demand via the `apps/milpac` service and returns `image/png` inline. Nothing is persisted: unlike uniforms there is no staleness to track. Auth: any logged-in member (`client.fetchMe()`). Verifies the member actually holds the award, or has ever held the rank (any entry in `milpac.promotions`, plus `currentRank` for CSV-imported members with no history), before rendering — so the route can't be used to mint a citation for an arbitrary code. Signing officer is the officer who issued that award/promotion (`issuedByName` + `issuedByRank` on the record), falling back to `resolveUnitSignatory()` (`lib/milpac-gen/signatory.ts`) when the record names nobody. The member's own `{name}` is rendered rank-first ("MAJ Thomas") — for an award, the rank held on the award's date derived from the promotion history; for a promotion, the rank being granted. **Refuses to render an incomplete document**: a certificate is a record a member keeps, so a missing field stops it being issued rather than being filled with a plausible default. Returns **422** naming what is absent when the award/promotion date is missing or unparseable, when `milpac.enlistedDate` is, or when no signatory can be resolved at all (neither the record nor the ORBAT). The enlistment date is what the template's "enlisted on ..." line prints — it used to be passed the *award's* date, so both dates on every certificate read the same. Dates go through `parseMilpacDate` (`lib/military/milpac-dates.ts`) rather than `new Date()`, which misreads the day-first forms CSV imports produce. Returns 404 for a code the member doesn't hold or that has no slide, 502 if the render service is unreachable. Collections: `Db.users`.

## /api/bot/award-postage

- **POST** `{ discordId, answer: 'yes' | 'no' }` — the buttons on row 384's physical awards DM, from `apps/bot`'s `award_postage` button handler. Sets the preference through `setPostagePreference(…, 'member')` (Yes readies waiting awards, No marks them not required, both stop reminders, logged as `j4.awardPostage.preference`) and returns the `message` the bot shows the member, which tells them to send their details to LT GEN Thomas directly. Current members only. Auth: `Authorization: Bearer ${BOT_API_SECRET}`; unset closes it. Collections: `Db.awardPostagePrefs`, `Db.awardPostageItems`.

## /api/bot/milpac/[discordId]

- **POST** `?type=uniform|medals` — regenerates that member's milpac images and returns the requested one as `image/png`. Auth: `Authorization: Bearer ${BOT_API_SECRET}` (**not** cookie auth — this is the Discord bot calling server-to-server; an unset secret closes the route rather than opening it). Always re-renders rather than serving the cached PNG, because the bot's contract is that the image is current as of the request. Exists so the bot never derives a render payload itself — that mapping is web's and duplicating it is the drift `apps/milpac/PLAN.md` §3/§4 describes. Returns 404 for a member with no record, 422 when their data names missing artwork, 502 when the render service is down. Collections: `Db.users` (also writes `milpac.uniformHash` via `generateMilpacForUser`). Consumed by `apps/bot`'s `/milpac uniform` and `/milpac medals`.
- **POST** `?type=dossier` — takes its own path rather than the `try`/`catch` above: builds a whole dossier card (`buildDossierData` + `DossierCard`, `lib/military/dossier-data.ts` / `dossier-card.tsx`) via `next/og`'s `ImageResponse` and returns it as `image/png` at `DOSSIER_SIZE` (1400×860). The card's link buttons ride back on an `X-Milpac-Links` response header (`JSON.stringify`d `{label, path}[]`) as site-relative paths, never absolute URLs, so the bot — which joins them to its own public base URL — can't be handed the internal render-service URL. Fetches the full roster via `client.fetchAllMembers()` solely to resolve the canonical slug segment for those paths; the member lookup itself is still by Discord id. Survives the render service being down (identity/stats/kit line still make a card) where `type=uniform|medals` cannot. Collections: `Db.users`, `Db.loadouts`.

## /api/forms — Row 45 Forms Builder

### /api/forms
- **GET** — list all forms, sorted newest first. Auth: `PERMISSIONS.departments.j4`. Returns `{forms[]}` with serialised dates. Collections: `Db.forms`.
- **POST** `{title, description?, questions, open, resultsPublic, allowAnonymous, reminders, targetAudience, targetRoles?}` — create a form. Auth: J4. Returns `{id}`. Collections: `Db.forms`.

### /api/forms/[id]
- **GET** — get a form. Public if form is `open`; J4 always (non-J4 receives `resultsHidden` stripped from questions). Returns `{form, isJ4}`. Collections: `Db.forms`.
- **PATCH** — update any fields. Auth: J4. Returns `{ok: true}`. Collections: `Db.forms`.
- **DELETE** — delete form and all its responses. Auth: J4. Collections: `Db.forms`, `Db.formResponses`.

### /api/forms/[id]/responses
- **POST** `{answers[], anonymous?, anonymousName?}` — submit a response. Auth: optional when `allowAnonymous` true; required otherwise. Prevents duplicate submissions for authenticated users. Validates required questions. Increments `responseCount`. Collections: `Db.formResponses`, `Db.forms`.
- **GET** — get all raw responses. Auth: J4. Collections: `Db.formResponses`.

### /api/forms/[id]/results
- **GET** — aggregated results per question (choice: counts/pct, scale: avg+distribution, text: list). Auth: J4 always; public if `resultsPublic`. Respects `resultsHidden` per question for non-J4. Collections: `Db.forms`, `Db.formResponses`.

### /api/forms/[id]/csv
- **GET** — download all responses as CSV (`text/csv`). Auth: J4. Columns: Submitted At, Respondent, Anonymous, then one column per question. Collections: `Db.forms`, `Db.formResponses`.

### /api/forms/[id]/send
- **POST** — create website notifications for all targeted members and, if reminders enabled, a chase-up task for J4. Auth: J4. Returns `{ok, notified}`. Collections: `Db.users`, `Db.notifications` (via `createNotification`), `Db.tasks`.

## /api/admin/certificate-signatory

- **GET** — returns `{positionId, activePositionId, signatory, positions[]}` for the J4 Website Settings → Certificates picker: the chosen CHQ position (null when unset), the one actually in use, the resolved signature block, and every `companyHQ` ORBAT slot with its current holder. **PUT** `{positionId}` — sets or (with null) clears the choice; rejects an id that isn't a real `companyHQ` position, so a bad id can't silently unsign every certificate. Auth: `client.hasRoles(me, PERMISSIONS.departments.j4)`. Stores only the position id in `Db.siteSettings` `_id: 'certificateSignatory'`, never a name. Logs `orbat.certificateSignatory.set`. Collections: `Db.siteSettings`, `Db.orbatPositions`, `Db.users`.

---

## `app/api/ai/` (AI service endpoints)

#### /api/ai/summarise
- **POST** — generates an AI plain-text summary of an operation briefing section. Body: `{ content: string, format?: string, callsign?: string, operationId?: string }`. Fetches all `approved: true` entries from `Db.j2Acronyms` and injects them as a glossary block in the system prompt so the AI uses the correct ASOT-specific expansions. If `callsign` is provided, instructs the AI to append a `HIGHLIGHTED_PHRASES_JSON: [...]` block to its output listing phrases relevant to that callsign (including "All C/S" / "All elements" / unit-wide tasks); the route strips that block from the summary and returns it as `highlightedPhrases` in the response. After generating the summary, scans the original content for potential unknown acronyms (all-uppercase or containing `/`, ≥2 chars, not in a common-words stop-list, not already in `Db.j2Acronyms`) and upserts each as `approved: false` using `updateOne` with `$setOnInsert` (idempotent). Returns `AiSummariseResponse { summary: string, highlightedPhrases?: string[] }`. Feature: `'operations.summarise'`. Collections: `Db.j2Acronyms`. Auth: inherits from `callText()` in `lib/ai/service.ts`.

**Types** (`types/ai.d.ts`):
- `J2Acronym` — `{ _id, abbreviation, expansion, approved, suggestedFrom?, createdAt }`. Stored in `Db.j2Acronyms` (`j2_acronyms` collection). `approved: false` entries are AI-suggested candidates; `approved: true` entries feed the summarise glossary.
- `AiSummariseResponse` — `{ summary: string, highlightedPhrases?: string[] }` — the shape returned by `POST /api/ai/summarise`.

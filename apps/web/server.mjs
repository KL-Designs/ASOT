/**
 * Custom Next.js server that co-hosts the Hocuspocus collab WebSocket server
 * on the same port under the /collab path.
 *
 * Production: node server.mjs
 * The collab server is no longer a separate process or port.
 */

import { createServer } from 'http'
import { parse } from 'url'
import { readdirSync, unlinkSync, existsSync, statSync, mkdirSync } from 'fs'
import { resolve, join } from 'path'
import next from 'next'
import { Hocuspocus } from '@hocuspocus/server'
import { Database } from '@hocuspocus/extension-database'
import { MongoClient, ObjectId, Binary } from 'mongodb'
import { yDocToProsemirrorJSON } from 'y-prosemirror'
import * as Y from 'yjs'
import { WebSocketServer } from 'ws'
import { startEventLoopWatchdog, trackJob, registerInFlight } from './lib/diagnostics.mjs'

const dev  = process.env.NODE_ENV !== 'production'
const port = Number(process.env.PORT || 3000)

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractText(node) {
    if (!node) return ''
    if (node.type === 'text') return node.text || ''
    if (Array.isArray(node.content)) return node.content.map(extractText).join(' ')
    return ''
}

// ── MongoDB ───────────────────────────────────────────────────────────────────

const mongoClient = new MongoClient(process.env.MONGO_URI || 'mongodb://localhost:27017/ASOT')
await mongoClient.connect()
console.log('[collab] MongoDB connected')

const db = mongoClient.db(process.env.MONGO_DB || 'test')
const operations = db.collection('operations')
const activityLogs = db.collection('operation_activity')
const sopsCollection = db.collection('sops')
const workspaceDocsCollection = db.collection('workspace_docs')
const operationDocSnapshotsCollection = db.collection('operation_doc_snapshots')
console.log(`[collab] MongoDB db=${db.databaseName} collection=operations`)

// ── Activity tracking ─────────────────────────────────────────────────────────

function extractPlainText(node) {
    if (!node) return ''
    if (node.type === 'text') return node.text || ''
    if (!Array.isArray(node.content)) return ''
    const blockTypes = new Set(['paragraph', 'heading', 'blockquote', 'codeBlock', 'bulletList', 'orderedList', 'listItem'])
    const sep = blockTypes.has(node.type) ? '\n' : ''
    return node.content.map(extractPlainText).join(sep)
}

function extractSectionTexts(document) {
    const order = document.getArray('sectionOrder').toArray()
    const result = new Map()
    for (const sectionId of order) {
        const smeta = document.getMap('smeta-' + sectionId)
        const title = smeta.get('title') || sectionId
        let text = ''
        try {
            const content = yDocToProsemirrorJSON(document, 'scontent-' + sectionId)
            text = extractPlainText(content).trim()
        } catch {}
        result.set(sectionId, { title, text })
    }
    return result
}

// docName -> { lastFlushedText: Map, timer: Timeout|null, lastUser: object|null }
const activityState = new Map()

async function flushActivity(documentName, document) {
    const state = activityState.get(documentName)
    if (!state) return
    state.timer = null
    try {
        const currentTexts = extractSectionTexts(document)
        const entries = []
        const opId = new ObjectId(documentName)
        for (const [sectionId, { title, text }] of currentTexts) {
            const before = state.lastFlushedText.get(sectionId)?.text ?? ''
            if (before !== text) {
                entries.push({
                    operationId: opId,
                    sectionId,
                    sectionTitle: title,
                    userId: state.lastUser?.userId || null,
                    userName: state.lastUser?.userName || 'Unknown',
                    userAvatar: state.lastUser?.userAvatar || null,
                    timestamp: new Date(),
                    before,
                    after: text,
                })
            }
        }
        if (entries.length > 0) {
            await activityLogs.insertMany(entries)
            console.log(`[collab] activity flush doc=${documentName} sections=${entries.length}`)
        }
        state.lastFlushedText = currentTexts
    } catch (e) {
        console.error(`[collab] activity flush ERR doc=${documentName}`, e.message)
    }
}

// ── Snapshot helpers (Row 316) ────────────────────────────────────────────────

const SNAPSHOT_MIN_INTERVAL_MS = 10 * 60 * 1000 // 10 minutes

/**
 * Parse a collab document name into { operationId, pageId }.
 * Returns null for non-operation documents (sop-*, ws-*, att-*, maar-*, *-map).
 */
function parseOperationDocName(documentName) {
    if (documentName.startsWith('sop-') || documentName.startsWith('ws-') ||
        documentName.startsWith('att-') || documentName.startsWith('maar-') ||
        documentName.endsWith('-map')) return null
    // The documentName for operation orders is the bare operationId (a 24-char hex ObjectId).
    // Page-scoped documents would be `{operationId}-page-{pageId}` but currently all pages
    // share the same root document, so pageId is always 'main' here.
    return { operationId: documentName, pageId: 'main' }
}

async function saveAutoSnapshot(documentName, ydoc) {
    const parsed = parseOperationDocName(documentName)
    if (!parsed) return
    const { operationId, pageId } = parsed

    try {
        const stateBuffer = Y.encodeStateAsUpdateV2(ydoc)

        // Find the most recent snapshot for this doc+page
        const last = await operationDocSnapshotsCollection.findOne(
            { operationId, pageId },
            { sort: { createdAt: -1 }, projection: { createdAt: 1, state: 1 } }
        )

        // Skip if last snapshot is recent enough
        if (last) {
            const age = Date.now() - last.createdAt.getTime()
            if (age < SNAPSHOT_MIN_INTERVAL_MS) return

            // Skip if state hasn't changed
            const lastBuf = last.state?.buffer ?? last.state
            if (lastBuf && Buffer.compare(Buffer.from(stateBuffer), Buffer.from(lastBuf)) === 0) return
        }

        await operationDocSnapshotsCollection.insertOne({
            operationId,
            pageId,
            state: new Binary(Buffer.from(stateBuffer)),
            createdAt: new Date(),
            createdBy: '',
            createdByName: 'Auto-save',
            autoSave: true,
        })
        console.log(`[collab] snapshot auto-saved  doc=${documentName}  (${stateBuffer.length} bytes)`)
    } catch (e) {
        console.error(`[collab] snapshot ERR doc=${documentName}`, e.message)
    }
}

// ── Hocuspocus ────────────────────────────────────────────────────────────────
// We don't call server.listen() — connections are fed in via the upgrade hook.

const collab = new Hocuspocus({
    async onAuthenticate({ token, documentName, connection }) {
        // Auth callback hits our own Next.js API over loopback; pass documentName so
        // the route can apply different permission checks (e.g. sop-* docs allow all members)
        const res = await fetch(`http://localhost:${port}/api/auth/collab?doc=${encodeURIComponent(documentName ?? '')}`, {
            headers: { 'x-collab-token': token ?? '' },
        })
        const json = await res.json()
        if (!json.authorized) {
            console.log(`[collab] AUTH DENIED  token=${token?.slice(0, 8)}…`)
            throw new Error('Unauthorized')
        }
        /*
         * Read access and write access are two answers, and the route gives
         * both. Somebody holding `operations.orders.view` without
         * `operations.orders.write` connects, loads the document and sees other
         * people's edits arrive — and anything they type is dropped here rather
         * than politely hidden in their browser. The socket is the boundary; a
         * disabled toolbar is a courtesy.
         */
        if (json.readOnly) connection.readOnly = true

        console.log(`[collab] AUTH OK      token=${token?.slice(0, 8)}…  user=${json.userName}${json.readOnly ? '  (read-only)' : ''}`)
        return { userId: json.userId, userName: json.userName, userAvatar: json.userAvatar }
    },

    async onConnect({ documentName }) {
        console.log(`[collab] ++ connected   doc=${documentName}`)
    },

    async onLoadDocument({ documentName, document }) {
        console.log(`[collab] >> load        doc=${documentName}`)
        if (documentName.startsWith('sop-') || documentName.startsWith('ws-') || documentName.startsWith('att-') || documentName.startsWith('maar-')) return  // SOPs, workspace docs + attendance boards don't use activity tracking
        const existing = activityState.get(documentName)
        if (existing?.timer) {
            clearTimeout(existing.timer)
            await flushActivity(documentName, document)
        }
        activityState.set(documentName, {
            lastFlushedText: extractSectionTexts(document),
            timer: null,
            lastUser: null,
        })
    },

    async onChange({ documentName, document, context }) {
        if (documentName.startsWith('sop-') || documentName.startsWith('ws-') || documentName.startsWith('att-') || documentName.startsWith('maar-')) return  // SOPs, workspace docs + attendance boards don't use activity tracking
        let state = activityState.get(documentName)
        if (!state) {
            state = { lastFlushedText: extractSectionTexts(document), timer: null, lastUser: null }
            activityState.set(documentName, state)
        }
        if (context?.userName) state.lastUser = context
        if (state.timer) clearTimeout(state.timer)
        state.timer = setTimeout(() => flushActivity(documentName, document), 15_000)
    },

    async onDisconnect({ documentName, document }) {
        console.log(`[collab] -- disconnected doc=${documentName}`)
        const state = activityState.get(documentName)
        if (state) {
            if (state.timer) clearTimeout(state.timer)
            await flushActivity(documentName, document)
        }
    },

    extensions: [
        new Database({
            fetch: async ({ documentName }) => {
                // Attendance boards — "att-{operationId}". Ephemeral by design:
                // the doc carries a revision counter and presence, nothing that
                // is not already in Mongo. Clients refetch the board from the
                // API on connect, so there is no state worth reloading.
                if (documentName.startsWith('att-')) return null
                // Mission AAR presence — "maar-{operationId}". Same as att-: a
                // revision and who is looking; the blocks themselves are in Mongo.
                if (documentName.startsWith('maar-')) return null
                try {
                    // SOP documents — prefixed "sop-{sopId}"
                    if (documentName.startsWith('sop-')) {
                        const sopId = documentName.slice(4)
                        const sop = await sopsCollection.findOne(
                            { _id: new ObjectId(sopId) },
                            { projection: { yjsState: 1 } }
                        )
                        if (sop?.yjsState) {
                            console.log(`[collab] DB fetch OK  doc=${documentName}  (${sop.yjsState.length} bytes)`)
                            return sop.yjsState.buffer
                        }
                        console.log(`[collab] DB fetch     doc=${documentName}  (no state — new sop)`)
                        return null
                    }

                    // Workspace documents — prefixed "ws-{docId}"
                    if (documentName.startsWith('ws-')) {
                        const docId = documentName.slice(3)
                        const wdoc = await workspaceDocsCollection.findOne(
                            { _id: new ObjectId(docId) },
                            { projection: { yjsState: 1 } }
                        )
                        if (wdoc?.yjsState) {
                            console.log(`[collab] DB fetch OK  doc=${documentName}  (${wdoc.yjsState.length} bytes)`)
                            return wdoc.yjsState.buffer
                        }
                        console.log(`[collab] DB fetch     doc=${documentName}  (no state — new workspace doc)`)
                        return null
                    }

                    // Map documents are named "{operationId}-map"
                    const isMap = documentName.endsWith('-map')
                    const opId = isMap ? documentName.slice(0, -4) : documentName
                    const field = isMap ? 'mapYjsState' : 'yjsState'

                    const op = await operations.findOne(
                        { _id: new ObjectId(opId) },
                        { projection: { [field]: 1 } },
                    )
                    if (op?.[field]) {
                        console.log(`[collab] DB fetch OK  doc=${documentName}  (${op[field].length} bytes)`)
                        return op[field].buffer
                    }
                    console.log(`[collab] DB fetch     doc=${documentName}  (no state — new doc)`)
                    return null
                } catch (e) {
                    console.error(`[collab] DB fetch ERR doc=${documentName}`, e.message)
                    return null
                }
            },

            store: async ({ documentName, state, document }) => {
                if (documentName.startsWith('att-') || documentName.startsWith('maar-')) return
                console.log(`[collab] DB store     doc=${documentName}  (${state.length} bytes) — attempting…`)
                try {
                    // SOP documents — just persist the raw Yjs state and update timestamp
                    if (documentName.startsWith('sop-')) {
                        const sopId = documentName.slice(4)
                        const result = await sopsCollection.updateOne(
                            { _id: new ObjectId(sopId) },
                            { $set: { yjsState: state, updatedAt: new Date() } }
                        )
                        if (result.matchedCount === 0) {
                            console.warn(`[collab] DB store WARN doc=${documentName}  no SOP matched`)
                        } else {
                            console.log(`[collab] DB store OK  doc=${documentName}  (sop state)`)
                        }
                        return
                    }

                    // Workspace documents — persist Yjs state + update lastModifiedAt
                    if (documentName.startsWith('ws-')) {
                        const docId = documentName.slice(3)
                        const result = await workspaceDocsCollection.updateOne(
                            { _id: new ObjectId(docId) },
                            { $set: { yjsState: state, lastModifiedAt: new Date() } }
                        )
                        if (result.matchedCount === 0) {
                            console.warn(`[collab] DB store WARN doc=${documentName}  no workspace doc matched`)
                        } else {
                            console.log(`[collab] DB store OK  doc=${documentName}  (workspace doc state)`)
                        }
                        return
                    }

                    // Map documents — just persist the raw Yjs state
                    if (documentName.endsWith('-map')) {
                        const opId = documentName.slice(0, -4)
                        const result = await operations.updateOne(
                            { _id: new ObjectId(opId) },
                            { $set: { mapYjsState: state } },
                        )
                        if (result.matchedCount === 0) {
                            console.warn(`[collab] DB store WARN doc=${documentName}  no document matched`)
                        } else {
                            console.log(`[collab] DB store OK  doc=${documentName}  (map state)`)
                        }
                        return
                    }

                    const pageOrder = document.getArray('pageOrder').toArray()
                    const sectionOrder = document.getArray('sectionOrder').toArray()
                    let updateFields

                    if (pageOrder.length > 0) {
                        // Multi-page document
                        function readPageSections(pageId) {
                            const isMain = pageId === 'main'
                            const orderKey = isMain ? 'sectionOrder' : `sectionOrder-${pageId}`
                            return document.getArray(orderKey).toArray().map(sid => {
                                const metaKey = isMain ? `smeta-${sid}` : `smeta-${pageId}-${sid}`
                                const contentKey = isMain ? `scontent-${sid}` : `scontent-${pageId}-${sid}`
                                const meta = document.getMap(metaKey)
                                let content = null
                                try { content = yDocToProsemirrorJSON(document, contentKey) } catch {}
                                return { id: sid, title: meta.get('title') || '', isPublic: meta.get('isPublic') !== 'false', content }
                            })
                        }
                        const pages = pageOrder.map(pageId => {
                            const isMain = pageId === 'main'
                            const pmeta = document.getMap('pmeta-' + pageId)
                            return {
                                id: pageId,
                                isMain,
                                title: pmeta.get('title') || (isMain ? '1-0 HQ Orders' : 'Untitled'),
                                pageType: pmeta.get('pageType') || (isMain ? 'orders' : 'orders'),
                                pageColor: pmeta.get('pageColor') || '',
                                sections: readPageSections(pageId),
                            }
                        })
                        const mainSections = pages.find(p => p.isMain)?.sections ?? []
                        const extraPageSections = Object.fromEntries(
                            pages.filter(p => !p.isMain).map(p => [p.id, p.sections])
                        )
                        updateFields = {
                            yjsState: state,
                            sections: mainSections,
                            pages: pages.map(({ id, title, isMain, pageType, pageColor }) => ({ id, title, isMain, ...(pageType ? { pageType } : {}), ...(pageColor ? { pageColor } : {}) })),
                            extraPageSections,
                        }
                        const text = mainSections.map(s => `[${s.title}] ${extractText(s.content)}`).join(' | ')
                        console.log(`[collab] DB store     doc=${documentName}  pages=${pages.length}  main-sections=${mainSections.length}`)
                        console.log(`[collab] content      ${text.slice(0, 300)}${text.length > 300 ? '…' : ''}`)
                    } else if (sectionOrder.length > 0) {
                        // Multi-section document (single page)
                        const sections = sectionOrder.map(sid => {
                            const meta = document.getMap('smeta-' + sid)
                            let content = null
                            try { content = yDocToProsemirrorJSON(document, 'scontent-' + sid) } catch {}
                            return {
                                id: sid,
                                title: meta.get('title') || '',
                                isPublic: meta.get('isPublic') !== 'false',
                                content,
                            }
                        })
                        updateFields = { yjsState: state, sections }
                        const text = sections.map(s => `[${s.title}] ${extractText(s.content)}`).join(' | ')
                        console.log(`[collab] DB store     doc=${documentName}  sections=${sections.length}`)
                        console.log(`[collab] content      ${text.slice(0, 300)}${text.length > 300 ? '…' : ''}`)
                    } else {
                        // Legacy single-body document
                        const content = yDocToProsemirrorJSON(document, 'default')
                        updateFields = { yjsState: state, content }
                        const text = extractText(content)
                        console.log(`[collab] DB store     doc=${documentName}  (legacy single-body, nodes=${content?.content?.length ?? 0})`)
                        console.log(`[collab] content      ${text.slice(0, 300)}${text.length > 300 ? '…' : ''}`)
                    }

                    const result = await operations.updateOne(
                        { _id: new ObjectId(documentName) },
                        { $set: updateFields },
                    )
                    if (result.matchedCount === 0) {
                        console.warn(`[collab] DB store WARN doc=${documentName}  no document matched — _id may be wrong`)
                    } else {
                        console.log(`[collab] DB store OK  doc=${documentName}  matched=${result.matchedCount} modified=${result.modifiedCount}`)
                        // Row 316: auto-snapshot on successful store (fire-and-forget)
                        saveAutoSnapshot(documentName, document).catch(() => {})
                    }
                } catch (e) {
                    console.error(`[collab] DB store ERR doc=${documentName}  ${e.message}`, e.stack)
                }
            },
        }),
    ],
})

// ── WebSocket server (noServer — attached to the HTTP server below) ───────────

const wss = new WebSocketServer({ noServer: true })
wss.on('connection', (ws, req) => collab.handleConnection(ws, req))

// ── Recruit Session WebSocket ─────────────────────────────────────────────────
// In-memory store: sessionId -> { recruiterWs, applicantWs, step, raisedHand, applicantLastActive, applicantCursor }

const recruitSessionWss = new WebSocketServer({ noServer: true })
const recruitActiveSessions = new Map()

function rssSend(ws, msg) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg))
}

function rssGetOrCreate(sessionId, step = 1) {
    if (!recruitActiveSessions.has(sessionId)) {
        recruitActiveSessions.set(sessionId, {
            recruiterWs: null, applicantWs: null,
            step, raisedHand: false,
            applicantLastActive: null, applicantCursor: null,
            cache: {},
        })
    }
    return recruitActiveSessions.get(sessionId)
}

recruitSessionWss.on('connection', async (ws, req) => {
    const url = new URL(req.url, `http://localhost:${port}`)
    const sessionId = url.searchParams.get('id')
    const role = url.searchParams.get('role')
    const token = url.searchParams.get('token')

    if (!sessionId || !role) { ws.close(1008, 'Missing parameters'); return }

    // Load session from DB
    const sessionDoc = await db.collection('recruit_sessions').findOne({ sessionId })
    if (!sessionDoc) { ws.close(1008, 'Session not found'); return }
    if (sessionDoc.expiresAt && new Date() > sessionDoc.expiresAt) {
        ws.close(1008, 'Session expired'); return
    }

    const mem = rssGetOrCreate(sessionId, sessionDoc.step)

    if (role === 'recruiter') {
        if (token !== sessionDoc.recruiterToken) { ws.close(1008, 'Invalid token'); return }

        // Close any existing recruiter connection
        if (mem.recruiterWs && mem.recruiterWs.readyState === 1) mem.recruiterWs.close()
        mem.recruiterWs = ws
        console.log(`[recruit-session] recruiter connected  session=${sessionId}`)

        // Send full state
        rssSend(ws, {
            type: 'state',
            step: mem.step,
            raisedHand: mem.raisedHand,
            applicantConnected: mem.applicantWs?.readyState === 1,
            applicantLastActive: mem.applicantLastActive,
        })

        ws.on('message', async (raw) => {
            let msg
            try { msg = JSON.parse(raw) } catch { return }

            if (msg.type === 'step' && typeof msg.step === 'number') {
                mem.step = msg.step
                rssSend(mem.applicantWs, { type: 'step', step: msg.step })
                // Persist step to DB
                db.collection('recruit_sessions').updateOne(
                    { sessionId },
                    { $set: { step: msg.step, lastActivity: new Date() } }
                ).catch(() => {})
            } else if (msg.type === 'lower-hand') {
                mem.raisedHand = false
                rssSend(mem.applicantWs, { type: 'hand', value: false })
                db.collection('recruit_sessions').updateOne(
                    { sessionId },
                    { $set: { raisedHand: false } }
                ).catch(() => {})
            } else if (msg.type === 'intro-sub') {
                const payload = { warmWelcome: !!msg.warmWelcome, processExplained: !!msg.processExplained, backgroundExplained: !!msg.backgroundExplained, valuesExplained: !!msg.valuesExplained }
                mem.cache.introSub = payload
                rssSend(mem.applicantWs, { type: 'intro-sub', ...payload })
            } else if (msg.type === 'name-preview') {
                mem.cache.namePreview = msg.name ?? ''
                mem.cache.nameStatus = msg.nameStatus ?? 'idle'
                mem.cache.nameOffensive = !!msg.nameOffensive
                mem.cache.nameSimilar = Array.isArray(msg.nameSimilar) ? msg.nameSimilar : []
                rssSend(mem.applicantWs, { type: 'name-preview', name: msg.name ?? '', nameStatus: mem.cache.nameStatus, nameOffensive: mem.cache.nameOffensive, nameSimilar: mem.cache.nameSimilar })
            } else if (msg.type === 'bg-sub') {
                const payload = { ageConfirmed: !!msg.ageConfirmed, regionDiscussed: !!msg.regionDiscussed, armaOwnershipConfirmed: !!msg.armaOwnershipConfirmed, milsimDiscussed: !!msg.milsimDiscussed, unitsDiscussed: !!msg.unitsDiscussed, communityIssuesCompleted: !!msg.communityIssuesCompleted }
                mem.cache.bgSub = payload
                rssSend(mem.applicantWs, { type: 'bg-sub', ...payload })
            } else if (msg.type === 'field-preview') {
                if (!mem.cache.fields) mem.cache.fields = {}
                mem.cache.fields[msg.field] = msg.value ?? ''
                rssSend(mem.applicantWs, { type: 'field-preview', field: msg.field, value: msg.value ?? '' })
            } else if (msg.type === 'avail-preview') {
                const payload = { availableNights: msg.availableNights ?? '', opsPerMonth: msg.opsPerMonth ?? '' }
                mem.cache.availPreview = payload
                rssSend(mem.applicantWs, { type: 'avail-preview', ...payload })
            } else if (msg.type === 'roles-preview') {
                const payload = { primaryRole: msg.primaryRole ?? '', additionalRoles: Array.isArray(msg.additionalRoles) ? msg.additionalRoles : [], departmentInterest: Array.isArray(msg.departmentInterest) ? msg.departmentInterest : [] }
                mem.cache.rolesPreview = payload
                rssSend(mem.applicantWs, { type: 'roles-preview', ...payload })
            } else if (msg.type === 'rules-question') {
                mem.cache.rulesQuestionIndex = typeof msg.questionIndex === 'number' ? msg.questionIndex : 0
                rssSend(mem.applicantWs, { type: 'rules-question', questionIndex: mem.cache.rulesQuestionIndex })
            } else if (msg.type === 'orbat-highlight') {
                mem.cache.orbatHighlight = msg.platoon ?? null
                rssSend(mem.applicantWs, { type: 'orbat-highlight', platoon: msg.platoon ?? null })
            } else if (msg.type === 'orbat-subview') {
                mem.cache.orbatSubView = msg.subView ?? 'main'
                rssSend(mem.applicantWs, { type: 'orbat-subview', subView: msg.subView ?? 'main' })
            } else if (msg.type === 'recruiter-cursor') {
                // Forward recruiter's cursor position to applicant (only on step 9 / BCT calendar)
                rssSend(mem.applicantWs, { type: 'recruiter-cursor', x: msg.x, y: msg.y })
            } else if (msg.type === 'bct-quiz-mode') {
                mem.cache.bctQuizMode = !!msg.isQuiz
                rssSend(mem.applicantWs, { type: 'bct-quiz-mode', isQuiz: mem.cache.bctQuizMode })
            } else if (msg.type === 'bct-slot-added' && msg.slot) {
                if (!mem.cache.bctSlots) mem.cache.bctSlots = []
                // Replace existing slot for same date or append
                const idx = mem.cache.bctSlots.findIndex(s => s.id === msg.slot.id || s.date === msg.slot.date)
                if (idx >= 0) mem.cache.bctSlots[idx] = msg.slot
                else mem.cache.bctSlots.push(msg.slot)
                rssSend(mem.applicantWs, { type: 'bct-slots', slots: mem.cache.bctSlots })
            } else if (msg.type === 'ts-link-status') {
                mem.cache.tsLinkStatus = msg.status ?? 'idle'
                rssSend(mem.applicantWs, { type: 'ts-link-status', status: msg.status ?? 'idle' })
            } else if (msg.type === 'ping') {
                rssSend(ws, { type: 'pong' })
            }
        })

        ws.on('close', () => {
            console.log(`[recruit-session] recruiter disconnected  session=${sessionId}`)
            mem.recruiterWs = null
            rssSend(mem.applicantWs, { type: 'recruiter-disconnected' })
        })

    } else if (role === 'applicant') {
        // Close any existing applicant connection
        if (mem.applicantWs && mem.applicantWs.readyState === 1) mem.applicantWs.close()
        mem.applicantWs = ws
        console.log(`[recruit-session] applicant connected   session=${sessionId}`)

        // Notify recruiter
        rssSend(mem.recruiterWs, { type: 'applicant-connected' })

        // Send full state
        rssSend(ws, {
            type: 'state',
            step: mem.step,
            raisedHand: mem.raisedHand,
            recruiterConnected: mem.recruiterWs?.readyState === 1,
        })

        // Replay cached live preview so applicant sees current state immediately
        const c = mem.cache
        if (c.namePreview !== undefined) rssSend(ws, { type: 'name-preview', name: c.namePreview, nameStatus: c.nameStatus ?? 'idle', nameOffensive: !!c.nameOffensive, nameSimilar: c.nameSimilar ?? [] })
        if (c.introSub) rssSend(ws, { type: 'intro-sub', ...c.introSub })
        if (c.bgSub) rssSend(ws, { type: 'bg-sub', ...c.bgSub })
        if (c.fields) {
            for (const [field, value] of Object.entries(c.fields)) {
                rssSend(ws, { type: 'field-preview', field, value })
            }
        }
        if (c.availPreview) rssSend(ws, { type: 'avail-preview', ...c.availPreview })
        if (c.rolesPreview) rssSend(ws, { type: 'roles-preview', ...c.rolesPreview })
        if (c.rulesQuestionIndex !== undefined) rssSend(ws, { type: 'rules-question', questionIndex: c.rulesQuestionIndex })
        if (c.orbatHighlight !== undefined) rssSend(ws, { type: 'orbat-highlight', platoon: c.orbatHighlight })
        if (c.orbatSubView !== undefined) rssSend(ws, { type: 'orbat-subview', subView: c.orbatSubView })
        if (c.bctSlots?.length) rssSend(ws, { type: 'bct-slots', slots: c.bctSlots })
        if (c.bctQuizMode !== undefined) rssSend(ws, { type: 'bct-quiz-mode', isQuiz: c.bctQuizMode })
        if (c.tsLinkStatus) rssSend(ws, { type: 'ts-link-status', status: c.tsLinkStatus })

        ws.on('message', (raw) => {
            let msg
            try { msg = JSON.parse(raw) } catch { return }

            if (msg.type === 'raise-hand') {
                mem.raisedHand = !!msg.value
                rssSend(mem.recruiterWs, { type: 'raised-hand', value: mem.raisedHand })
                db.collection('recruit_sessions').updateOne(
                    { sessionId },
                    { $set: { raisedHand: mem.raisedHand } }
                ).catch(() => {})
            } else if (msg.type === 'active') {
                mem.applicantLastActive = Date.now()
                rssSend(mem.recruiterWs, { type: 'applicant-active', lastActive: mem.applicantLastActive })
            } else if (msg.type === 'cursor') {
                mem.applicantCursor = { x: msg.x, y: msg.y }
                rssSend(mem.recruiterWs, { type: 'cursor', x: msg.x, y: msg.y })
            } else if (msg.type === 'rules-answer') {
                if (!mem.cache.rulesAnswers) mem.cache.rulesAnswers = {}
                mem.cache.rulesAnswers[msg.questionIndex] = !!msg.answer
                rssSend(mem.recruiterWs, { type: 'rules-answer', questionIndex: msg.questionIndex, answer: !!msg.answer })
                rssSend(ws, { type: 'rules-answer-ack', questionIndex: msg.questionIndex })
            } else if (msg.type === 'ts-link-request') {
                mem.cache.tsLinkStatus = 'pending'
                rssSend(mem.recruiterWs, { type: 'ts-link-request' })
                rssSend(ws, { type: 'ts-link-status', status: 'pending' })
            } else if (msg.type === 'ping') {
                rssSend(ws, { type: 'pong' })
            }
        })

        ws.on('close', () => {
            console.log(`[recruit-session] applicant disconnected session=${sessionId}`)
            mem.applicantWs = null
            mem.applicantCursor = null
            rssSend(mem.recruiterWs, { type: 'applicant-disconnected', lastActive: mem.applicantLastActive })
        })

    } else {
        ws.close(1008, 'Invalid role')
    }
})

// ── Next.js ───────────────────────────────────────────────────────────────────

const app    = next({ dev, port })
const handle = app.getRequestHandler()
await app.prepare()

// ── HTTP server ───────────────────────────────────────────────────────────────

const httpServer = createServer((req, res) => {
    const deregister = registerInFlight(`${req.method} ${req.url.split('?')[0]}`)
    let cleaned = false
    const cleanup = () => { if (!cleaned) { cleaned = true; deregister() } }
    res.on('finish', cleanup)
    res.on('close', cleanup)
    handle(req, res, parse(req.url, true))
})

httpServer.on('upgrade', (request, socket, head) => {
    const { pathname, query } = parse(request.url, true)
    // The recruit follow-along socket rides on /collab with ?recruit-session=1:
    // the reverse proxy in front of live upgrades only that exact path. The
    // direct paths stay for setups that forward them.
    const recruit = (pathname === '/collab' && query['recruit-session'] === '1')
        || pathname === '/recruit-session' || pathname === '/collab/recruit-session'
    if (recruit) {
        recruitSessionWss.handleUpgrade(request, socket, head, (ws) => {
            recruitSessionWss.emit('connection', ws, request)
        })
    } else if (pathname === '/collab') {
        wss.handleUpgrade(request, socket, head, (ws) => {
            wss.emit('connection', ws, request)
        })
    }
    // Other paths (e.g. /_next/webpack-hmr) are handled by Next.js itself
})

// ── Storage directory initialisation ─────────────────────────────────────────
// Creates the structured storage/ tree on startup if any folder is missing.

;['j1','j2','j3','j4','j5','j6','j7','hq','all','members'].forEach(d =>
    mkdirSync(resolve(`../../storage/${d}`), { recursive: true })
)

// ── Operation image cleanup ───────────────────────────────────────────────────

const UPLOADS_DIR = resolve('../../storage/uploads/operations')
const IMAGE_URL_PREFIX = '/api/operations/image'

function urlToFilename(src) {
    try {
        const url = new URL(src, 'http://localhost')
        if (!url.pathname.startsWith(IMAGE_URL_PREFIX)) return null
        const id = url.searchParams.get('id')
        const ext = url.searchParams.get('ext') || 'jpg'
        if (!id) return null
        return `${id}.${ext}`
    } catch { return null }
}

function collectImageSrcs(node, out) {
    if (!node || typeof node !== 'object') return
    if (node.type === 'image' && typeof node.attrs?.src === 'string') out.add(node.attrs.src)
    if (Array.isArray(node.content)) node.content.forEach(c => collectImageSrcs(c, out))
}

async function cleanupOperationImages() {
    const referencedFiles = new Set()
    const ops = await operations.find({}).toArray()

    for (const op of ops) {
        if (op.coverImage) {
            const f = urlToFilename(op.coverImage)
            if (f) referencedFiles.add(f)
        }
        for (const section of (op.sections ?? [])) {
            const srcs = new Set()
            collectImageSrcs(section.content, srcs)
            srcs.forEach(src => { const f = urlToFilename(src); if (f) referencedFiles.add(f) })
        }
        for (const pageSections of Object.values(op.extraPageSections ?? {})) {
            for (const section of pageSections) {
                const srcs = new Set()
                collectImageSrcs(section.content, srcs)
                srcs.forEach(src => { const f = urlToFilename(src); if (f) referencedFiles.add(f) })
            }
        }
        if (op.content) {
            const srcs = new Set()
            collectImageSrcs(op.content, srcs)
            srcs.forEach(src => { const f = urlToFilename(src); if (f) referencedFiles.add(f) })
        }
    }

    if (!existsSync(UPLOADS_DIR)) return
    const diskFiles = readdirSync(UPLOADS_DIR)
    const TWO_HOURS = 2 * 60 * 60 * 1000
    let deleted = 0
    for (const file of diskFiles) {
        if (!referencedFiles.has(file)) {
            const { mtimeMs } = statSync(join(UPLOADS_DIR, file))
            if (Date.now() - mtimeMs > TWO_HOURS) {
                unlinkSync(join(UPLOADS_DIR, file))
                deleted++
            }
        }
    }

    if (deleted > 0) {
        console.log(`[image-cleanup] Removed ${deleted} orphaned image(s). ${referencedFiles.size} in use across ${ops.length} operation(s).`)
    } else {
        console.log(`[image-cleanup] No orphaned images. ${referencedFiles.size} in use across ${ops.length} operation(s).`)
    }
}

function runImageCleanup() {
    return trackJob('cron:image-cleanup', () => cleanupOperationImages())
        .catch(e => console.error('[image-cleanup] Error:', e.message))
}

startEventLoopWatchdog()

runImageCleanup()
setInterval(runImageCleanup, 60 * 60 * 1000)

httpServer.listen(port, '0.0.0.0', () => {
    console.log(`> Next.js ready on http://0.0.0.0:${port}`)
    console.log(`> Collab WebSocket on ws://0.0.0.0:${port}/collab`)

    // Anything left mid-transcode by a restart is either redone or handed to a
    // reviewer — see lib/gallery/queue.ts. Failure here is not fatal: it means
    // a handful of submissions wait for the next restart, not that the site is
    // down.
    fetch(`http://127.0.0.1:${port}/api/gallery/internal/sweep`, { method: 'POST', headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
        .then(res => {
            if (!res.ok) {
                console.error(`[gallery] sweep HTTP ${res.status} — check CRON_SECRET`)
                return null
            }
            return res.json()
        })
        .then(data => { if (data?.swept) console.log(`[gallery] swept ${data.swept} interrupted upload(s)`) })
        .catch(err => console.warn('[gallery] startup sweep failed:', err.message))
})

// ── Calendar reminders cron (every 1 minute) ─────────────────────────────────

async function triggerCalendarRemindersCron() {
    await trackJob('cron:calendar-reminders', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/calendar-reminders`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/calendar-reminders] HTTP ${res.status} — check CRON_SECRET`)
                return
            }
            const data = await res.json()
            console.log(`[cron/calendar-reminders] tick — fired=${data.fired ?? 0}`)
        } catch (e) {
            console.error('[cron/calendar-reminders] Error:', e.message)
        }
    })
}

setInterval(triggerCalendarRemindersCron, 60 * 1000)
triggerCalendarRemindersCron()

// ── Task reminders / overdue / escalation cron (every 1 minute) ──────────────

async function triggerTaskRemindersCron() {
    await trackJob('cron:task-reminders', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/task-reminders`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/task-reminders] HTTP ${res.status} — check CRON_SECRET`)
                return
            }
            const data = await res.json()
            const { remindersFired, overdueFired, escalationsFired } = data
            if (remindersFired + overdueFired + escalationsFired > 0) {
                console.log(`[cron/task-reminders] tick — reminders=${remindersFired} overdue=${overdueFired} escalations=${escalationsFired}`)
            }
        } catch (e) {
            console.error('[cron/task-reminders] Error:', e.message)
        }
    })
}

setInterval(triggerTaskRemindersCron, 60 * 1000)
triggerTaskRemindersCron()

// ── Selection countdown post (every 5 minutes) ───────────────────────────────
// Row 212: keeps the Want to Join channel's "next Selection" post current.
// Does nothing while J3 has it switched off.

async function triggerSelectionCountdownCron() {
    await trackJob('cron:selection-countdown', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/selection-countdown`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/selection-countdown] HTTP ${res.status} — check CRON_SECRET`)
                return
            }
            const data = await res.json()
            if (data.result === 'post' || data.result === 'edit' || data.result === 'failed') {
                console.log(`[cron/selection-countdown] tick — ${data.result}`)
            }
        } catch (e) {
            console.error('[cron/selection-countdown] Error:', e.message)
        }
    })
}

setInterval(triggerSelectionCountdownCron, 5 * 60 * 1000)
triggerSelectionCountdownCron()

// ── Award postage cron (every 5 minutes) ─────────────────────────────────────
// Row 384: carries unsent awards into the new month and sends the physical
// awards preference DMs that are due (first ask, then every two weeks).

async function triggerAwardPostageCron() {
    await trackJob('cron:award-postage', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/award-postage`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/award-postage] HTTP ${res.status} — check CRON_SECRET`)
                return
            }
            const data = await res.json()
            if (data.sent || data.failed) console.log(`[cron/award-postage] tick — ${data.sent} DM(s) sent, ${data.failed} failed`)
        } catch (e) {
            console.error('[cron/award-postage] error:', e)
        }
    })
}

setInterval(triggerAwardPostageCron, 5 * 60 * 1000)
triggerAwardPostageCron()

// ── Operations cron (every 1 minute) ─────────────────────────────────────────

async function triggerOperationsCron() {
    await trackJob('cron:operations', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/operations`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/operations] HTTP ${res.status} — check CRON_SECRET`)
                return
            }
            const data = await res.json()
            const { rsvpOpened, rsvpClosed, activatedOps, confirmationOpened, confirmationClosed } = data
            const summary = `rsvpOpened=${rsvpOpened} rsvpClosed=${rsvpClosed} activatedOps=${activatedOps} confirmationOpened=${confirmationOpened} confirmationClosed=${confirmationClosed}`
            console.log(`[cron/operations] tick — ${summary}`)
        } catch (e) {
            console.error('[cron/operations] Error:', e.message)
        }
    })
}

setInterval(triggerOperationsCron, 60 * 1000)
triggerOperationsCron()

// ── Dev check escalation cron (every 1 hour) ─────────────────────────────────

async function triggerDevCheckEscalationCron() {
    await trackJob('cron:dev-check-escalation', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/dev-check-escalation`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/dev-check-escalation] HTTP ${res.status} — check CRON_SECRET`)
                return
            }
            const data = await res.json()
            if (data.escalated > 0 || data.errors > 0) {
                console.log(`[cron/dev-check-escalation] tick — escalated=${data.escalated} errors=${data.errors}`)
            }
        } catch (e) {
            console.error('[cron/dev-check-escalation] Error:', e.message)
        }
    })
}

setInterval(triggerDevCheckEscalationCron, 60 * 60 * 1000)
triggerDevCheckEscalationCron()

// ── Training doc acknowledgement reminders (every 6 hours) ───────────────────

async function triggerTrainingDocRemindersCron() {
    await trackJob('cron:training-doc-reminders', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/training-doc-reminders`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/training-doc-reminders] HTTP ${res.status}`)
                return
            }
            const data = await res.json()
            if (data.reminded > 0) console.log(`[cron/training-doc-reminders] tick — reminded=${data.reminded}`)
        } catch (e) {
            console.error('[cron/training-doc-reminders] Error:', e.message)
        }
    })
}

setInterval(triggerTrainingDocRemindersCron, 6 * 60 * 60 * 1000)
triggerTrainingDocRemindersCron()

// ── Recruitment break auto-activate cron (daily at 3am) ──────────────────────
// Row 391: flips `active` on/off when autoActivate is enabled and today
// crosses startDate/endDate. Runs at the same 3am window as the TS snapshot
// so it picks up the current date reliably.

async function triggerRecruitmentBreakCron() {
    await trackJob('cron:recruitment-break', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/recruitment-break`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/recruitment-break] HTTP ${res.status}`)
                return
            }
            const data = await res.json()
            if (data.changed) console.log(`[cron/recruitment-break] tick — action=${data.action} today=${data.today}`)
        } catch (e) {
            console.error('[cron/recruitment-break] Error:', e.message)
        }
    })
}

// msUntilNext3am is still used by the TeamSpeak daily snapshot scheduler below.
function msUntilNext3am() {
    const now = new Date()
    const next = new Date(now)
    next.setHours(3, 0, 0, 0)
    if (next <= now) next.setDate(next.getDate() + 1)
    return next.getTime() - now.getTime()
}

// ── Backup scheduler (hourly) ─────────────────────────────────────────────────

async function triggerScheduledBackup() {
    await trackJob('cron:backups', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/backups`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            const data = await res.json()
            console.log('[backups] Scheduled backup triggered:', data)
        } catch (e) {
            console.error('[backups] Scheduled backup error:', e.message)
        }
    })
}

triggerScheduledBackup()
setInterval(triggerScheduledBackup, 60 * 60 * 1000)
console.log('[backups] Auto-backup check runs hourly')

// ── TeamSpeak daily snapshot (every 24h at 3am) ───────────────────────────────

async function triggerTsSnapshot() {
    await trackJob('cron:teamspeak-snapshots', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/teamspeak-snapshots`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            const data = await res.json()
            console.log('[teamspeak-snapshots] Daily snapshot triggered:', data)
        } catch (e) {
            console.error('[teamspeak-snapshots] Error:', e.message)
        }
    })
}

setTimeout(() => {
    triggerTsSnapshot()
    setInterval(triggerTsSnapshot, 24 * 60 * 60 * 1000)
}, msUntilNext3am())

// Run recruitment break auto-activate at the same 3am window
setTimeout(() => {
    triggerRecruitmentBreakCron()
    setInterval(triggerRecruitmentBreakCron, 24 * 60 * 60 * 1000)
}, msUntilNext3am())

// ── Workshop metadata sync (daily at 4am) ─────────────────────────────────────
// Row 344/345: refreshes thumbnails and author names for all J2 mods and
// compositions that have a workshopId recorded.

function msUntilNext4am() {
    const now = new Date()
    const next = new Date(now)
    next.setHours(4, 0, 0, 0)
    if (next <= now) next.setDate(next.getDate() + 1)
    return next.getTime() - now.getTime()
}

async function triggerWorkshopSync() {
    await trackJob('cron:workshop-sync', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/workshop-sync`, { method: 'POST', headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            if (!res.ok) {
                console.error(`[cron/workshop-sync] HTTP ${res.status}`)
                return
            }
            const data = await res.json()
            console.log(`[cron/workshop-sync] tick — updated=${data.updated ?? 0}`)
        } catch (e) {
            console.error('[cron/workshop-sync] Error:', e.message)
        }
    })
}

setTimeout(() => {
    triggerWorkshopSync()
    setInterval(triggerWorkshopSync, 24 * 60 * 60 * 1000)
}, msUntilNext4am())

// ── TeamSpeak offline client cache (refresh every 15 min) ────────────────────

async function triggerTsCacheRefresh() {
    await trackJob('cron:teamspeak-cache', async () => {
        try {
            const res = await fetch(`http://localhost:${port}/api/cron/teamspeak-cache`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })
            const data = await res.json()
            console.log('[teamspeak-cache] Refresh triggered:', data)
        } catch (e) {
            console.error('[teamspeak-cache] Error:', e.message)
        }
    })
}

setInterval(triggerTsCacheRefresh, 15 * 60 * 1000)
triggerTsCacheRefresh()

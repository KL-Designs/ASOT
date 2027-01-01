/**
 * Row 316: Operation document version history — snapshot list and manual creation.
 *
 * GET  /api/operations/[id]/snapshots?pageId=main
 *   List snapshots for a page. Returns newest-first. Requires operations.edit.
 *
 * POST /api/operations/[id]/snapshots
 *   Body: { pageId, label?, state }  where `state` is base64-encoded Y.js update (V2).
 *   Creates a manual snapshot. Requires operations.edit.
 */

import { NextRequest, NextResponse } from 'next/server'
import { ObjectId, Binary } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import { can } from '@/lib/operations/permissions'

type Params = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Params) {
    const { id } = await params

    let me: Awaited<ReturnType<typeof client.fetchMe>>
    try {
        me = await client.fetchMe()
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const allowed = await can(me, 'orders.view')
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const pageId = req.nextUrl.searchParams.get('pageId') ?? 'main'

    const snapshots = await Db.operationDocSnapshots
        .find({ operationId: id, pageId })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray()

    return NextResponse.json({
        snapshots: snapshots.map(s => ({
            _id: s._id.toHexString(),
            operationId: s.operationId,
            pageId: s.pageId,
            createdAt: s.createdAt,
            createdBy: s.createdBy,
            createdByName: s.createdByName,
            label: s.label ?? null,
            autoSave: s.autoSave,
            // State is not returned in the list — only on the restore endpoint
        })),
    })
}

export async function POST(req: NextRequest, { params }: Params) {
    const { id } = await params

    let me: Awaited<ReturnType<typeof client.fetchMe>>
    try {
        me = await client.fetchMe()
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const allowed = await can(me, 'orders.write')
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    let body: { pageId?: string; label?: string; state?: string }
    try {
        body = await req.json()
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const pageId = body.pageId ?? 'main'
    const label = body.label?.trim() || undefined
    const stateB64 = body.state

    if (!stateB64) {
        return NextResponse.json({ error: 'state is required' }, { status: 400 })
    }

    let stateBuffer: Buffer
    try {
        stateBuffer = Buffer.from(stateB64, 'base64')
    } catch {
        return NextResponse.json({ error: 'Invalid state encoding' }, { status: 400 })
    }

    // Verify the operation exists
    const op = await Db.operations.findOne(
        { _id: new ObjectId(id) },
        { projection: { _id: 1 } }
    )
    if (!op) return NextResponse.json({ error: 'Operation not found' }, { status: 404 })

    const userName = me.guild?.displayName || me.globalName || me.username || 'Unknown'

    const result = await Db.operationDocSnapshots.insertOne({
        _id: new ObjectId(),
        operationId: id,
        pageId,
        state: new Binary(stateBuffer),
        createdAt: new Date(),
        createdBy: me._id?.toString() ?? '',
        createdByName: userName,
        label,
        autoSave: false,
    })

    return NextResponse.json({
        _id: result.insertedId.toHexString(),
        operationId: id,
        pageId,
        createdAt: new Date(),
        createdBy: me._id?.toString() ?? '',
        createdByName: userName,
        label: label ?? null,
        autoSave: false,
    })
}

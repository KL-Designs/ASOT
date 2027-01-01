/**
 * Row 316: Operation document version history — restore a snapshot.
 *
 * POST /api/operations/[id]/snapshots/[snapshotId]/restore
 *   Returns the snapshot's Y.js state as base64 for the client to apply.
 *   The client calls Y.applyUpdateV2(ydoc, buffer) which overwrites the
 *   current document state through the Hocuspocus sync channel.
 *   Requires operations.edit.
 */

import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import { can } from '@/lib/operations/permissions'

type Params = { params: Promise<{ id: string; snapshotId: string }> }

export async function POST(req: NextRequest, { params }: Params) {
    const { id, snapshotId } = await params

    let me: Awaited<ReturnType<typeof client.fetchMe>>
    try {
        me = await client.fetchMe()
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const allowed = await can(me, 'orders.write')
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    let snapshotOid: ObjectId
    try {
        snapshotOid = new ObjectId(snapshotId)
    } catch {
        return NextResponse.json({ error: 'Invalid snapshot ID' }, { status: 400 })
    }

    const snapshot = await Db.operationDocSnapshots.findOne({
        _id: snapshotOid,
        operationId: id,
    })

    if (!snapshot) {
        return NextResponse.json({ error: 'Snapshot not found' }, { status: 404 })
    }

    // Return the Y.js state as base64 for the client to apply via Y.applyUpdateV2.
    // Binary.buffer is a Uint8Array at the TS level (Buffer at runtime).
    const stateB64 = Buffer.from(snapshot.state.buffer).toString('base64')

    return NextResponse.json({
        state: stateB64,
        snapshot: {
            _id: snapshot._id.toHexString(),
            createdAt: snapshot.createdAt,
            createdByName: snapshot.createdByName,
            label: snapshot.label ?? null,
            autoSave: snapshot.autoSave,
        },
    })
}

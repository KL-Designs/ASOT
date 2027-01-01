/**
 * Row 316: Operation document version history — single snapshot management.
 *
 * DELETE /api/operations/[id]/snapshots/[snapshotId]
 *   Delete a snapshot. Requires operations.edit (J4 admin only in practice).
 */

import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import { can } from '@/lib/operations/permissions'

type Params = { params: Promise<{ id: string; snapshotId: string }> }

export async function DELETE(req: NextRequest, { params }: Params) {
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

    const result = await Db.operationDocSnapshots.deleteOne({
        _id: snapshotOid,
        operationId: id,
    })

    if (result.deletedCount === 0) {
        return NextResponse.json({ error: 'Snapshot not found' }, { status: 404 })
    }

    return NextResponse.json({ ok: true })
}

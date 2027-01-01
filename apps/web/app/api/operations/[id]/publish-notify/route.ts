import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import { createNotification } from '@/lib/notifications'
import { can } from '@/lib/operations/permissions'

/**
 * POST /api/operations/[id]/publish-notify
 *
 * Called after a successful publish to fan out a notification to RSVP'd members.
 * Accepts { silent: boolean }. When silent is true, returns 200 immediately without
 * sending any notifications — the choice is recorded in the caller, not here.
 *
 * The Yjs document is not accessible from the server, so `pageId` is accepted
 * as an optional reference but is not used to resolve page content.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params

    let me: Awaited<ReturnType<typeof client.fetchMe>>
    try {
        me = await client.fetchMe()
        if (!(await can(me, 'orders.write'))) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }
    } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!ObjectId.isValid(id)) {
        return NextResponse.json({ error: 'Invalid operation ID' }, { status: 400 })
    }

    const body = await req.json().catch(() => ({})) as { silent?: boolean; pageId?: string }
    const silent = body.silent === true

    if (silent) {
        return NextResponse.json({ ok: true, notified: 0 })
    }

    const oid = new ObjectId(id)

    const op = await Db.operations.findOne(
        { _id: oid },
        { projection: { title: 1, status: 1 } }
    )
    if (!op) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // Gather RSVP'd members from the attendance record
    const attendance = await Db.operationAttendance.findOne(
        { operationId: oid },
        { projection: { records: 1 } }
    )

    const records = attendance?.records ?? []
    // Notify members who are attending or have not responded (null rsvp is still a member on the roster)
    const userIds = [...new Set(
        records
            .filter(r => r.rsvp !== 'not_attending')
            .map(r => r.userId)
    )]

    if (userIds.length === 0) {
        return NextResponse.json({ ok: true, notified: 0 })
    }

    const opTitle: string = op.title ?? 'Unknown Operation'
    const actionUrl = `/operations/${id}`

    // Fan out notifications — find users by Discord id
    const users = await Db.users
        .find({ id: { $in: userIds }, discharged: { $exists: false } })
        .project<{ _id: string }>({ _id: 1 })
        .toArray()

    await Promise.all(
        users.map(u =>
            createNotification({
                userId: u._id.toString(),
                type: 'system',
                title: `Orders published: ${opTitle}`,
                body: `The operation orders for "${opTitle}" have been published and are ready for review.`,
                actionUrl,
                relatedId: id,
            })
        )
    )

    return NextResponse.json({ ok: true, notified: users.length })
}

import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import Db from '@/lib/mongo'
import client from '@/lib/discord'
import { createNotification } from '@/lib/notifications'

type Params = { params: Promise<{ id: string }> }

/**
 * GET /api/operations/[id]/lead-zeus-ack
 *
 * Returns the current lead zeus acknowledgement status for this operation.
 * Used by the UI to show the pending ack banner to the designated Lead Zeus.
 */
export async function GET(_req: NextRequest, { params }: Params) {
    const { id } = await params

    let me: Awaited<ReturnType<typeof client.fetchMe>> | null = null
    try { me = await client.fetchMe() } catch { /* public — just return the doc */ }

    let operationId: ObjectId
    try { operationId = new ObjectId(id) } catch {
        return NextResponse.json({ error: 'Invalid operation id' }, { status: 400 })
    }

    const att = await Db.operationAttendance.findOne(
        { operationId },
        { projection: { leadZeus: 1, leadZeusName: 1, leadZeusAck: 1 } }
    )
    if (!att) return NextResponse.json({ leadZeus: null, leadZeusName: null, ack: null })

    return NextResponse.json({
        leadZeus: att.leadZeus ?? null,
        leadZeusName: att.leadZeusName ?? null,
        ack: (att as any).leadZeusAck ?? null,
        isLeadZeus: me ? att.leadZeus === me.id : false,
    })
}

/**
 * POST /api/operations/[id]/lead-zeus-ack
 * Body: { action: 'acknowledge' | 'decline', message?: string }
 *
 * Row 297: The nominated Lead Zeus acknowledges or declines their designation.
 * - Stores the response on the attendance document.
 * - Notifies whoever nominated them (leadZeusNominatedBy field).
 */
export async function POST(req: NextRequest, { params }: Params) {
    const { id } = await params

    let me: Awaited<ReturnType<typeof client.fetchMe>>
    try {
        me = await client.fetchMe()
    } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let body: { action: 'acknowledge' | 'decline'; message?: string }
    try { body = await req.json() } catch {
        return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
    }

    if (body.action !== 'acknowledge' && body.action !== 'decline') {
        return NextResponse.json({ error: 'action must be "acknowledge" or "decline"' }, { status: 400 })
    }

    let operationId: ObjectId
    try { operationId = new ObjectId(id) } catch {
        return NextResponse.json({ error: 'Invalid operation id' }, { status: 400 })
    }

    const att = await Db.operationAttendance.findOne({ operationId })
    if (!att) return NextResponse.json({ error: 'Attendance doc not found' }, { status: 404 })

    // Only the nominated Lead Zeus can respond
    if (att.leadZeus !== me.id) {
        return NextResponse.json({ error: 'Forbidden — you are not the designated Lead Zeus' }, { status: 403 })
    }

    const now = new Date()
    const ackDoc = {
        action: body.action,
        message: body.message?.trim() || undefined,
        respondedAt: now,
    }

    await Db.operationAttendance.updateOne(
        { _id: att._id },
        { $set: { leadZeusAck: ackDoc } } as never
    )

    // Notify whoever nominated them
    try {
        const op = await Db.operations.findOne({ _id: operationId }, { projection: { title: 1 } })
        const opTitle = op?.title ?? 'the upcoming operation'
        const nominatorId = (att as any).leadZeusNominatedBy as string | undefined
        const myName = (me as any).guild?.nickname || (me as any).guild?.displayName
            || (me as any).globalName || (me as any).username || 'Lead Zeus'

        if (nominatorId && nominatorId !== me.id) {
            const notifType = body.action === 'acknowledge' ? 'lead_zeus_acknowledged' : 'lead_zeus_declined'
            const notifTitle = body.action === 'acknowledge'
                ? `Lead Zeus acknowledged — ${opTitle}`
                : `Lead Zeus declined — ${opTitle}`
            const notifBody = body.action === 'acknowledge'
                ? `${myName} has acknowledged their Lead Zeus designation for ${opTitle}.`
                : `${myName} has declined their Lead Zeus designation for ${opTitle}${body.message ? `: "${body.message}"` : '.'}`

            await createNotification({
                userId: nominatorId,
                type: notifType,
                title: notifTitle,
                body: notifBody,
                actionUrl: `/operations/${id}/edit?tab=attendance`,
                relatedId: id,
            })
        }
    } catch (err) {
        console.error('[lead-zeus-ack] Failed to send notification', err)
    }

    return NextResponse.json({ ok: true, ack: ackDoc })
}

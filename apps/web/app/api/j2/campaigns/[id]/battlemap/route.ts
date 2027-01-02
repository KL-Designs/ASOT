import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import PERMISSIONS from '@/lib/permissions'

type Params = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        const snapshots = await Db.j2BattleMapSnapshots
            .find({ campaignId: id })
            .sort({ createdAt: -1 })
            .toArray()

        return NextResponse.json({ snapshots })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/battlemap GET]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function POST(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        const body = await req.json() as Partial<{
            _id: string
            label: string
            operationId: string
            weekNumber: number
            situationNote: string
            markers: J2BattleMapMarker[]
            createdById: string
            createdByName: string
        }>

        const now = new Date()

        if (body._id) {
            if (!ObjectId.isValid(body._id)) return NextResponse.json({ error: 'Invalid snapshot id' }, { status: 400 })

            const existing = await Db.j2BattleMapSnapshots.findOne({ _id: new ObjectId(body._id), campaignId: id })
            if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

            const update: Partial<J2BattleMapSnapshot> = { updatedAt: now }
            if (body.label !== undefined) update.label = body.label
            if (body.situationNote !== undefined) update.situationNote = body.situationNote
            if (body.markers !== undefined) update.markers = body.markers
            if (body.operationId !== undefined) update.operationId = body.operationId
            if (body.weekNumber !== undefined) update.weekNumber = body.weekNumber

            await Db.j2BattleMapSnapshots.updateOne({ _id: new ObjectId(body._id) }, { $set: update })

            const updated = await Db.j2BattleMapSnapshots.findOne({ _id: new ObjectId(body._id) })
            return NextResponse.json({ ok: true, snapshot: updated })
        }

        if (!body.label?.trim()) return NextResponse.json({ error: 'label is required' }, { status: 400 })
        if (!body.createdById) return NextResponse.json({ error: 'createdById is required' }, { status: 400 })

        const doc: Omit<J2BattleMapSnapshot, '_id'> = {
            campaignId: id,
            label: body.label.trim(),
            markers: body.markers ?? [],
            createdById: body.createdById,
            createdByName: body.createdByName ?? body.createdById,
            createdAt: now,
            updatedAt: now,
        }
        if (body.operationId) doc.operationId = body.operationId
        if (body.weekNumber !== undefined) doc.weekNumber = body.weekNumber
        if (body.situationNote) doc.situationNote = body.situationNote

        const result = await Db.j2BattleMapSnapshots.insertOne(doc as J2BattleMapSnapshot)
        const snapshot = await Db.j2BattleMapSnapshots.findOne({ _id: result.insertedId })

        return NextResponse.json({ ok: true, snapshot })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/battlemap POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function DELETE(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        const url = new URL(req.url)
        const snapshotId = url.searchParams.get('snapshotId')
        if (!snapshotId || !ObjectId.isValid(snapshotId)) return NextResponse.json({ error: 'Invalid snapshotId' }, { status: 400 })

        const existing = await Db.j2BattleMapSnapshots.findOne({ _id: new ObjectId(snapshotId), campaignId: id })
        if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)
        if (existing.createdById !== me.id && !isLead) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        await Db.j2BattleMapSnapshots.deleteOne({ _id: new ObjectId(snapshotId) })

        return NextResponse.json({ ok: true })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/battlemap DELETE]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

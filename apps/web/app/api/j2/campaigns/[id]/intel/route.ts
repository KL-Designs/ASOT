import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import PERMISSIONS from '@/lib/permissions'

type Params = { params: Promise<{ id: string }> }

export async function GET(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const url = new URL(req.url)
        const staffOnly = url.searchParams.get('staffOnly') === 'true'

        const query: Record<string, unknown> = { campaignId: id }
        if (staffOnly) query.isStaffTruth = true

        const entries = await Db.j2CampaignIntel
            .find(query)
            .sort({ createdAt: -1 })
            .toArray()

        return NextResponse.json({ entries })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/intel GET]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function POST(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const campaign = await Db.j2Campaigns.findOne({ _id: new ObjectId(id) })
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const body = await req.json() as Partial<J2CampaignIntel> & { _id?: string }

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)
        const now = new Date()

        if (body._id) {
            if (!ObjectId.isValid(body._id)) return NextResponse.json({ error: 'Invalid entry id' }, { status: 400 })

            const existing = await Db.j2CampaignIntel.findOne({ _id: new ObjectId(body._id), campaignId: id })
            if (!existing) return NextResponse.json({ error: 'Entry not found' }, { status: 404 })

            if (existing.submittedById !== me.id && !isLead) {
                return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
            }

            const allowed = ['entryType', 'title', 'content', 'playerContent', 'classification', 'isStaffTruth', 'confidence', 'status', 'linkedUnitId', 'linkedOperationId', 'tags', 'reviewNotes'] as const
            const update: Partial<J2CampaignIntel> = { updatedAt: now }
            for (const key of allowed) {
                if (key in body) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    (update as any)[key] = (body as any)[key]
                }
            }

            await Db.j2CampaignIntel.updateOne({ _id: new ObjectId(body._id) }, { $set: update })
            return NextResponse.json({ ok: true })
        }

        const required = ['entryType', 'title', 'content', 'classification', 'isStaffTruth', 'confidence'] as const
        for (const key of required) {
            if (body[key] === undefined || body[key] === null) {
                return NextResponse.json({ error: `${key} is required` }, { status: 400 })
            }
        }

        const entry: Omit<J2CampaignIntel, '_id'> = {
            campaignId: id,
            entryType: body.entryType!,
            title: body.title!,
            content: body.content!,
            playerContent: body.playerContent,
            classification: body.classification!,
            isStaffTruth: body.isStaffTruth!,
            confidence: body.confidence!,
            status: 'draft',
            aiGenerated: false,
            linkedUnitId: body.linkedUnitId,
            linkedOperationId: body.linkedOperationId,
            tags: body.tags ?? [],
            submittedById: me.id,
            submittedByName: me.name ?? me.globalName ?? me.id,
            createdAt: now,
            updatedAt: now,
        }

        const result = await Db.j2CampaignIntel.insertOne(entry as J2CampaignIntel)
        return NextResponse.json({ ok: true, id: result.insertedId.toString() })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/intel POST]', err)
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
        const entryId = url.searchParams.get('id')
        if (!entryId || !ObjectId.isValid(entryId)) return NextResponse.json({ error: 'Invalid entry id' }, { status: 400 })

        const existing = await Db.j2CampaignIntel.findOne({ _id: new ObjectId(entryId), campaignId: id })
        if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)
        if (existing.submittedById !== me.id && !isLead) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        await Db.j2CampaignIntel.deleteOne({ _id: new ObjectId(entryId) })
        return NextResponse.json({ ok: true })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/intel DELETE]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

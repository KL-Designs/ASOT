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

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const campaign = await Db.j2Campaigns.findOne({ _id: new ObjectId(id) })
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        return NextResponse.json({ campaign })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id] GET]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function PATCH(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const campaign = await Db.j2Campaigns.findOne({ _id: new ObjectId(id) })
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)
        if (campaign.createdById !== me.id && !isLead) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const body = await req.json() as Partial<{
            title: string
            codename: string
            status: J2Campaign['status']
            branches: J2Campaign['branches']
            wizardStage: number
            wizardComplete: boolean
            decisions: J2WizardDecision[]
            orbatUnits: J2OrbatUnit[]
            prepChecklists: J2MissionPrepChecklist[]
        }>

        const allowed = ['title', 'codename', 'status', 'branches', 'wizardStage', 'wizardComplete', 'decisions', 'orbatUnits', 'prepChecklists'] as const
        const update: Partial<J2Campaign> = { updatedAt: new Date() }
        for (const key of allowed) {
            if (key in body) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                (update as any)[key] = (body as any)[key]
            }
        }

        await Db.j2Campaigns.updateOne({ _id: new ObjectId(id) }, { $set: update })

        return NextResponse.json({ ok: true })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id] PATCH]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function DELETE(_req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const campaign = await Db.j2Campaigns.findOne({ _id: new ObjectId(id) })
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)
        if (campaign.createdById !== me.id && !isLead) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        await Db.j2Campaigns.updateOne(
            { _id: new ObjectId(id) },
            { $set: { status: 'archived', updatedAt: new Date() } }
        )

        return NextResponse.json({ ok: true })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id] DELETE]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import PERMISSIONS from '@/lib/permissions'

export async function GET() {
    try {
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        const isLead = client.hasRoles(me, PERMISSIONS.departmentLeads.j2)

        const filter = isLead ? {} : { createdById: me.id }

        const campaigns = await Db.j2Campaigns
            .find(filter)
            .sort({ updatedAt: -1 })
            .toArray()

        return NextResponse.json({ campaigns })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns GET]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

export async function POST(req: Request) {
    try {
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        const body = await req.json() as {
            title?: string
            codename?: string
            branches?: { id: string; name: string }[]
        }

        if (!body.title || typeof body.title !== 'string') {
            return NextResponse.json({ error: 'title is required' }, { status: 400 })
        }

        const now = new Date()
        const campaign: Omit<J2Campaign, '_id'> = {
            title: body.title.trim(),
            ...(body.codename ? { codename: body.codename.trim() } : {}),
            status: 'planning',
            branches: body.branches ?? [],
            createdById: me.id,
            createdByName: me.name ?? me.globalName ?? me.id,
            createdAt: now,
            updatedAt: now,
            wizardStage: 0,
            wizardComplete: false,
            decisions: [],
            orbatUnits: [],
        }

        const result = await Db.j2Campaigns.insertOne(campaign as J2Campaign)

        return NextResponse.json({ ok: true, id: result.insertedId.toString() })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

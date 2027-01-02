import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import PERMISSIONS from '@/lib/permissions'

type Params = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departmentLeads.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid campaign id' }, { status: 400 })

        const body = await req.json() as { id: string; action: 'approve' | 'reject'; notes?: string }

        if (!body.id || !ObjectId.isValid(body.id)) return NextResponse.json({ error: 'Invalid entry id' }, { status: 400 })
        if (body.action !== 'approve' && body.action !== 'reject') return NextResponse.json({ error: 'action must be approve or reject' }, { status: 400 })

        const existing = await Db.j2CampaignIntel.findOne({ _id: new ObjectId(body.id), campaignId: id })
        if (!existing) return NextResponse.json({ error: 'Entry not found' }, { status: 404 })

        const now = new Date()
        await Db.j2CampaignIntel.updateOne(
            { _id: new ObjectId(body.id) },
            {
                $set: {
                    status: body.action === 'approve' ? 'approved' : 'rejected',
                    reviewedById: me.id,
                    reviewedByName: me.name ?? me.globalName ?? me.id,
                    reviewNotes: body.notes ?? '',
                    updatedAt: now,
                },
            }
        )

        return NextResponse.json({ ok: true })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/intel/review POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

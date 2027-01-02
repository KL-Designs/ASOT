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
        const stageParam = url.searchParams.get('stage')

        const filter: Record<string, unknown> = { campaignId: id }
        if (stageParam !== null) {
            const stage = parseInt(stageParam, 10)
            if (!isNaN(stage)) filter.stage = stage
        }

        const messages = await Db.j2WizardMessages
            .find(filter)
            .sort({ createdAt: 1 })
            .toArray()

        return NextResponse.json({ messages })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/messages GET]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

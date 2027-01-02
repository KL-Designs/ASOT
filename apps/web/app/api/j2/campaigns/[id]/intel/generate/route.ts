import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import PERMISSIONS from '@/lib/permissions'
import { callText } from '@/lib/ai/service'

type Params = { params: Promise<{ id: string }> }

export async function POST(req: Request, { params }: Params) {
    try {
        const { id } = await params
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        if (!client.hasRoles(me, PERMISSIONS.departments.j2)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

        if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

        const campaign = await Db.j2Campaigns.findOne({ _id: new ObjectId(id) })
        if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 })

        const body = await req.json() as { prompt: string; count?: number; entryType?: J2CampaignIntel['entryType'] }

        if (!body.prompt || typeof body.prompt !== 'string') {
            return NextResponse.json({ error: 'prompt is required' }, { status: 400 })
        }

        const count = Math.max(1, Math.min(10, body.count ?? 3))

        const systemPrompt = `You are an ARMA 3 campaign intelligence officer for ASOT milsim. Generate ${count} realistic fictional intel entries for an active campaign. For each entry output JSON with: title, entryType, content (2-4 sentences, realistic mil-int style), classification (one of top_secret/secret/confidential/unclassified), confidence (one of confirmed/probable/possible/speculative), isStaffTruth (true for staff truth, false for player-discoverable), tags (array of strings). Output a JSON array only, no markdown fences.`

        const userMessage = body.entryType
            ? `Campaign: "${campaign.title}"${campaign.codename ? ` (${campaign.codename})` : ''}. Entry type filter: ${body.entryType}. ${body.prompt}`
            : `Campaign: "${campaign.title}"${campaign.codename ? ` (${campaign.codename})` : ''}. ${body.prompt}`

        const result = await callText(
            {
                systemPrompt,
                messages: [{ role: 'user', content: userMessage }],
                maxTokens: 2000,
            },
            {
                userId: me.id,
                userName: me.name ?? me.globalName ?? me.id,
                roles: me.guild?.roles ?? [],
                feature: 'j2.campaign.intel',
                relatedId: id,
            },
        )

        let parsed: Array<{
            title: string
            entryType: J2CampaignIntel['entryType']
            content: string
            classification: J2CampaignIntel['classification']
            confidence: J2CampaignIntel['confidence']
            isStaffTruth: boolean
            tags: string[]
        }>

        try {
            parsed = JSON.parse(result.content)
            if (!Array.isArray(parsed)) throw new Error('Expected array')
        } catch {
            return NextResponse.json({ error: 'AI returned unparseable JSON', raw: result.content }, { status: 502 })
        }

        const now = new Date()
        const userName = me.name ?? me.globalName ?? me.id

        const docs: Omit<J2CampaignIntel, '_id'>[] = parsed.map(p => ({
            campaignId: id,
            entryType: p.entryType ?? body.entryType ?? 'other',
            title: p.title ?? 'Untitled',
            content: p.content ?? '',
            classification: p.classification ?? 'confidential',
            isStaffTruth: typeof p.isStaffTruth === 'boolean' ? p.isStaffTruth : true,
            confidence: p.confidence ?? 'possible',
            status: 'draft' as const,
            aiGenerated: true,
            tags: Array.isArray(p.tags) ? p.tags : [],
            submittedById: me.id,
            submittedByName: userName,
            createdAt: now,
            updatedAt: now,
        }))

        const insertResult = await Db.j2CampaignIntel.insertMany(docs as J2CampaignIntel[])

        const insertedIds = Object.values(insertResult.insertedIds)
        const entries = await Db.j2CampaignIntel
            .find({ _id: { $in: insertedIds } })
            .toArray()

        return NextResponse.json({ entries, count: entries.length })
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/j2/campaigns/[id]/intel/generate POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

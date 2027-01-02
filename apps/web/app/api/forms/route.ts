import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

/** GET /api/forms — list all forms (J4 only) */
export async function GET() {
    let me: User
    try { me = await client.fetchMe() } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const forms = await Db.forms.find({}).sort({ createdAt: -1 }).toArray()
    return NextResponse.json({
        forms: forms.map(f => ({
            ...f,
            _id: f._id.toString(),
            createdAt: f.createdAt.toISOString(),
            updatedAt: f.updatedAt.toISOString(),
            closedAt: f.closedAt?.toISOString() ?? null,
        })),
    })
}

/** POST /api/forms — create a new form (J4 only) */
export async function POST(req: NextRequest) {
    let me: User
    try { me = await client.fetchMe() } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json().catch(() => null)
    if (!body || !body.title?.trim()) {
        return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }

    const now = new Date()
    const doc: Omit<SiteForm, '_id'> = {
        title: body.title.trim(),
        description: body.description?.trim() || undefined,
        pages: body.pages ?? [{ id: 'page_1', questions: [] }],
        createdBy: me.id,
        createdAt: now,
        updatedAt: now,
        open: body.open ?? true,
        resultsPublic: body.resultsPublic ?? false,
        allowAnonymous: body.allowAnonymous ?? false,
        reminders: body.reminders ?? { enabled: false, channels: ['website'], intervalDays: 7, maxReminders: 2 },
        targetAudience: body.targetAudience ?? 'all_members',
        targetRoles: body.targetRoles ?? [],
        responseCount: 0,
        discordMessage: body.discordMessage,
    }

    const result = await Db.forms.insertOne(doc as SiteForm)
    return NextResponse.json({ id: result.insertedId.toString() }, { status: 201 })
}

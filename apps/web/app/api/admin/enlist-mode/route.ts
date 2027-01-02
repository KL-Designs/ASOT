import { NextRequest, NextResponse } from 'next/server'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

// GET /api/admin/enlist-mode — J4 only
export async function GET() {
    const me = await client.fetchMe().catch(() => null)
    if (!me || !client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const doc = await Db.enlistMode.findOne({ _id: 'enlist_mode' }).catch(() => null)
    return NextResponse.json({ mode: doc?.mode ?? 'discord' })
}

// PUT /api/admin/enlist-mode — J4 only
// Body: { mode: 'discord' | 'website' }
export async function PUT(req: NextRequest) {
    const me = await client.fetchMe().catch(() => null)
    if (!me || !client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let body: { mode: 'discord' | 'website' }
    try {
        body = await req.json()
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const { mode } = body
    if (mode !== 'discord' && mode !== 'website') {
        return NextResponse.json({ error: 'mode must be "discord" or "website"' }, { status: 400 })
    }

    await Db.enlistMode.updateOne(
        { _id: 'enlist_mode' },
        { $set: { mode } },
        { upsert: true },
    )

    return NextResponse.json({ ok: true })
}

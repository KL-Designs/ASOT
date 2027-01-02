import { NextRequest, NextResponse } from 'next/server'
import client from '@/lib/discord'
import Db from '@/lib/mongo'
import { getTutorial } from '@/lib/tutorial/registry'

/**
 * GET    /api/me/tutorial-progress?tutorialId={id}
 *   Returns { stepIndex: number } for a tutorial the member has started but not
 *   finished, or null if no saved position exists.
 *
 * POST   /api/me/tutorial-progress
 *   Body: { tutorialId: string; stepIndex: number }
 *   Upserts the member's current step position (fire-and-forget from the client).
 *
 * DELETE /api/me/tutorial-progress?tutorialId={id}
 *   Removes the saved position when the tutorial is completed or reset.
 */

export async function GET(req: NextRequest) {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const tutorialId = req.nextUrl.searchParams.get('tutorialId') ?? ''
    if (!getTutorial(tutorialId)) return NextResponse.json({ error: 'Unknown tutorial' }, { status: 400 })

    const doc = await Db.tutorialStepProgress.findOne({ userId: me.id, tutorialId })
    if (!doc) return NextResponse.json(null)
    return NextResponse.json({ stepIndex: doc.stepIndex })
}

export async function POST(req: NextRequest) {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json().catch(() => null) as { tutorialId?: unknown; stepIndex?: unknown } | null
    const tutorialId = typeof body?.tutorialId === 'string' ? body.tutorialId : ''
    const stepIndex = typeof body?.stepIndex === 'number' ? body.stepIndex : -1

    if (!getTutorial(tutorialId)) return NextResponse.json({ error: 'Unknown tutorial' }, { status: 400 })
    if (stepIndex < 0) return NextResponse.json({ error: 'Invalid stepIndex' }, { status: 400 })

    await Db.tutorialStepProgress.updateOne(
        { userId: me.id, tutorialId },
        { $set: { stepIndex, updatedAt: new Date() } },
        { upsert: true },
    )
    return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
    const me = await client.fetchMe().catch(() => null)
    if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const tutorialId = req.nextUrl.searchParams.get('tutorialId') ?? ''
    if (!getTutorial(tutorialId)) return NextResponse.json({ error: 'Unknown tutorial' }, { status: 400 })

    await Db.tutorialStepProgress.deleteOne({ userId: me.id, tutorialId })
    return NextResponse.json({ ok: true })
}

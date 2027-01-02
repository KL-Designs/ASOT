import { NextResponse } from 'next/server'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

/**
 * GET /api/enlist-mode
 * Public — no authentication required.
 *
 * Returns the current enlist mode: 'discord' (default) or 'website'.
 * Used by EnlistButton to decide where to link.
 */
export async function GET() {
    const doc = await Db.enlistMode.findOne({ _id: 'enlist_mode' }).catch(() => null)
    return NextResponse.json({ mode: doc?.mode ?? 'discord' })
}

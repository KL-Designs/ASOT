import { NextRequest, NextResponse } from 'next/server'
import Db from '@/lib/mongo'
import { verifyCronSecret } from '@/lib/cron-auth'

/**
 * GET /api/cron/recruitment-break
 *
 * Runs once daily via server.mjs. When `autoActivate` is enabled:
 * - Sets `active = true` when today reaches `startDate`.
 * - Sets `active = false` and appends the period to `breakHistory` when today
 *   passes `endDate`.
 *
 * Does nothing when `autoActivate` is false — manual control is preserved.
 */
export async function GET(request: NextRequest) {
    if (!verifyCronSecret(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const doc = await Db.recruitmentBreak.findOne({ _id: 'recruitment_break' }).catch(() => null)

    if (!doc || !doc.autoActivate) {
        return NextResponse.json({ skipped: true, reason: 'autoActivate not set' })
    }

    const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD UTC
    const { startDate, endDate, active } = doc

    // Nothing to do without dates configured
    if (!startDate || !endDate) {
        return NextResponse.json({ skipped: true, reason: 'no dates configured' })
    }

    let changed = false
    let action: string | null = null

    if (!active && today >= startDate && today <= endDate) {
        // Within break window — activate
        await Db.recruitmentBreak.updateOne(
            { _id: 'recruitment_break' },
            { $set: { active: true, updatedAt: new Date().toISOString() } },
        )
        changed = true
        action = 'activated'

    } else if (active && today > endDate) {
        // Break period ended — deactivate and record history
        const historyEntry = {
            startDate,
            endDate,
            // Classify by month: mid-year = May–Aug, end-year = Nov–Feb
            type: ((): 'mid-year' | 'end-year' => {
                const month = new Date(startDate).getMonth() + 1 // 1-12
                return (month >= 5 && month <= 8) ? 'mid-year' : 'end-year'
            })(),
        }

        await Db.recruitmentBreak.updateOne(
            { _id: 'recruitment_break' },
            {
                $set:  { active: false, updatedAt: new Date().toISOString() },
                $push: { breakHistory: historyEntry },
            } as any,
        )
        changed = true
        action = 'deactivated'
    }

    return NextResponse.json({ changed, action, today })
}

import { NextResponse } from 'next/server'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

/**
 * GET /api/recruitment-break
 * Public — no authentication required.
 *
 * Returns the current recruitment break state. The join page uses this to
 * decide whether to show the break popup on load.
 *
 * Response when break is active and today falls in range:
 *   { active: true, startDate: 'YYYY-MM-DD', endDate: 'YYYY-MM-DD' }
 * Response otherwise:
 *   { active: false }
 */
export async function GET() {
    const doc = await Db.recruitmentBreak.findOne({ _id: 'recruitment_break' }).catch(() => null)

    if (!doc || !doc.active || !doc.startDate || !doc.endDate) {
        return NextResponse.json({ active: false })
    }

    // Check whether today falls within the break window
    const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD in UTC
    if (today < doc.startDate || today > doc.endDate) {
        return NextResponse.json({ active: false })
    }

    return NextResponse.json({
        active:       true,
        startDate:    doc.startDate,
        endDate:      doc.endDate,
        popupTitle:   doc.popupTitle   || '',
        popupBody:    doc.popupBody    || '',
        popupImageUrl: doc.popupImageUrl || '',
    })
}

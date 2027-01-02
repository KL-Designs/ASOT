import { NextRequest, NextResponse } from 'next/server'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

const SETTING_ID = 'recruitment_break' as const

// GET /api/admin/recruitment-break
// Returns current recruitment break settings. J4 only.
export async function GET() {
    const me = await client.fetchMe().catch(() => null)
    if (!me || !client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const doc = await Db.recruitmentBreak.findOne({ _id: SETTING_ID }).catch(() => null)

    if (!doc) {
        return NextResponse.json({ active: false, startDate: '', endDate: '', autoActivate: false, breakHistory: [], popupTitle: '', popupBody: '', popupImageUrl: '' })
    }

    return NextResponse.json({
        active:       doc.active       ?? false,
        startDate:    doc.startDate    ?? '',
        endDate:      doc.endDate      ?? '',
        updatedAt:    doc.updatedAt    ?? null,
        autoActivate: doc.autoActivate ?? false,
        breakHistory: doc.breakHistory ?? [],
        popupTitle:   doc.popupTitle   ?? '',
        popupBody:    doc.popupBody    ?? '',
        popupImageUrl: doc.popupImageUrl ?? '',
    })
}

// PUT /api/admin/recruitment-break
// Saves recruitment break settings. J4 only.
// Body: { active: boolean, startDate: string, endDate: string, autoActivate?: boolean, popupTitle?: string, popupBody?: string, popupImageUrl?: string }
export async function PUT(req: NextRequest) {
    const me = await client.fetchMe().catch(() => null)
    if (!me || !client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let body: {
        active: boolean
        startDate: string
        endDate: string
        autoActivate?: boolean
        popupTitle?: string
        popupBody?: string
        popupImageUrl?: string
    }
    try {
        body = await req.json()
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const { active, startDate, endDate, autoActivate, popupTitle, popupBody, popupImageUrl } = body

    if (typeof active !== 'boolean') {
        return NextResponse.json({ error: 'active must be a boolean' }, { status: 400 })
    }
    if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
        return NextResponse.json({ error: 'startDate must be YYYY-MM-DD' }, { status: 400 })
    }
    if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        return NextResponse.json({ error: 'endDate must be YYYY-MM-DD' }, { status: 400 })
    }

    const now = new Date().toISOString()
    const assignerName = me.guild?.nickname || me.guild?.displayName || me.globalName || me.username || me.id

    await Db.recruitmentBreak.updateOne(
        { _id: SETTING_ID },
        {
            $set: {
                active,
                startDate:    startDate    ?? '',
                endDate:      endDate      ?? '',
                updatedAt:    now,
                updatedBy:    me.id,
                autoActivate: autoActivate ?? false,
                popupTitle:   popupTitle   ?? '',
                popupBody:    popupBody    ?? '',
                popupImageUrl: popupImageUrl ?? '',
            },
        },
        { upsert: true },
    )

    // ── Auto-create advance task if a start date is set ───────────────────────
    if (startDate) {
        // Check whether a task for this exact start date already exists
        const existing = await Db.recruitmentBreak.findOne({ _id: SETTING_ID }).catch(() => null)

        const startDateObj = new Date(startDate)
        const dueDate = new Date(startDateObj)
        dueDate.setDate(dueDate.getDate() - 30)

        const taskTitle = 'Review recruitment break settings — ensure dates are accurate'

        // Only create if no task was recorded for this start date
        const needsTask = !existing?.reminderTaskId

        if (needsTask && !isNaN(startDateObj.getTime()) && dueDate > new Date()) {
            const task: Omit<Task, '_id'> = {
                title:          taskTitle,
                description:    `The recruitment break starts on ${startDate}. Confirm the break popup settings in J4 → Recruitment Break are up to date.`,
                assignedRole:   'J4-Administration',
                assignedBy:     me.id,
                assignedByName: assignerName,
                dueDate,
                department:     'j4',
                status:         'pending',
                createdAt:      new Date(),
                actionUrl:      '/dashboard/j4?tab=admin&adminTab=recruitment-break',
            }

            const result = await Db.tasks.insertOne(task as Task)

            // Record the task ID on the settings doc so we don't duplicate
            await Db.recruitmentBreak.updateOne(
                { _id: SETTING_ID },
                { $set: { reminderTaskId: result.insertedId.toString() } },
            )
        }
    }

    return NextResponse.json({ ok: true })
}

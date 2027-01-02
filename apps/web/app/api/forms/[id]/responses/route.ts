import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

function parseId(id: string) {
    try { return new ObjectId(id) } catch { return null }
}

interface Ctx { params: Promise<{ id: string }> }

/**
 * POST /api/forms/[id]/responses — submit a response.
 * Auth optional when allowAnonymous is true.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
    const { id } = await params
    const oid = parseId(id)
    if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const form = await Db.forms.findOne({ _id: oid })
    if (!form) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (!form.open) return NextResponse.json({ error: 'This form is not accepting responses' }, { status: 403 })

    const me = await client.fetchMe().catch(() => null)

    if (!form.allowAnonymous && !me) {
        return NextResponse.json({ error: 'You must be logged in to respond to this form' }, { status: 401 })
    }

    const body = await req.json().catch(() => null)
    if (!body) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const isAnonymous = form.allowAnonymous && (body.anonymous === true || !me)
    const respondentName = isAnonymous ? (body.anonymousName?.trim() || 'Anonymous') : undefined

    // Prevent duplicate submission for authenticated users
    if (me) {
        const existing = await Db.formResponses.findOne({ formId: id, respondentId: me.id })
        if (existing) {
            return NextResponse.json({ error: 'You have already responded to this form' }, { status: 409 })
        }
    }

    // Validate required questions
    const answers: { questionId: string; value: string | string[] | number }[] = body.answers ?? []
    const answerMap = new Map(answers.map(a => [a.questionId, a.value]))

    // Normalise to flat question list — supports both pages and legacy questions
    const allQuestions: FormQuestion[] = form.pages
        ? form.pages.flatMap(p => p.questions)
        : (form.questions ?? [])

    for (const q of allQuestions) {
        if (q.type === 'section_header') continue
        if (!q.required) continue
        const val = answerMap.get(q.id)
        if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
            return NextResponse.json({ error: `Question "${q.title}" is required` }, { status: 400 })
        }
    }

    const response: Omit<FormResponse, '_id'> = {
        formId: id,
        respondentId: isAnonymous ? undefined : (me?.id ?? undefined),
        respondentName: isAnonymous ? respondentName : (me ? (me.guild?.nickname || me.globalName || me.username || undefined) : undefined),
        anonymous: isAnonymous,
        answers,
        submittedAt: new Date(),
    }

    await Db.formResponses.insertOne(response as FormResponse)
    await Db.forms.updateOne({ _id: oid }, { $inc: { responseCount: 1 } })

    return NextResponse.json({ ok: true }, { status: 201 })
}

/**
 * GET /api/forms/[id]/responses — get all responses (J4 only).
 */
export async function GET(_req: NextRequest, { params }: Ctx) {
    const { id } = await params
    const oid = parseId(id)
    if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    let me: User
    try { me = await client.fetchMe() } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!client.hasRoles(me, PERMISSIONS.departments.j4)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const responses = await Db.formResponses.find({ formId: id }).sort({ submittedAt: -1 }).toArray()
    return NextResponse.json({
        responses: responses.map(r => ({
            ...r,
            _id: r._id.toString(),
            submittedAt: r.submittedAt.toISOString(),
        })),
    })
}

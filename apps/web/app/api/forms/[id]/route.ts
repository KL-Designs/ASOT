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

/** GET /api/forms/[id] — get a form. Public if open; J4 always. */
export async function GET(_req: NextRequest, { params }: Ctx) {
    const { id } = await params
    const oid = parseId(id)
    if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const form = await Db.forms.findOne({ _id: oid })
    if (!form) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const me = await client.fetchMe().catch(() => null)
    const isJ4 = me ? client.hasRoles(me, PERMISSIONS.departments.j4) : false

    // Non-J4 viewers can only see an open form
    if (!isJ4 && !form.open) {
        return NextResponse.json({ error: 'This form is not currently open' }, { status: 403 })
    }

    // Normalise to pages structure (backward compat: old docs have a flat `questions` array)
    const rawPages: FormPage[] = form.pages ?? (
        form.questions
            ? [{ id: 'page_1', title: undefined, questions: form.questions }]
            : [{ id: 'page_1', title: undefined, questions: [] }]
    )

    // Strip resultsHidden from questions for non-J4 viewers (they still see the question, but
    // we signal it's hidden so the public results page knows not to show text answers)
    const pages = isJ4
        ? rawPages
        : rawPages.map(p => ({
            ...p,
            questions: p.questions.map(q => ({ ...q, resultsHidden: undefined })),
        }))

    // Flatten for backward compat — callers that still expect `questions`
    const questions = pages.flatMap(p => p.questions)

    return NextResponse.json({
        form: {
            ...form,
            _id: form._id.toString(),
            pages,
            questions,
            createdAt: form.createdAt.toISOString(),
            updatedAt: form.updatedAt.toISOString(),
            closedAt: form.closedAt?.toISOString() ?? null,
        },
        isJ4,
    })
}

/** PATCH /api/forms/[id] — update a form (J4 only) */
export async function PATCH(req: NextRequest, { params }: Ctx) {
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

    const body = await req.json().catch(() => null)
    if (!body) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const $set: Record<string, unknown> = { updatedAt: new Date() }
    if (body.title !== undefined) $set.title = body.title.trim()
    if (body.description !== undefined) $set.description = body.description?.trim() || undefined
    if (body.pages !== undefined) $set.pages = body.pages
    if (body.questions !== undefined) $set.questions = body.questions
    if (body.open !== undefined) {
        $set.open = body.open
        if (!body.open) $set.closedAt = new Date()
    }
    if (body.resultsPublic !== undefined) $set.resultsPublic = body.resultsPublic
    if (body.allowAnonymous !== undefined) $set.allowAnonymous = body.allowAnonymous
    if (body.reminders !== undefined) $set.reminders = body.reminders
    if (body.targetAudience !== undefined) $set.targetAudience = body.targetAudience
    if (body.targetRoles !== undefined) $set.targetRoles = body.targetRoles
    if (body.discordMessage !== undefined) $set.discordMessage = body.discordMessage

    const result = await Db.forms.updateOne({ _id: oid }, { $set })
    if (result.matchedCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    return NextResponse.json({ ok: true })
}

/** DELETE /api/forms/[id] — delete a form (J4 only) */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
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

    const result = await Db.forms.deleteOne({ _id: oid })
    if (result.deletedCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // Also remove all responses
    await Db.formResponses.deleteMany({ formId: id })

    return NextResponse.json({ ok: true })
}

import { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import client from '@/lib/discord'
import PERMISSIONS from '@/lib/permissions'
import Db from '@/lib/mongo'

export const dynamic = 'force-dynamic'

function parseId(id: string) {
    try { return new ObjectId(id) } catch { return null }
}

function csvEscape(val: unknown): string {
    const s = Array.isArray(val) ? val.join('; ') : String(val ?? '')
    // Wrap in quotes if the value contains a comma, newline or quote
    if (s.includes(',') || s.includes('\n') || s.includes('"')) {
        return `"${s.replace(/"/g, '""')}"`
    }
    return s
}

interface Ctx { params: Promise<{ id: string }> }

/**
 * GET /api/forms/[id]/csv — download all responses as CSV (J4 only).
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

    const [form, responses] = await Promise.all([
        Db.forms.findOne({ _id: oid }),
        Db.formResponses.find({ formId: id }).sort({ submittedAt: 1 }).toArray(),
    ])
    if (!form) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // Normalise to flat question list — supports both pages and legacy questions
    const allQuestions: FormQuestion[] = form.pages
        ? form.pages.flatMap(p => p.questions)
        : (form.questions ?? [])
    const questions = allQuestions.filter(q => q.type !== 'section_header')

    // Build header row
    const headers = ['Submitted At', 'Respondent', 'Anonymous', ...questions.map(q => q.title)]
    const rows: string[][] = [headers]

    for (const r of responses) {
        const ansMap = new Map(r.answers.map(a => [a.questionId, a.value]))
        const row = [
            r.submittedAt.toISOString(),
            r.anonymous ? (r.respondentName ?? 'Anonymous') : (r.respondentName ?? r.respondentId ?? ''),
            r.anonymous ? 'Yes' : 'No',
            ...questions.map(q => {
                const val = ansMap.get(q.id)
                if (val === undefined || val === null) return ''
                return Array.isArray(val) ? val.join('; ') : String(val)
            }),
        ]
        rows.push(row)
    }

    const csv = rows.map(r => r.map(csvEscape).join(',')).join('\r\n')
    const filename = `form-${id}-responses.csv`

    return new NextResponse(csv, {
        status: 200,
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="${filename}"`,
        },
    })
}

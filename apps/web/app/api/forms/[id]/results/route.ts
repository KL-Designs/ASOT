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
 * GET /api/forms/[id]/results — aggregated results.
 * J4: always. Public: if resultsPublic is true.
 */
export async function GET(_req: NextRequest, { params }: Ctx) {
    const { id } = await params
    const oid = parseId(id)
    if (!oid) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

    const form = await Db.forms.findOne({ _id: oid })
    if (!form) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const me = await client.fetchMe().catch(() => null)
    const isJ4 = me ? client.hasRoles(me, PERMISSIONS.departments.j4) : false

    if (!isJ4 && !form.resultsPublic) {
        return NextResponse.json({ error: 'Results are not public for this form' }, { status: 403 })
    }

    const responses = await Db.formResponses.find({ formId: id }).toArray()

    // Normalise to flat question list — supports both pages and legacy questions
    const allQuestions: FormQuestion[] = form.pages
        ? form.pages.flatMap(p => p.questions)
        : (form.questions ?? [])

    const results = allQuestions
        .filter(q => q.type !== 'section_header')
        .map(q => {
            const isHidden = q.resultsHidden && !isJ4

            if (q.type === 'multiple_choice' || q.type === 'checkboxes' || q.type === 'dropdown') {
                const counts: Record<string, number> = {}
                const opts = q.options ?? []
                for (const opt of opts) counts[opt] = 0

                for (const r of responses) {
                    const ans = r.answers.find(a => a.questionId === q.id)
                    if (!ans) continue
                    const vals = Array.isArray(ans.value) ? ans.value : [String(ans.value)]
                    for (const v of vals) {
                        if (v in counts) counts[v]++
                        else counts[v] = 1
                    }
                }

                const total = Object.values(counts).reduce((s, n) => s + n, 0)
                return {
                    questionId: q.id,
                    type: q.type,
                    title: q.title,
                    hidden: isHidden,
                    data: isHidden ? null : {
                        options: opts.map(o => ({
                            label: o,
                            count: counts[o] ?? 0,
                            pct: total > 0 ? Math.round(((counts[o] ?? 0) / total) * 100) : 0,
                        })),
                        total,
                    },
                }
            }

            if (q.type === 'scale') {
                const min = q.scaleMin ?? 1
                const max = q.scaleMax ?? 5
                const dist: Record<number, number> = {}
                for (let i = min; i <= max; i++) dist[i] = 0

                let sum = 0
                let count = 0
                for (const r of responses) {
                    const ans = r.answers.find(a => a.questionId === q.id)
                    if (!ans || ans.value === '' || ans.value === null || ans.value === undefined) continue
                    const v = Number(ans.value)
                    if (!isNaN(v)) {
                        sum += v
                        count++
                        dist[v] = (dist[v] ?? 0) + 1
                    }
                }

                return {
                    questionId: q.id,
                    type: q.type,
                    title: q.title,
                    hidden: isHidden,
                    data: isHidden ? null : {
                        average: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
                        count,
                        distribution: Object.entries(dist).map(([val, n]) => ({
                            value: Number(val),
                            count: n,
                            pct: count > 0 ? Math.round((n / count) * 100) : 0,
                        })),
                        scaleMin: min,
                        scaleMax: max,
                        scaleMinLabel: q.scaleMinLabel,
                        scaleMaxLabel: q.scaleMaxLabel,
                    },
                }
            }

            // short_text, paragraph, date, time — return list of responses
            if (isHidden) {
                return { questionId: q.id, type: q.type, title: q.title, hidden: true, data: null }
            }

            const texts: string[] = []
            for (const r of responses) {
                const ans = r.answers.find(a => a.questionId === q.id)
                if (ans && ans.value !== '' && ans.value !== null && ans.value !== undefined) {
                    texts.push(String(ans.value))
                }
            }

            return { questionId: q.id, type: q.type, title: q.title, hidden: false, data: { responses: texts } }
        })

    return NextResponse.json({
        form: {
            _id: form._id.toString(),
            title: form.title,
            description: form.description,
            open: form.open,
            responseCount: form.responseCount,
            resultsPublic: form.resultsPublic,
        },
        results,
        isJ4,
    })
}

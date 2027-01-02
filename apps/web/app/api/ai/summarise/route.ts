import { NextResponse } from 'next/server'
import client from '@/lib/discord'
import { callText } from '@/lib/ai/service'
import Db from '@/lib/mongo'

/** Common English words and abbreviations we shouldn't flag as military acronyms. */
const COMMON_ENGLISH = new Set([
    'A', 'I', 'OK', 'TV', 'AM', 'PM', 'ID', 'IT', 'US', 'UK', 'AU', 'NZ',
    'NATO', 'UN', 'EU', 'PDF', 'URL', 'GPS', 'ETA', 'ETD', 'OT', 'OR', 'AND',
    'THE', 'OF', 'IN', 'TO', 'IS', 'AT', 'BE', 'AS', 'BY', 'DO', 'GO',
    'HQ', 'CP', 'OP', 'WP', 'AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH',
    'II', 'JJ', 'KK', 'LL', 'MM', 'NN', 'OO', 'PP', 'QQ', 'RR', 'SS', 'TT',
    'UU', 'VV', 'WW', 'XX', 'YY', 'ZZ',
])

/** Pattern: all uppercase (2+ chars) or contains a slash — e.g. C/S, All C/S, TF, IED */
function looksLikeAcronym(word: string): boolean {
    // Strip punctuation on edges
    const cleaned = word.replace(/^[^A-Z/]+|[^A-Z/]+$/gi, '')
    if (cleaned.length < 2) return false
    // Must be all uppercase or contain a slash
    if (!/[A-Z]/.test(cleaned)) return false
    if (cleaned.includes('/')) return true
    // All uppercase
    return cleaned === cleaned.toUpperCase() && /^[A-Z]{2,}$/.test(cleaned)
}

export async function POST(req: Request) {
    try {
        const me = await client.fetchMe().catch(() => null)
        if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const body = await req.json() as {
            content?: string
            format?: string
            callsign?: string
            operationId?: string
        }

        if (!body.content || typeof body.content !== 'string') {
            return NextResponse.json({ error: 'content is required' }, { status: 400 })
        }

        const format = body.format === 'dot_points' ? 'dot_points' : 'paragraphs'
        const formatInstruction = format === 'dot_points'
            ? 'Format the summary as concise dot points (use a dash "-" at the start of each point).'
            : 'Format the summary as concise paragraphs.'

        // ── Fetch approved acronyms for the glossary ──────────────────────────
        let glossaryBlock = ''
        let approvedAbbreviations: Set<string> = new Set()
        try {
            const approvedAcronyms = await Db.j2Acronyms.find({ approved: true }).toArray()
            approvedAbbreviations = new Set(approvedAcronyms.map(a => a.abbreviation.toUpperCase()))
            if (approvedAcronyms.length > 0) {
                const lines = approvedAcronyms.map(a => `- ${a.abbreviation} = ${a.expansion}`).join('\n')
                glossaryBlock = `\nMilitary acronym glossary (use these definitions when interpreting the text):\n${lines}\n`
            }
        } catch {
            // Non-fatal — proceed without glossary
        }

        // ── Build system prompt ───────────────────────────────────────────────
        const baseSystem = `You are a military operations assistant.${glossaryBlock}
Summarise the following orders text. Be concise and accurate. Output only the summary in the requested format.`

        // ── Callsign highlight prompt ─────────────────────────────────────────
        const callsign = body.callsign?.trim()
        let highlightInstruction = ''
        if (callsign) {
            highlightInstruction = `\n\nAfter the summary, on a new line write exactly: HIGHLIGHTED_PHRASES_JSON: followed by a JSON array of phrases/sentences from the summary that are specifically relevant to callsign "${callsign}". Include phrases referencing "All C/S", "All elements", "All callsigns", "All callsigns", and unit-wide tasks. If nothing is specifically relevant, output an empty array. Example: HIGHLIGHTED_PHRASES_JSON: ["All callsigns will...","${callsign} is to..."]`
        }

        const result = await callText(
            {
                systemPrompt: baseSystem,
                messages: [
                    {
                        role: 'user',
                        content: `${formatInstruction}${highlightInstruction}\n\n${body.content}`,
                    },
                ],
                maxTokens: callsign ? 700 : 512,
            },
            {
                userId: me.id,
                userName: me.name ?? me.globalName ?? me.id,
                roles: me.guild?.roles ?? [],
                feature: 'operations.summarise',
            },
        )

        // ── Parse highlighted phrases from AI output ──────────────────────────
        let summary = result.content
        let highlightedPhrases: string[] | undefined

        if (callsign) {
            const marker = 'HIGHLIGHTED_PHRASES_JSON:'
            const markerIdx = summary.lastIndexOf(marker)
            if (markerIdx !== -1) {
                const jsonPart = summary.slice(markerIdx + marker.length).trim()
                summary = summary.slice(0, markerIdx).trim()
                try {
                    const parsed = JSON.parse(jsonPart)
                    if (Array.isArray(parsed)) {
                        highlightedPhrases = parsed.filter((p): p is string => typeof p === 'string' && p.length > 0)
                    }
                } catch {
                    // Non-fatal — highlights just won't show
                }
            }
        }

        // ── AI acronym detection ──────────────────────────────────────────────
        // Scan original text for potential unknown acronyms and upsert them as
        // unreviewed suggestions (approved: false).
        if (body.operationId || body.content) {
            try {
                const words = body.content.split(/\s+/)
                const candidates = new Set<string>()
                for (const word of words) {
                    const cleaned = word.replace(/^[^A-Za-z/]+|[^A-Za-z/]+$/g, '')
                    if (looksLikeAcronym(cleaned) && !COMMON_ENGLISH.has(cleaned.toUpperCase()) && !approvedAbbreviations.has(cleaned.toUpperCase())) {
                        candidates.add(cleaned)
                    }
                }
                if (candidates.size > 0) {
                    const suggestedFrom = body.operationId ?? 'summarise'
                    await Promise.all(
                        Array.from(candidates).map(abbr =>
                            Db.j2Acronyms.updateOne(
                                { abbreviation: abbr },
                                {
                                    $setOnInsert: {
                                        abbreviation: abbr,
                                        expansion: '',
                                        approved: false,
                                        suggestedFrom,
                                        createdAt: new Date(),
                                    },
                                },
                                { upsert: true },
                            )
                        )
                    )
                }
            } catch {
                // Non-fatal — acronym detection is best-effort
            }
        }

        const response: AiSummariseResponse = { summary }
        if (highlightedPhrases !== undefined) response.highlightedPhrases = highlightedPhrases

        return NextResponse.json(response)
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        console.error('[api/ai/summarise POST]', err)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}

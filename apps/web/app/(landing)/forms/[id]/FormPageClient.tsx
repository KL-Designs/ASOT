'use client'

import { useState } from 'react'

// ── Style helpers ─────────────────────────────────────────────────────────

const RED = 'var(--red, #db001d)'

const containerStyle: React.CSSProperties = {
    maxWidth: 680,
    margin: '0 auto',
    padding: '40px 20px 80px',
}

const inputStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.12)',
    color: '#ededed',
    padding: '9px 12px',
    fontSize: '0.88rem',
    width: '100%',
    outline: 'none',
    boxSizing: 'border-box',
    borderRadius: 2,
}

const textareaStyle: React.CSSProperties = {
    ...inputStyle,
    resize: 'vertical',
    minHeight: 80,
    fontFamily: 'inherit',
}

const labelStyle: React.CSSProperties = {
    fontSize: '0.76rem',
    fontWeight: 700,
    color: 'rgba(237,237,237,0.8)',
    marginBottom: 6,
    display: 'block',
}

const requiredBadge: React.CSSProperties = {
    color: RED,
    marginLeft: 3,
}

const questionCard: React.CSSProperties = {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 2,
    padding: '18px 20px',
    marginBottom: 12,
}

// ── Pathway evaluation ────────────────────────────────────────────────────
// Compute the set of question IDs that should be skipped on the current page
// based on the currently selected answers for pathway-enabled questions.

function computeSkippedQuestions(
    questions: FormQuestion[],
    answers: Record<string, string | string[] | number>,
): Set<string> {
    const skipped = new Set<string>()

    for (const q of questions) {
        if (!q.pathwayEnabled || !q.optionPathways) continue
        if (skipped.has(q.id)) continue // already skipped — don't process its pathways

        const answer = answers[q.id]
        if (answer === undefined || answer === null || answer === '') continue

        const answerKey = Array.isArray(answer) ? answer[0] : String(answer)
        const target = q.optionPathways[answerKey]
        if (!target || target === 'next_question' || target === 'next_page') continue

        if (typeof target === 'object' && 'questionId' in target) {
            // Skip everything between this question and the target question
            const thisIdx = questions.findIndex(x => x.id === q.id)
            const targetIdx = questions.findIndex(x => x.id === target.questionId)
            if (targetIdx > thisIdx + 1) {
                for (let i = thisIdx + 1; i < targetIdx; i++) {
                    skipped.add(questions[i].id)
                }
            }
        }
    }

    return skipped
}

/** Legacy conditional logic — kept for backward compatibility with existing forms. */
function isQuestionVisibleLegacy(
    question: FormQuestion,
    answers: Record<string, string | string[] | number>,
): boolean {
    const logic = question.conditionalLogic
    if (!logic?.showIf) return true

    const { questionId, operator, value } = logic.showIf
    const answer = answers[questionId]

    if (answer === undefined || answer === null) return false

    const answerStr = Array.isArray(answer) ? answer.join(', ') : String(answer)

    switch (operator) {
        case 'equals':     return answerStr === value
        case 'not_equals': return answerStr !== value
        case 'contains':   return answerStr.toLowerCase().includes(value.toLowerCase())
        default:           return true
    }
}

// ── Scale button ──────────────────────────────────────────────────────────

function ScaleButton({ value, selected, onClick }: { value: number; selected: boolean; onClick: () => void }) {
    return (
        <button
            type='button'
            onClick={onClick}
            style={{
                width: 42,
                height: 42,
                background: selected ? 'rgba(219,0,29,0.3)' : 'rgba(255,255,255,0.05)',
                border: `1px solid ${selected ? 'rgba(219,0,29,0.6)' : 'rgba(255,255,255,0.12)'}`,
                color: selected ? '#fff' : 'rgba(237,237,237,0.7)',
                fontWeight: selected ? 700 : 400,
                fontSize: '0.88rem',
                cursor: 'pointer',
                borderRadius: 2,
                transition: 'background 0.12s, border-color 0.12s',
            }}
        >
            {value}
        </button>
    )
}

// ── Question renderer ─────────────────────────────────────────────────────

function QuestionInput({
    question,
    value,
    onChange,
    error,
}: {
    question: FormQuestion
    value: string | string[] | number | undefined
    onChange: (val: string | string[] | number) => void
    error: boolean
}) {
    const borderColor = error ? RED : 'rgba(255,255,255,0.12)'

    if (question.type === 'section_header') {
        return (
            <div style={{ borderBottom: '1px solid rgba(219,0,29,0.3)', paddingBottom: 8, marginBottom: 20, marginTop: 8 }}>
                <div style={{ fontSize: '0.5rem', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.6)', fontFamily: 'monospace' }}>
                    {'// '}SECTION
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#ededed', marginTop: 4 }}>
                    {question.title}
                </div>
                {question.description && (
                    <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.5)', marginTop: 4 }}>{question.description}</div>
                )}
            </div>
        )
    }

    return (
        <div style={questionCard}>
            <label style={labelStyle}>
                {question.title}
                {question.required && <span style={requiredBadge}>*</span>}
            </label>
            {question.description && (
                <div style={{ fontSize: '0.74rem', color: 'rgba(237,237,237,0.45)', marginBottom: 10 }}>{question.description}</div>
            )}

            {question.type === 'short_text' && (
                <input
                    type='text'
                    style={{ ...inputStyle, borderColor }}
                    value={String(value ?? '')}
                    onChange={e => onChange(e.target.value)}
                    placeholder='Your answer…'
                />
            )}

            {question.type === 'paragraph' && (
                <textarea
                    style={{ ...textareaStyle, borderColor }}
                    value={String(value ?? '')}
                    onChange={e => onChange(e.target.value)}
                    placeholder='Your answer…'
                />
            )}

            {question.type === 'multiple_choice' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(question.options ?? []).map(opt => (
                        <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                            <input
                                type='radio'
                                checked={value === opt}
                                onChange={() => onChange(opt)}
                                style={{ accentColor: RED, width: 16, height: 16 }}
                            />
                            <span style={{ fontSize: '0.84rem', color: 'rgba(237,237,237,0.85)' }}>{opt}</span>
                        </label>
                    ))}
                </div>
            )}

            {question.type === 'checkboxes' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(question.options ?? []).map(opt => {
                        const arr = Array.isArray(value) ? value : []
                        const checked = arr.includes(opt)
                        return (
                            <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                                <input
                                    type='checkbox'
                                    checked={checked}
                                    onChange={() => {
                                        const next = checked ? arr.filter(v => v !== opt) : [...arr, opt]
                                        onChange(next)
                                    }}
                                    style={{ accentColor: RED, width: 16, height: 16 }}
                                />
                                <span style={{ fontSize: '0.84rem', color: 'rgba(237,237,237,0.85)' }}>{opt}</span>
                            </label>
                        )
                    })}
                </div>
            )}

            {question.type === 'dropdown' && (
                <select
                    value={String(value ?? '')}
                    onChange={e => onChange(e.target.value)}
                    style={{
                        ...inputStyle,
                        borderColor,
                        background: '#1a1a1a',
                        cursor: 'pointer',
                    }}
                >
                    <option value=''>Select an option…</option>
                    {(question.options ?? []).map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                    ))}
                </select>
            )}

            {question.type === 'scale' && (
                <div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        {Array.from({ length: (question.scaleMax ?? 5) - (question.scaleMin ?? 1) + 1 }, (_, i) => (question.scaleMin ?? 1) + i).map(n => (
                            <ScaleButton
                                key={n}
                                value={n}
                                selected={value === n}
                                onClick={() => onChange(n)}
                            />
                        ))}
                    </div>
                    {(question.scaleMinLabel || question.scaleMaxLabel) && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'rgba(237,237,237,0.4)', marginTop: 4 }}>
                            <span>{question.scaleMinLabel ?? ''}</span>
                            <span>{question.scaleMaxLabel ?? ''}</span>
                        </div>
                    )}
                </div>
            )}

            {question.type === 'date' && (
                <input
                    type='date'
                    style={{ ...inputStyle, borderColor, colorScheme: 'dark' }}
                    value={String(value ?? '')}
                    onChange={e => onChange(e.target.value)}
                />
            )}

            {question.type === 'time' && (
                <input
                    type='time'
                    style={{ ...inputStyle, borderColor, colorScheme: 'dark' }}
                    value={String(value ?? '')}
                    onChange={e => onChange(e.target.value)}
                />
            )}

            {error && (
                <div style={{ fontSize: '0.7rem', color: RED, marginTop: 6 }}>This question is required.</div>
            )}
        </div>
    )
}

// ── Main client component ─────────────────────────────────────────────────

interface PageData {
    id: string
    title?: string
    questions: FormQuestion[]
}

interface Props {
    formId: string
    title: string
    description?: string
    pages: PageData[]
    open: boolean
    allowAnonymous: boolean
    resultsPublic: boolean
    alreadySubmitted: boolean
    isLoggedIn: boolean
    respondentName?: string
}

export default function FormPageClient({
    formId,
    title,
    description,
    pages,
    open,
    allowAnonymous,
    resultsPublic,
    alreadySubmitted,
    isLoggedIn,
}: Props) {
    const [currentPage, setCurrentPage] = useState(0)
    const [answers, setAnswers] = useState<Record<string, string | string[] | number>>({})
    const [anonymous, setAnonymous] = useState(false)
    const [anonymousName, setAnonymousName] = useState('')
    const [errors, setErrors] = useState<Set<string>>(new Set())
    const [submitting, setSubmitting] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [submitError, setSubmitError] = useState<string | null>(null)

    const totalPages = pages.length
    const page = pages[currentPage] ?? pages[0]
    const isLastPage = currentPage === totalPages - 1

    // Pathway: which questions on the current page are skipped (greyed out)
    const skippedOnPage = computeSkippedQuestions(page?.questions ?? [], answers)

    function setAnswer(qid: string, val: string | string[] | number) {
        setAnswers(prev => ({ ...prev, [qid]: val }))
        setErrors(prev => { const n = new Set(prev); n.delete(qid); return n })
    }

    /** Check whether a page-navigation pathway should fire after answering. */
    function getPagePathwayFromAnswer(qid: string, val: string | string[] | number): 'next_page' | { pageId: string } | null {
        const q = (page?.questions ?? []).find(x => x.id === qid)
        if (!q?.pathwayEnabled || !q.optionPathways) return null
        const answerKey = Array.isArray(val) ? val[0] : String(val)
        const target = q.optionPathways[answerKey]
        if (!target) return null
        if (target === 'next_page') return 'next_page'
        if (typeof target === 'object' && 'pageId' in target) return target
        return null
    }

    function setAnswerWithPathway(qid: string, val: string | string[] | number) {
        setAnswers(prev => ({ ...prev, [qid]: val }))
        setErrors(prev => { const n = new Set(prev); n.delete(qid); return n })

        // Handle page-level pathway navigation
        const pageTarget = getPagePathwayFromAnswer(qid, val)
        if (pageTarget === 'next_page') {
            const nextPage = currentPage + 1
            if (nextPage < totalPages) {
                setCurrentPage(nextPage)
                window.scrollTo({ top: 0, behavior: 'smooth' })
            }
        } else if (pageTarget && typeof pageTarget === 'object' && 'pageId' in pageTarget) {
            const targetIdx = pages.findIndex(p => p.id === pageTarget.pageId)
            if (targetIdx >= 0) {
                setCurrentPage(targetIdx)
                window.scrollTo({ top: 0, behavior: 'smooth' })
            }
        }
    }

    function visibleQuestionsOnPage(): FormQuestion[] {
        return (page?.questions ?? []).filter(q => isQuestionVisibleLegacy(q, answers))
    }

    /** Questions that should be interactive (not skipped by a pathway). */
    function activeQuestionsOnPage(): FormQuestion[] {
        return visibleQuestionsOnPage().filter(q => !skippedOnPage.has(q.id))
    }

    function validateCurrentPage(): boolean {
        const newErrors = new Set<string>()
        for (const q of activeQuestionsOnPage()) {
            if (q.type === 'section_header' || !q.required) continue
            const val = answers[q.id]
            if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
                newErrors.add(q.id)
            }
        }
        if (newErrors.size > 0) { setErrors(newErrors); return false }
        return true
    }

    function handleNext() {
        if (!validateCurrentPage()) return
        setErrors(new Set())
        setCurrentPage(p => Math.min(p + 1, totalPages - 1))
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    function handleBack() {
        setErrors(new Set())
        setCurrentPage(p => Math.max(p - 1, 0))
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!validateCurrentPage()) return

        // Collect IDs of questions that were actually active (visible + not skipped) across ALL pages
        const visibleQIds = new Set<string>()
        for (const pg of pages) {
            const pgSkipped = computeSkippedQuestions(pg.questions, answers)
            for (const q of pg.questions) {
                if (isQuestionVisibleLegacy(q, answers) && !pgSkipped.has(q.id)) visibleQIds.add(q.id)
            }
        }

        setSubmitting(true)
        setSubmitError(null)

        try {
            const res = await fetch(`/api/forms/${formId}/responses`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    answers: Object.entries(answers)
                        .filter(([questionId]) => visibleQIds.has(questionId))
                        .map(([questionId, value]) => ({ questionId, value })),
                    anonymous: allowAnonymous ? anonymous : false,
                    anonymousName: anonymous ? anonymousName : undefined,
                }),
            })
            const data = await res.json()
            if (!res.ok) {
                setSubmitError(data.error ?? 'Submission failed')
            } else {
                setSubmitted(true)
            }
        } catch {
            setSubmitError('Network error — please try again.')
        } finally {
            setSubmitting(false)
        }
    }

    // Already submitted
    if (alreadySubmitted || submitted) {
        return (
            <div style={containerStyle}>
                <div style={{
                    border: '1px solid rgba(0,195,100,0.3)',
                    borderTop: '2px solid rgba(0,195,100,0.7)',
                    padding: '32px 28px',
                    background: 'rgba(0,0,0,0.3)',
                    textAlign: 'center',
                    maxWidth: 480,
                    margin: '60px auto',
                }}>
                    <div style={{ fontSize: '0.5rem', fontWeight: 700, letterSpacing: '0.25em', textTransform: 'uppercase', fontFamily: 'monospace', color: 'rgba(0,195,100,0.6)', marginBottom: 12 }}>
                        {'// '}SUBMITTED
                    </div>
                    <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'rgba(237,237,237,0.88)', lineHeight: 1.6, margin: 0 }}>
                        {submitted ? 'Thank you — your response has been recorded.' : 'You have already responded to this form.'}
                    </p>
                    {resultsPublic && (
                        <a
                            href={`/api/forms/${formId}/results`}
                            style={{ display: 'inline-block', marginTop: 16, fontSize: '0.74rem', color: 'rgba(237,237,237,0.5)', textDecoration: 'underline' }}
                        >
                            View results
                        </a>
                    )}
                </div>
            </div>
        )
    }

    // Form is closed
    if (!open) {
        return (
            <div style={containerStyle}>
                <div style={{
                    border: '1px solid rgba(219,0,29,0.3)',
                    borderTop: '2px solid var(--red)',
                    padding: '32px 28px',
                    background: 'rgba(0,0,0,0.3)',
                    textAlign: 'center',
                    maxWidth: 480,
                    margin: '60px auto',
                }}>
                    <div style={{ fontSize: '0.5rem', fontWeight: 700, letterSpacing: '0.25em', textTransform: 'uppercase', fontFamily: 'monospace', color: 'rgba(219,0,29,0.6)', marginBottom: 12 }}>
                        {'// '}CLOSED
                    </div>
                    <p style={{ fontSize: '0.92rem', fontWeight: 600, color: 'rgba(237,237,237,0.88)', lineHeight: 1.6, margin: 0 }}>
                        This form is no longer accepting responses.
                    </p>
                </div>
            </div>
        )
    }

    const visibleQuestions = visibleQuestionsOnPage()

    return (
        <div style={containerStyle}>
            {/* Form header */}
            <div style={{ marginBottom: 32 }}>
                <div style={{ fontSize: '0.5rem', fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.6)', fontFamily: 'monospace', marginBottom: 8 }}>
                    {'// '}FORM
                </div>
                <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#ededed', margin: 0, marginBottom: 8 }}>
                    {title}
                </h1>
                {description && (
                    <p style={{ fontSize: '0.88rem', color: 'rgba(237,237,237,0.6)', lineHeight: 1.6, margin: 0 }}>{description}</p>
                )}
            </div>

            {/* Page indicator */}
            {totalPages > 1 && (
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    marginBottom: 24,
                    padding: '8px 12px',
                    background: 'rgba(219,0,29,0.06)',
                    border: '1px solid rgba(219,0,29,0.18)',
                    borderRadius: 2,
                }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.5)' }}>
                        {page.title ?? `Page ${currentPage + 1}`}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)' }}>
                        Page {currentPage + 1} of {totalPages}
                    </span>
                </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
                {/* Questions on current page — skipped questions are greyed out and non-interactive */}
                {visibleQuestions.map(q => {
                    const isSkipped = skippedOnPage.has(q.id)
                    return (
                        <div
                            key={q.id}
                            style={isSkipped ? { opacity: 0.35, pointerEvents: 'none', userSelect: 'none' } : undefined}
                        >
                            <QuestionInput
                                question={q}
                                value={answers[q.id]}
                                onChange={val => setAnswerWithPathway(q.id, val)}
                                error={errors.has(q.id)}
                            />
                        </div>
                    )
                })}

                {/* Anonymous toggle — only show on last page */}
                {isLastPage && allowAnonymous && isLoggedIn && (
                    <div style={{
                        background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 2,
                        padding: '14px 16px',
                        marginBottom: 16,
                    }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                            <input
                                type='checkbox'
                                checked={anonymous}
                                onChange={e => setAnonymous(e.target.checked)}
                                style={{ accentColor: RED, width: 16, height: 16 }}
                            />
                            <span style={{ fontSize: '0.82rem', color: 'rgba(237,237,237,0.75)' }}>
                                Submit anonymously
                            </span>
                        </label>
                        {anonymous && (
                            <div style={{ marginTop: 10 }}>
                                <div style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)', marginBottom: 4 }}>
                                    Display name (optional)
                                </div>
                                <input
                                    type='text'
                                    style={{ ...inputStyle, maxWidth: 280 }}
                                    value={anonymousName}
                                    onChange={e => setAnonymousName(e.target.value)}
                                    placeholder='Anonymous'
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* Submit error */}
                {submitError && (
                    <div style={{ color: RED, fontSize: '0.78rem', marginBottom: 12 }}>{submitError}</div>
                )}

                {/* Navigation */}
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    {currentPage > 0 && (
                        <button
                            type='button'
                            onClick={handleBack}
                            style={{
                                background: 'none',
                                border: '1px solid rgba(237,237,237,0.18)',
                                color: 'rgba(237,237,237,0.6)',
                                padding: '10px 24px',
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                                borderRadius: 2,
                            }}
                        >
                            ← Back
                        </button>
                    )}

                    {!isLastPage ? (
                        <button
                            type='button'
                            onClick={handleNext}
                            style={{
                                background: 'rgba(219,0,29,0.25)',
                                border: '1px solid rgba(219,0,29,0.4)',
                                color: '#ededed',
                                padding: '10px 32px',
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                                borderRadius: 2,
                            }}
                        >
                            Next →
                        </button>
                    ) : (
                        <button
                            type='submit'
                            disabled={submitting}
                            style={{
                                background: submitting ? 'rgba(219,0,29,0.15)' : 'rgba(219,0,29,0.25)',
                                border: '1px solid rgba(219,0,29,0.4)',
                                color: submitting ? 'rgba(237,237,237,0.4)' : '#ededed',
                                padding: '10px 32px',
                                cursor: submitting ? 'not-allowed' : 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                                borderRadius: 2,
                            }}
                        >
                            {submitting ? 'Submitting…' : 'Submit'}
                        </button>
                    )}
                </div>
            </form>
        </div>
    )
}

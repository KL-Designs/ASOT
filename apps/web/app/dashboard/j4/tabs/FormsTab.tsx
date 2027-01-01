'use client'

import { useState, useEffect, useCallback } from 'react'
import { Typography, CircularProgress } from '@mui/material'

// ── Style constants ─────────────────────────────────────────────────────────

const RED = 'var(--red)'
const LINE = 'rgba(219,0,29,0.25)'

const inputStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(219,0,29,0.25)',
    color: '#ededed',
    padding: '7px 10px',
    fontSize: '0.82rem',
    width: '100%',
    outline: 'none',
    boxSizing: 'border-box',
}

const textareaStyle: React.CSSProperties = {
    ...inputStyle,
    resize: 'vertical',
    minHeight: 60,
    fontFamily: 'inherit',
}

const btnPrimary: React.CSSProperties = {
    background: 'rgba(219,0,29,0.25)',
    border: '1px solid rgba(219,0,29,0.4)',
    color: '#ededed',
    padding: '7px 18px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 700,
    letterSpacing: '0.1em',
    textTransform: 'uppercase' as const,
}

const btnGhost: React.CSSProperties = {
    background: 'none',
    border: '1px solid rgba(237,237,237,0.18)',
    color: 'rgba(237,237,237,0.6)',
    padding: '7px 16px',
    cursor: 'pointer',
    fontSize: '0.72rem',
    letterSpacing: '0.08em',
}

const btnDanger: React.CSSProperties = {
    background: 'none',
    border: '1px solid rgba(219,0,29,0.3)',
    color: 'rgba(219,0,29,0.8)',
    padding: '5px 12px',
    cursor: 'pointer',
    fontSize: '0.68rem',
    fontWeight: 700,
    letterSpacing: '0.08em',
}

const sectionLabel: React.CSSProperties = {
    fontSize: '0.55rem',
    fontWeight: 700,
    letterSpacing: '0.2em',
    textTransform: 'uppercase' as const,
    color: 'rgba(237,237,237,0.3)',
    marginBottom: 8,
}

// ── Types ───────────────────────────────────────────────────────────────────

interface FormSerialized {
    _id: string
    title: string
    description?: string
    questions: FormQuestion[]
    createdBy: string
    createdAt: string
    updatedAt: string
    open: boolean
    resultsPublic: boolean
    allowAnonymous: boolean
    reminders: {
        enabled: boolean
        channels: ('website' | 'discord')[]
        intervalDays: number
        maxReminders: number
    }
    targetAudience: 'all_members' | 'specific_roles'
    targetRoles?: string[]
    closedAt?: string | null
    responseCount: number
}

type QuestionType = FormQuestionType

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
    short_text:      'Short Text',
    paragraph:       'Paragraph',
    multiple_choice: 'Multiple Choice',
    checkboxes:      'Checkboxes',
    dropdown:        'Dropdown',
    scale:           'Scale',
    date:            'Date',
    time:            'Time',
    section_header:  'Section Header',
}

const QUESTION_TYPE_ICONS: Record<QuestionType, string> = {
    short_text:      'T',
    paragraph:       '¶',
    multiple_choice: '◉',
    checkboxes:      '☑',
    dropdown:        '▾',
    scale:           '↔',
    date:            '📅',
    time:            '🕐',
    section_header:  '—',
}

function newQuestion(type: QuestionType): FormQuestion {
    return {
        id: Math.random().toString(36).slice(2),
        type,
        title: '',
        required: type !== 'section_header',
        options: (type === 'multiple_choice' || type === 'checkboxes' || type === 'dropdown') ? ['Option 1'] : undefined,
        scaleMin: type === 'scale' ? 1 : undefined,
        scaleMax: type === 'scale' ? 5 : undefined,
    }
}

// ── Question editor ─────────────────────────────────────────────────────────

function QuestionEditor({
    question,
    index,
    total,
    onChange,
    onDelete,
    onMoveUp,
    onMoveDown,
}: {
    question: FormQuestion
    index: number
    total: number
    onChange: (q: FormQuestion) => void
    onDelete: () => void
    onMoveUp: () => void
    onMoveDown: () => void
}) {
    function set(patch: Partial<FormQuestion>) {
        onChange({ ...question, ...patch })
    }

    function setOption(i: number, val: string) {
        const opts = [...(question.options ?? [])]
        opts[i] = val
        set({ options: opts })
    }

    function addOption() {
        set({ options: [...(question.options ?? []), `Option ${(question.options?.length ?? 0) + 1}`] })
    }

    function removeOption(i: number) {
        const opts = [...(question.options ?? [])]
        opts.splice(i, 1)
        set({ options: opts })
    }

    return (
        <div style={{
            border: '1px solid rgba(219,0,29,0.2)',
            background: 'rgba(255,255,255,0.03)',
            padding: '14px 16px',
        }}>
            {/* Header row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{
                    fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.12em',
                    textTransform: 'uppercase', color: 'rgba(219,0,29,0.7)',
                    minWidth: 24, textAlign: 'center',
                }}>
                    {QUESTION_TYPE_ICONS[question.type]}
                </span>
                <span style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.35)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                    {QUESTION_TYPE_LABELS[question.type]}
                </span>
                <span style={{ flex: 1 }} />
                <button onClick={onMoveUp} disabled={index === 0} style={{ ...btnGhost, padding: '3px 8px', opacity: index === 0 ? 0.3 : 1 }}>▲</button>
                <button onClick={onMoveDown} disabled={index === total - 1} style={{ ...btnGhost, padding: '3px 8px', opacity: index === total - 1 ? 0.3 : 1 }}>▼</button>
                <button onClick={onDelete} style={{ ...btnDanger, padding: '3px 10px' }}>✕</button>
            </div>

            {/* Title */}
            <div style={{ marginBottom: 8 }}>
                <div style={sectionLabel}>{question.type === 'section_header' ? 'Heading' : 'Question'}</div>
                <input
                    style={inputStyle}
                    value={question.title}
                    onChange={e => set({ title: e.target.value })}
                    placeholder={question.type === 'section_header' ? 'Section heading…' : 'Question text…'}
                />
            </div>

            {/* Description */}
            <div style={{ marginBottom: 10 }}>
                <div style={sectionLabel}>Description (optional)</div>
                <input
                    style={inputStyle}
                    value={question.description ?? ''}
                    onChange={e => set({ description: e.target.value || undefined })}
                    placeholder='Help text…'
                />
            </div>

            {/* Options for choice types */}
            {(question.type === 'multiple_choice' || question.type === 'checkboxes' || question.type === 'dropdown') && (
                <div style={{ marginBottom: 10 }}>
                    <div style={sectionLabel}>Options</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {(question.options ?? []).map((opt, i) => (
                            <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                <input
                                    style={{ ...inputStyle, flex: 1 }}
                                    value={opt}
                                    onChange={e => setOption(i, e.target.value)}
                                    placeholder={`Option ${i + 1}`}
                                />
                                <button
                                    onClick={() => removeOption(i)}
                                    disabled={(question.options?.length ?? 0) <= 1}
                                    style={{ ...btnDanger, padding: '4px 8px', opacity: (question.options?.length ?? 0) <= 1 ? 0.3 : 1 }}
                                >✕</button>
                            </div>
                        ))}
                        <button onClick={addOption} style={{ ...btnGhost, alignSelf: 'flex-start', padding: '4px 12px', fontSize: '0.68rem' }}>
                            + Add option
                        </button>
                    </div>
                </div>
            )}

            {/* Scale settings */}
            {question.type === 'scale' && (
                <div style={{ marginBottom: 10, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 8 }}>
                    <div>
                        <div style={sectionLabel}>Min</div>
                        <input
                            style={inputStyle}
                            type='number'
                            value={question.scaleMin ?? 1}
                            onChange={e => set({ scaleMin: parseInt(e.target.value) || 1 })}
                        />
                    </div>
                    <div>
                        <div style={sectionLabel}>Max</div>
                        <input
                            style={inputStyle}
                            type='number'
                            value={question.scaleMax ?? 5}
                            onChange={e => set({ scaleMax: parseInt(e.target.value) || 5 })}
                        />
                    </div>
                    <div>
                        <div style={sectionLabel}>Min label</div>
                        <input
                            style={inputStyle}
                            value={question.scaleMinLabel ?? ''}
                            onChange={e => set({ scaleMinLabel: e.target.value || undefined })}
                            placeholder='e.g. Not at all'
                        />
                    </div>
                    <div>
                        <div style={sectionLabel}>Max label</div>
                        <input
                            style={inputStyle}
                            value={question.scaleMaxLabel ?? ''}
                            onChange={e => set({ scaleMaxLabel: e.target.value || undefined })}
                            placeholder='e.g. Extremely'
                        />
                    </div>
                </div>
            )}

            {/* Footer toggles */}
            {question.type !== 'section_header' && (
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 4 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.72rem', color: 'rgba(237,237,237,0.6)' }}>
                        <input
                            type='checkbox'
                            checked={question.required}
                            onChange={e => set({ required: e.target.checked })}
                            style={{ accentColor: RED }}
                        />
                        Required
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.72rem', color: 'rgba(237,237,237,0.6)' }}>
                        <input
                            type='checkbox'
                            checked={!!question.resultsHidden}
                            onChange={e => set({ resultsHidden: e.target.checked || undefined })}
                            style={{ accentColor: RED }}
                        />
                        Results hidden (J4 only)
                    </label>
                </div>
            )}
        </div>
    )
}

// ── Settings panel ──────────────────────────────────────────────────────────

function SettingsPanel({
    form,
    onChange,
}: {
    form: Partial<FormSerialized>
    onChange: (patch: Partial<FormSerialized>) => void
}) {
    const [open, setOpen] = useState(true)

    const reminders = form.reminders ?? { enabled: false, channels: ['website'], intervalDays: 7, maxReminders: 2 }

    return (
        <div style={{ border: '1px solid rgba(237,237,237,0.1)', background: 'rgba(0,0,0,0.2)' }}>
            <button
                onClick={() => setOpen(o => !o)}
                style={{
                    width: '100%', background: 'none', border: 'none', color: 'rgba(237,237,237,0.7)',
                    padding: '10px 14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
                }}
            >
                Form Settings {open ? '▴' : '▾'}
            </button>

            {open && (
                <div style={{ padding: '12px 14px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.76rem', color: 'rgba(237,237,237,0.7)' }}>
                            <input
                                type='checkbox'
                                checked={form.open ?? true}
                                onChange={e => onChange({ open: e.target.checked })}
                                style={{ accentColor: RED }}
                            />
                            Open (accepting responses)
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.76rem', color: 'rgba(237,237,237,0.7)' }}>
                            <input
                                type='checkbox'
                                checked={form.resultsPublic ?? false}
                                onChange={e => onChange({ resultsPublic: e.target.checked })}
                                style={{ accentColor: RED }}
                            />
                            Results public (shareable link)
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.76rem', color: 'rgba(237,237,237,0.7)' }}>
                            <input
                                type='checkbox'
                                checked={form.allowAnonymous ?? false}
                                onChange={e => onChange({ allowAnonymous: e.target.checked })}
                                style={{ accentColor: RED }}
                            />
                            Allow anonymous responses
                        </label>
                    </div>

                    {/* Target audience */}
                    <div>
                        <div style={sectionLabel}>Target audience</div>
                        <div style={{ display: 'flex', gap: 8 }}>
                            {(['all_members', 'specific_roles'] as const).map(v => (
                                <button
                                    key={v}
                                    onClick={() => onChange({ targetAudience: v })}
                                    style={{
                                        ...btnGhost,
                                        ...(form.targetAudience === v || (!form.targetAudience && v === 'all_members')
                                            ? { background: 'rgba(219,0,29,0.2)', borderColor: 'rgba(219,0,29,0.5)', color: '#ededed' }
                                            : {}),
                                        fontSize: '0.68rem',
                                    }}
                                >
                                    {v === 'all_members' ? 'All members' : 'Specific roles'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Reminders */}
                    <div>
                        <div style={sectionLabel}>Reminders</div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: '0.74rem', color: 'rgba(237,237,237,0.65)', marginBottom: 8 }}>
                            <input
                                type='checkbox'
                                checked={reminders.enabled}
                                onChange={e => onChange({ reminders: { ...reminders, enabled: e.target.checked } })}
                                style={{ accentColor: RED }}
                            />
                            Enable reminders
                        </label>
                        {reminders.enabled && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                <div>
                                    <div style={sectionLabel}>Remind every (days)</div>
                                    <input
                                        style={inputStyle}
                                        type='number'
                                        min={1}
                                        value={reminders.intervalDays}
                                        onChange={e => onChange({ reminders: { ...reminders, intervalDays: Math.max(1, parseInt(e.target.value) || 1) } })}
                                    />
                                </div>
                                <div>
                                    <div style={sectionLabel}>Max reminders</div>
                                    <input
                                        style={inputStyle}
                                        type='number'
                                        min={1}
                                        max={10}
                                        value={reminders.maxReminders}
                                        onChange={e => onChange({ reminders: { ...reminders, maxReminders: Math.max(1, parseInt(e.target.value) || 1) } })}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

// ── Form builder ────────────────────────────────────────────────────────────

function FormBuilder({
    initial,
    onSave,
    onCancel,
}: {
    initial?: FormSerialized
    onSave: (form: FormSerialized) => void
    onCancel: () => void
}) {
    const [title, setTitle] = useState(initial?.title ?? '')
    const [description, setDescription] = useState(initial?.description ?? '')
    const [questions, setQuestions] = useState<FormQuestion[]>(initial?.questions ?? [])
    const [settings, setSettings] = useState<Partial<FormSerialized>>({
        open: initial?.open ?? true,
        resultsPublic: initial?.resultsPublic ?? false,
        allowAnonymous: initial?.allowAnonymous ?? false,
        reminders: initial?.reminders ?? { enabled: false, channels: ['website'], intervalDays: 7, maxReminders: 2 },
        targetAudience: initial?.targetAudience ?? 'all_members',
        targetRoles: initial?.targetRoles ?? [],
    })
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [showAddMenu, setShowAddMenu] = useState(false)

    function updateQuestion(i: number, q: FormQuestion) {
        setQuestions(prev => { const n = [...prev]; n[i] = q; return n })
    }

    function deleteQuestion(i: number) {
        setQuestions(prev => prev.filter((_, idx) => idx !== i))
    }

    function moveQuestion(i: number, dir: -1 | 1) {
        setQuestions(prev => {
            const n = [...prev]
            const j = i + dir
            if (j < 0 || j >= n.length) return n;
            [n[i], n[j]] = [n[j], n[i]]
            return n
        })
    }

    function addQuestion(type: QuestionType) {
        setQuestions(prev => [...prev, newQuestion(type)])
        setShowAddMenu(false)
    }

    async function handleSave() {
        if (!title.trim()) { setError('Title is required'); return }
        setSaving(true)
        setError(null)

        const payload = {
            title: title.trim(),
            description: description.trim() || undefined,
            questions,
            ...settings,
        }

        try {
            const url = initial ? `/api/forms/${initial._id}` : '/api/forms'
            const method = initial ? 'PATCH' : 'POST'
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })
            const data = await res.json()
            if (!res.ok) { setError(data.error ?? 'Save failed'); return }

            const id = initial?._id ?? data.id
            const now = new Date().toISOString()
            onSave({
                _id: id,
                title: payload.title,
                description: payload.description,
                questions,
                createdBy: initial?.createdBy ?? '',
                createdAt: initial?.createdAt ?? now,
                updatedAt: now,
                open: settings.open ?? true,
                resultsPublic: settings.resultsPublic ?? false,
                allowAnonymous: settings.allowAnonymous ?? false,
                reminders: settings.reminders ?? { enabled: false, channels: ['website'], intervalDays: 7, maxReminders: 2 },
                targetAudience: settings.targetAudience ?? 'all_members',
                targetRoles: settings.targetRoles ?? [],
                closedAt: initial?.closedAt ?? null,
                responseCount: initial?.responseCount ?? 0,
            })
        } catch {
            setError('Network error')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '20px 24px' }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                <button onClick={onCancel} style={{ ...btnGhost, padding: '5px 12px', fontSize: '0.68rem' }}>← Back</button>
                <Typography fontWeight={700} fontSize='0.9rem' letterSpacing={2} style={{ textTransform: 'uppercase', flex: 1 }}>
                    {initial ? 'Edit Form' : 'New Form'}
                </Typography>
                <button onClick={handleSave} disabled={saving} style={{ ...btnPrimary, opacity: saving ? 0.5 : 1 }}>
                    {saving ? 'Saving…' : 'Save Form'}
                </button>
            </div>

            {error && <div style={{ color: '#ff4444', fontSize: '0.78rem' }}>{error}</div>}

            {/* Title & description */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={sectionLabel}>Form title *</div>
                <input style={inputStyle} value={title} onChange={e => setTitle(e.target.value)} placeholder='Form title…' />
                <div style={sectionLabel}>Description (optional)</div>
                <textarea style={textareaStyle} value={description} onChange={e => setDescription(e.target.value)} placeholder='Optional description shown to respondents…' />
            </div>

            {/* Settings */}
            <SettingsPanel form={settings} onChange={patch => setSettings(s => ({ ...s, ...patch }))} />

            {/* Questions */}
            <div>
                <div style={{ ...sectionLabel, marginBottom: 12 }}>Questions ({questions.length})</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {questions.map((q, i) => (
                        <QuestionEditor
                            key={q.id}
                            question={q}
                            index={i}
                            total={questions.length}
                            onChange={nq => updateQuestion(i, nq)}
                            onDelete={() => deleteQuestion(i)}
                            onMoveUp={() => moveQuestion(i, -1)}
                            onMoveDown={() => moveQuestion(i, 1)}
                        />
                    ))}
                </div>

                {/* Add question */}
                <div style={{ position: 'relative', marginTop: 12 }}>
                    <button onClick={() => setShowAddMenu(m => !m)} style={{ ...btnGhost, fontSize: '0.72rem' }}>
                        + Add Question
                    </button>
                    {showAddMenu && (
                        <div style={{
                            position: 'absolute', top: '100%', left: 0, zIndex: 100,
                            background: '#1a1a1a', border: '1px solid rgba(219,0,29,0.3)',
                            minWidth: 200, marginTop: 4,
                        }}>
                            {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(t => (
                                <button
                                    key={t}
                                    onClick={() => addQuestion(t)}
                                    style={{
                                        display: 'block', width: '100%', textAlign: 'left',
                                        padding: '8px 14px', background: 'none',
                                        border: 'none', borderBottom: '1px solid rgba(255,255,255,0.05)',
                                        color: '#ededed', cursor: 'pointer', fontSize: '0.76rem',
                                    }}
                                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(219,0,29,0.12)')}
                                    onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                                >
                                    <span style={{ marginRight: 8, opacity: 0.5 }}>{QUESTION_TYPE_ICONS[t]}</span>
                                    {QUESTION_TYPE_LABELS[t]}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

// ── Results view ────────────────────────────────────────────────────────────

interface ResultQuestion {
    questionId: string
    type: string
    title: string
    hidden: boolean
    data: null | {
        // choice
        options?: { label: string; count: number; pct: number }[]
        total?: number
        // scale
        average?: number | null
        count?: number
        distribution?: { value: number; count: number; pct: number }[]
        scaleMin?: number
        scaleMax?: number
        scaleMinLabel?: string
        scaleMaxLabel?: string
        // text
        responses?: string[]
    }
}

function BarChart({ pct, label, count }: { pct: number; label: string; count: number }) {
    return (
        <div style={{ marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                <span style={{ fontSize: '0.76rem', color: 'rgba(237,237,237,0.85)', minWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
                <div style={{ flex: 1, background: 'rgba(255,255,255,0.05)', height: 16, borderRadius: 2, position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, background: 'rgba(219,0,29,0.55)', transition: 'width 0.3s' }} />
                </div>
                <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)', minWidth: 52, textAlign: 'right' }}>{count} ({pct}%)</span>
            </div>
        </div>
    )
}

function ResultsView({ formId, onBack }: { formId: string; onBack: () => void }) {
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [results, setResults] = useState<ResultQuestion[] | null>(null)
    const [formMeta, setFormMeta] = useState<{ title: string; open: boolean; responseCount: number; resultsPublic: boolean } | null>(null)
    const [textPage, setTextPage] = useState<Record<string, number>>({})
    const TEXT_PAGE_SIZE = 10

    useEffect(() => {
        fetch(`/api/forms/${formId}/results`)
            .then(r => r.json())
            .then(data => {
                setResults(data.results ?? [])
                setFormMeta(data.form ?? null)
            })
            .catch(() => setError('Failed to load results'))
            .finally(() => setLoading(false))
    }, [formId])

    function getTextPage(qid: string) { return textPage[qid] ?? 0 }
    function setQTextPage(qid: string, page: number) { setTextPage(p => ({ ...p, [qid]: page })) }

    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/forms/${formId}` : `/forms/${formId}`

    return (
        <div style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                <button onClick={onBack} style={{ ...btnGhost, padding: '5px 12px', fontSize: '0.68rem' }}>← Back</button>
                <div style={{ flex: 1 }}>
                    <Typography fontWeight={700} fontSize='0.9rem' letterSpacing={2} style={{ textTransform: 'uppercase' }}>
                        {formMeta?.title ?? 'Results'}
                    </Typography>
                    {formMeta && (
                        <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                            <span style={{
                                fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.1em',
                                textTransform: 'uppercase', padding: '2px 7px',
                                background: formMeta.open ? 'rgba(0,195,100,0.12)' : 'rgba(219,0,29,0.12)',
                                color: formMeta.open ? 'rgb(0,195,100)' : 'var(--red)',
                            }}>
                                {formMeta.open ? 'OPEN' : 'CLOSED'}
                            </span>
                            <span style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.45)' }}>
                                {formMeta.responseCount} response{formMeta.responseCount !== 1 ? 's' : ''}
                            </span>
                        </div>
                    )}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    {formMeta?.resultsPublic && (
                        <button
                            onClick={() => navigator.clipboard.writeText(shareUrl)}
                            style={{ ...btnGhost, fontSize: '0.68rem' }}
                            title='Copy share link'
                        >
                            Copy Link
                        </button>
                    )}
                    <a
                        href={`/api/forms/${formId}/csv`}
                        download
                        style={{ ...btnGhost, fontSize: '0.68rem', textDecoration: 'none', display: 'inline-block' }}
                    >
                        Download CSV
                    </a>
                </div>
            </div>

            {loading && <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><CircularProgress size={28} style={{ color: RED }} /></div>}
            {error && <div style={{ color: '#ff4444', fontSize: '0.8rem' }}>{error}</div>}

            {results && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {results.map(q => (
                        <div key={q.questionId} style={{ border: '1px solid rgba(219,0,29,0.18)', background: 'rgba(255,255,255,0.03)', padding: '14px 16px' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)', marginBottom: 4 }}>{q.title}</div>
                            <div style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.3)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 12 }}>
                                {QUESTION_TYPE_LABELS[q.type as QuestionType] ?? q.type}
                                {q.hidden && ' — Results hidden (J4 only)'}
                            </div>

                            {q.hidden && <div style={{ fontSize: '0.74rem', color: 'rgba(237,237,237,0.3)', fontStyle: 'italic' }}>Results hidden for public view.</div>}

                            {!q.hidden && q.data && (
                                <>
                                    {/* Choice types */}
                                    {q.data.options && q.data.options.map(opt => (
                                        <BarChart key={opt.label} label={opt.label} count={opt.count} pct={opt.pct} />
                                    ))}

                                    {/* Scale */}
                                    {q.data.distribution && (
                                        <div>
                                            <div style={{ fontSize: '0.8rem', color: 'rgba(237,237,237,0.7)', marginBottom: 10 }}>
                                                Average: <strong style={{ color: '#ededed' }}>{q.data.average ?? 'N/A'}</strong>
                                                {' '}<span style={{ color: 'rgba(237,237,237,0.4)', fontSize: '0.7rem' }}>({q.data.count} response{q.data.count !== 1 ? 's' : ''})</span>
                                            </div>
                                            {q.data.distribution.map(d => (
                                                <BarChart key={d.value} label={String(d.value)} count={d.count} pct={d.pct} />
                                            ))}
                                            {(q.data.scaleMinLabel || q.data.scaleMaxLabel) && (
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'rgba(237,237,237,0.35)', marginTop: 4 }}>
                                                    <span>{q.data.scaleMinLabel}</span>
                                                    <span>{q.data.scaleMaxLabel}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Text responses */}
                                    {q.data.responses && (
                                        <div>
                                            <div style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)', marginBottom: 8 }}>
                                                {q.data.responses.length} response{q.data.responses.length !== 1 ? 's' : ''}
                                            </div>
                                            {q.data.responses
                                                .slice(getTextPage(q.questionId) * TEXT_PAGE_SIZE, (getTextPage(q.questionId) + 1) * TEXT_PAGE_SIZE)
                                                .map((r, i) => (
                                                    <div key={i} style={{
                                                        padding: '8px 10px', background: 'rgba(255,255,255,0.03)',
                                                        border: '1px solid rgba(255,255,255,0.05)',
                                                        fontSize: '0.78rem', color: 'rgba(237,237,237,0.8)',
                                                        marginBottom: 4,
                                                    }}>
                                                        {r}
                                                    </div>
                                                ))}
                                            {q.data.responses.length > TEXT_PAGE_SIZE && (
                                                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                                                    <button
                                                        disabled={getTextPage(q.questionId) === 0}
                                                        onClick={() => setQTextPage(q.questionId, getTextPage(q.questionId) - 1)}
                                                        style={{ ...btnGhost, padding: '4px 10px', fontSize: '0.68rem', opacity: getTextPage(q.questionId) === 0 ? 0.4 : 1 }}
                                                    >Prev</button>
                                                    <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)', alignSelf: 'center' }}>
                                                        {getTextPage(q.questionId) + 1} / {Math.ceil(q.data.responses.length / TEXT_PAGE_SIZE)}
                                                    </span>
                                                    <button
                                                        disabled={(getTextPage(q.questionId) + 1) * TEXT_PAGE_SIZE >= q.data.responses.length}
                                                        onClick={() => setQTextPage(q.questionId, getTextPage(q.questionId) + 1)}
                                                        style={{ ...btnGhost, padding: '4px 10px', fontSize: '0.68rem', opacity: (getTextPage(q.questionId) + 1) * TEXT_PAGE_SIZE >= q.data.responses.length ? 0.4 : 1 }}
                                                    >Next</button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

// ── List view ───────────────────────────────────────────────────────────────

function FormRow({
    form,
    onEdit,
    onResults,
    onToggleOpen,
    onDelete,
    onSend,
}: {
    form: FormSerialized
    onEdit: () => void
    onResults: () => void
    onToggleOpen: () => void
    onDelete: () => void
    onSend: () => void
}) {
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/forms/${form._id}` : `/forms/${form._id}`

    return (
        <div style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
            background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)',
            flexWrap: 'wrap',
        }}>
            <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)', marginBottom: 3 }}>
                    {form.title}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{
                        fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
                        padding: '1px 6px',
                        background: form.open ? 'rgba(0,195,100,0.1)' : 'rgba(219,0,29,0.1)',
                        color: form.open ? 'rgb(0,195,100)' : 'var(--red)',
                    }}>
                        {form.open ? 'OPEN' : 'CLOSED'}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)' }}>
                        {form.responseCount} response{form.responseCount !== 1 ? 's' : ''}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.3)' }}>
                        {new Date(form.createdAt).toLocaleDateString()}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.3)' }}>
                        {form.questions.length} question{form.questions.length !== 1 ? 's' : ''}
                    </span>
                </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button onClick={onEdit} style={{ ...btnGhost, padding: '5px 10px', fontSize: '0.65rem' }}>Edit</button>
                <button onClick={onResults} style={{ ...btnGhost, padding: '5px 10px', fontSize: '0.65rem' }}>Results</button>
                <button onClick={() => navigator.clipboard.writeText(shareUrl)} style={{ ...btnGhost, padding: '5px 10px', fontSize: '0.65rem' }}>Copy Link</button>
                <button onClick={onSend} style={{ ...btnGhost, padding: '5px 10px', fontSize: '0.65rem' }}>Send</button>
                <button
                    onClick={onToggleOpen}
                    style={{
                        ...btnGhost,
                        padding: '5px 10px', fontSize: '0.65rem',
                        color: form.open ? 'rgba(219,0,29,0.7)' : 'rgba(0,195,100,0.7)',
                        borderColor: form.open ? 'rgba(219,0,29,0.3)' : 'rgba(0,195,100,0.3)',
                    }}
                >
                    {form.open ? 'Close' : 'Open'}
                </button>
                <button onClick={onDelete} style={{ ...btnDanger, padding: '5px 10px', fontSize: '0.65rem' }}>Delete</button>
            </div>
        </div>
    )
}

// ── Main FormsTab ───────────────────────────────────────────────────────────

type View = 'list' | 'builder' | 'results'

export default function FormsTab() {
    const [view, setView] = useState<View>('list')
    const [forms, setForms] = useState<FormSerialized[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [editingForm, setEditingForm] = useState<FormSerialized | undefined>(undefined)
    const [resultsFormId, setResultsFormId] = useState<string | null>(null)
    const [sendingFormId, setSendingFormId] = useState<string | null>(null)
    const [sendLoading, setSendLoading] = useState(false)
    const [sendMsg, setSendMsg] = useState<{ ok: boolean; text: string } | null>(null)

    const loadForms = useCallback(async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/forms')
            const data = await res.json()
            setForms(data.forms ?? [])
        } catch {
            setError('Failed to load forms')
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { loadForms() }, [loadForms])

    function handleSaved(form: FormSerialized) {
        setForms(prev => {
            const idx = prev.findIndex(f => f._id === form._id)
            if (idx >= 0) {
                const n = [...prev]
                n[idx] = form
                return n
            }
            return [form, ...prev]
        })
        setView('list')
    }

    async function toggleOpen(form: FormSerialized) {
        const res = await fetch(`/api/forms/${form._id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ open: !form.open }),
        })
        if (res.ok) {
            setForms(prev => prev.map(f => f._id === form._id ? { ...f, open: !f.open } : f))
        }
    }

    async function deleteForm(form: FormSerialized) {
        if (!confirm(`Delete "${form.title}"? This cannot be undone.`)) return
        const res = await fetch(`/api/forms/${form._id}`, { method: 'DELETE' })
        if (res.ok) {
            setForms(prev => prev.filter(f => f._id !== form._id))
        }
    }

    async function sendForm(formId: string) {
        setSendLoading(true)
        setSendMsg(null)
        try {
            const res = await fetch(`/api/forms/${formId}/send`, { method: 'POST' })
            const data = await res.json()
            if (res.ok) {
                setSendMsg({ ok: true, text: `Sent to ${data.notified} member${data.notified !== 1 ? 's' : ''}.` })
            } else {
                setSendMsg({ ok: false, text: data.error ?? 'Send failed' })
            }
        } catch {
            setSendMsg({ ok: false, text: 'Network error' })
        } finally {
            setSendLoading(false)
        }
    }

    // ── Send confirmation panel ──────────────────────────────────────────────
    if (sendingFormId) {
        const form = forms.find(f => f._id === sendingFormId)
        return (
            <div style={{ padding: '24px' }}>
                <div style={{ maxWidth: 480 }}>
                    <button onClick={() => { setSendingFormId(null); setSendMsg(null) }} style={{ ...btnGhost, marginBottom: 16 }}>← Back</button>
                    <Typography fontWeight={700} fontSize='0.9rem' letterSpacing={2} style={{ textTransform: 'uppercase', marginBottom: 8 }}>
                        Send Form
                    </Typography>
                    <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.6)', marginBottom: 16 }}>
                        Send &ldquo;{form?.title}&rdquo; to {form?.targetAudience === 'all_members' ? 'all members' : 'targeted roles'}. This will create website notifications for all targeted members.
                    </div>
                    {sendMsg && (
                        <div style={{ color: sendMsg.ok ? 'rgb(0,195,100)' : '#ff4444', fontSize: '0.78rem', marginBottom: 12 }}>
                            {sendMsg.text}
                        </div>
                    )}
                    {!sendMsg?.ok && (
                        <button
                            onClick={() => sendForm(sendingFormId)}
                            disabled={sendLoading}
                            style={{ ...btnPrimary, opacity: sendLoading ? 0.5 : 1 }}
                        >
                            {sendLoading ? 'Sending…' : 'Confirm & Send'}
                        </button>
                    )}
                </div>
            </div>
        )
    }

    if (view === 'results' && resultsFormId) {
        return <ResultsView formId={resultsFormId} onBack={() => { setView('list'); setResultsFormId(null) }} />
    }

    if (view === 'builder') {
        return (
            <FormBuilder
                initial={editingForm}
                onSave={handleSaved}
                onCancel={() => { setView('list'); setEditingForm(undefined) }}
            />
        )
    }

    // List view
    return (
        <div style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                <Typography fontWeight={700} fontSize='0.9rem' letterSpacing={2} style={{ textTransform: 'uppercase', flex: 1 }}>
                    Forms
                </Typography>
                <button
                    onClick={() => { setEditingForm(undefined); setView('builder') }}
                    style={btnPrimary}
                >
                    + Create Form
                </button>
            </div>

            {error && <div style={{ color: '#ff4444', fontSize: '0.8rem', marginBottom: 12 }}>{error}</div>}

            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                    <CircularProgress size={28} style={{ color: RED }} />
                </div>
            ) : forms.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'rgba(237,237,237,0.3)', fontStyle: 'italic', padding: '20px 0' }}>
                    No forms yet. Create one to get started.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {forms.map(form => (
                        <FormRow
                            key={form._id}
                            form={form}
                            onEdit={() => { setEditingForm(form); setView('builder') }}
                            onResults={() => { setResultsFormId(form._id); setView('results') }}
                            onToggleOpen={() => toggleOpen(form)}
                            onDelete={() => deleteForm(form)}
                            onSend={() => { setSendingFormId(form._id); setSendMsg(null) }}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}

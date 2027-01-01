'use client'

import { useCallback, useEffect, useState } from 'react'

// ── Styles ────────────────────────────────────────────────────────────────────

const sectionLabel: React.CSSProperties = {
    fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.16em',
    textTransform: 'uppercase', color: 'var(--txt-3)',
}

const btn = (active = false, danger = false): React.CSSProperties => ({
    padding: '5px 12px', cursor: 'pointer', fontSize: '0.62rem', fontWeight: 700,
    letterSpacing: '0.1em', textTransform: 'uppercase',
    background: danger ? 'rgba(219,0,29,0.18)' : active ? 'rgba(219,0,29,0.18)' : 'transparent',
    border: `1px solid ${danger ? 'rgba(219,0,29,0.5)' : active ? 'var(--red)' : 'var(--line-2)'}`,
    color: danger ? '#ffb3b3' : active ? '#ededed' : 'var(--txt-2)',
    borderRadius: 2,
})

const input: React.CSSProperties = {
    padding: '7px 10px', background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--line-2)', color: 'inherit',
    fontSize: '0.82rem', fontFamily: 'inherit', width: '100%', boxSizing: 'border-box',
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface CompositionView {
    _id: string
    workshopUrl: string
    name: string
    author: string
    thumbnailUrl: string
    description: string
    addedBy: string
    addedAt: string
    updatedAt: string
    updatedBy: string
}

interface FormState {
    workshopUrl: string
    name: string
    author: string
    thumbnailUrl: string
    description: string
}

const EMPTY_FORM: FormState = { workshopUrl: '', name: '', author: '', thumbnailUrl: '', description: '' }

// ── Main component ────────────────────────────────────────────────────────────

export default function EdenCompositionsTab() {
    const [compositions, setCompositions] = useState<CompositionView[]>([])
    const [isLead, setIsLead] = useState(false)
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Add / Edit form
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [form, setForm] = useState<FormState>(EMPTY_FORM)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)

    // Expanded card
    const [expandedId, setExpandedId] = useState<string | null>(null)

    const load = useCallback((q?: string) => {
        setLoading(true)
        const url = q ? `/api/j2/compositions?search=${encodeURIComponent(q)}` : '/api/j2/compositions'
        fetch(url)
            .then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
            .then(d => { setCompositions(d.compositions ?? []); setIsLead(!!d.isLead); setError(null) })
            .catch(() => setError('Could not load compositions.'))
            .finally(() => setLoading(false))
    }, [])

    useEffect(() => { load() }, [load])

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => load(search || undefined), 300)
        return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search])

    const openAdd = () => {
        setEditingId(null)
        setForm(EMPTY_FORM)
        setFormError(null)
        setShowForm(true)
    }

    const openEdit = (comp: CompositionView) => {
        setEditingId(comp._id)
        setForm({
            workshopUrl: comp.workshopUrl,
            name: comp.name,
            author: comp.author,
            thumbnailUrl: comp.thumbnailUrl,
            description: comp.description,
        })
        setFormError(null)
        setShowForm(true)
        setExpandedId(null)
    }

    const closeForm = () => { setShowForm(false); setEditingId(null); setForm(EMPTY_FORM); setFormError(null) }

    const handleSubmit = async () => {
        setSubmitting(true)
        setFormError(null)
        const payload = {
            workshopUrl: form.workshopUrl.trim(),
            name: form.name.trim(),
            author: form.author.trim(),
            thumbnailUrl: form.thumbnailUrl.trim(),
            description: form.description.trim(),
        }
        const url = editingId ? `/api/j2/compositions/${editingId}` : '/api/j2/compositions'
        const method = editingId ? 'PATCH' : 'POST'
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null)
        if (!res?.ok) {
            const info = await res?.json().catch(() => null)
            setFormError(info?.error ?? 'Could not save.')
            setSubmitting(false)
            return
        }
        closeForm()
        load(search || undefined)
        setSubmitting(false)
    }

    const handleDelete = async (id: string) => {
        if (!window.confirm('Delete this composition? This cannot be undone.')) return
        const res = await fetch(`/api/j2/compositions/${id}`, { method: 'DELETE' }).catch(() => null)
        if (!res?.ok) { alert('Delete failed.'); return }
        setExpandedId(null)
        load(search || undefined)
    }

    const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })

    return (
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Toolbar */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                    style={{ ...input, width: 280 }}
                    placeholder='Search compositions…'
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <button type='button' style={btn(true)} onClick={openAdd}>+ Add Composition</button>
            </div>

            {/* Form */}
            {showForm && (
                <div style={{ border: '1px solid var(--line-2)', padding: 16, background: 'rgba(255,255,255,0.03)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span style={{ ...sectionLabel, fontSize: '0.65rem' }}>{editingId ? 'Edit Composition' : 'Add Composition'}</span>
                    {formError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{formError}</p>}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Workshop URL (optional)</span>
                            <input style={input} value={form.workshopUrl} onChange={e => setForm(f => ({ ...f, workshopUrl: e.target.value }))} placeholder='https://steamcommunity.com/sharedfiles/filedetails/?id=…' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Name</span>
                            <input style={input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder='Composition name' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Author</span>
                            <input style={input} value={form.author} onChange={e => setForm(f => ({ ...f, author: e.target.value }))} placeholder='Author / creator' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Thumbnail URL</span>
                            <input style={input} value={form.thumbnailUrl} onChange={e => setForm(f => ({ ...f, thumbnailUrl: e.target.value }))} placeholder='Leave blank to auto-pull from Workshop' />
                        </label>
                    </div>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={sectionLabel}>Description</span>
                        <textarea style={{ ...input, minHeight: 80, resize: 'vertical' }} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder='What this composition is used for' />
                    </label>

                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type='button' style={btn(true)} disabled={submitting} onClick={handleSubmit}>
                            {submitting ? 'Saving…' : editingId ? 'Save Changes' : 'Add Composition'}
                        </button>
                        <button type='button' style={btn()} onClick={closeForm}>Cancel</button>
                    </div>
                </div>
            )}

            {/* Content */}
            {error && <p style={{ color: '#ff8a80', fontSize: '0.85rem' }}>{error}</p>}
            {loading && !compositions.length && <p style={{ color: 'var(--txt-3)', fontSize: '0.85rem' }}>Loading…</p>}
            {!loading && !compositions.length && !error && (
                <p style={{ color: 'var(--txt-3)', fontSize: '0.85rem' }}>No compositions found. Add one using the button above.</p>
            )}

            {/* Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {compositions.map(comp => {
                    const expanded = expandedId === comp._id
                    return (
                        <div
                            key={comp._id}
                            style={{
                                border: `1px solid ${expanded ? 'var(--red)' : 'var(--line-2)'}`,
                                background: expanded ? 'rgba(219,0,29,0.06)' : 'rgba(255,255,255,0.03)',
                                display: 'flex', flexDirection: 'column', gap: 0,
                                cursor: 'pointer',
                                transition: 'border-color 0.12s',
                            }}
                            onClick={() => setExpandedId(expanded ? null : comp._id)}
                        >
                            {/* Thumbnail */}
                            {comp.thumbnailUrl && (
                                <div style={{ width: '100%', aspectRatio: '16/9', overflow: 'hidden', background: 'rgba(0,0,0,0.4)' }}>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={comp.thumbnailUrl} alt={comp.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                </div>
                            )}

                            <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1.3 }}>{comp.name}</span>
                                <span style={{ fontSize: '0.72rem', color: 'var(--txt-3)' }}>By {comp.author}</span>

                                {/* Expanded detail */}
                                {expanded && (
                                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }} onClick={e => e.stopPropagation()}>
                                        {comp.description && (
                                            <div>
                                                <span style={sectionLabel}>Description</span>
                                                <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--txt-2)', lineHeight: 1.5 }}>{comp.description}</p>
                                            </div>
                                        )}
                                        <span style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>Added {fmtDate(comp.addedAt)}</span>
                                        {comp.workshopUrl && (
                                            <a
                                                href={comp.workshopUrl}
                                                target='_blank'
                                                rel='noopener noreferrer'
                                                style={{ fontSize: '0.72rem', color: 'var(--txt-2)', textDecoration: 'underline' }}
                                                onClick={e => e.stopPropagation()}
                                            >
                                                Steam Workshop ↗
                                            </a>
                                        )}
                                        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                                            <button type='button' style={btn()} onClick={() => openEdit(comp)}>Edit</button>
                                            {isLead && (
                                                <button type='button' style={btn(false, true)} onClick={() => handleDelete(comp._id)}>Delete</button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

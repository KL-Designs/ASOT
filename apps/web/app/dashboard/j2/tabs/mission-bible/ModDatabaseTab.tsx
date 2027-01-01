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

const FLAG_COLOURS: Record<string, string> = {
    Essential:   'rgba(76,175,80,0.25)',
    Optional:    'rgba(33,150,243,0.25)',
    Deprecated:  'rgba(255,152,0,0.25)',
    Untested:    'rgba(120,120,120,0.25)',
}
const FLAG_BORDER: Record<string, string> = {
    Essential:   'rgba(76,175,80,0.6)',
    Optional:    'rgba(33,150,243,0.6)',
    Deprecated:  'rgba(255,152,0,0.6)',
    Untested:    'rgba(180,180,180,0.4)',
}

const ALL_FLAGS = ['Essential', 'Optional', 'Deprecated', 'Untested']

// ── Types ─────────────────────────────────────────────────────────────────────

interface ModView {
    _id: string
    workshopUrl: string
    name: string
    thumbnailUrl: string
    pros: string[]
    cons: string[]
    notes: string
    flags: string[]
    lastUsed: string | null
    addedBy: string
    addedAt: string
    updatedAt: string
    updatedBy: string
}

interface FormState {
    workshopUrl: string
    name: string
    thumbnailUrl: string
    pros: string
    cons: string
    notes: string
    flags: string[]
    lastUsed: string
}

const EMPTY_FORM: FormState = {
    workshopUrl: '', name: '', thumbnailUrl: '',
    pros: '', cons: '', notes: '',
    flags: [], lastUsed: '',
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ModDatabaseTab() {
    const [mods, setMods] = useState<ModView[]>([])
    const [isLead, setIsLead] = useState(false)
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Add / Edit form
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [form, setForm] = useState<FormState>(EMPTY_FORM)
    const [autoFilling, setAutoFilling] = useState(false)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)

    // Expanded card
    const [expandedId, setExpandedId] = useState<string | null>(null)

    const load = useCallback((q?: string) => {
        setLoading(true)
        const url = q ? `/api/j2/mods?search=${encodeURIComponent(q)}` : '/api/j2/mods'
        fetch(url)
            .then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
            .then(d => { setMods(d.mods ?? []); setIsLead(!!d.isLead); setError(null) })
            .catch(() => setError('Could not load the mod database.'))
            .finally(() => setLoading(false))
    }, [])

    useEffect(() => { load() }, [load])

    // Debounce search
    useEffect(() => {
        const t = setTimeout(() => load(search || undefined), 300)
        return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search])

    // Auto-fill name + thumbnail from Workshop URL
    const handleWorkshopUrlBlur = async () => {
        if (!form.workshopUrl.includes('steamcommunity.com')) return
        if (form.name && form.thumbnailUrl) return // already filled
        setAutoFilling(true)
        try {
            const res = await fetch('/api/j2/mods', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // Send a probe: if no name given, server tries to fill it.
                body: JSON.stringify({ workshopUrl: form.workshopUrl, name: form.name || undefined, thumbnailUrl: form.thumbnailUrl || undefined, _probe: true }),
            })
            // We do NOT actually want to create — just preview. Use a separate
            // lightweight endpoint if desired. For now we skip auto-fill on the
            // client to avoid double-creates, and let the server fill on submit.
        } catch { /* ignore */ }
        setAutoFilling(false)
    }

    const openAdd = () => {
        setEditingId(null)
        setForm(EMPTY_FORM)
        setFormError(null)
        setShowForm(true)
    }

    const openEdit = (mod: ModView) => {
        setEditingId(mod._id)
        setForm({
            workshopUrl: mod.workshopUrl,
            name: mod.name,
            thumbnailUrl: mod.thumbnailUrl,
            pros: mod.pros.join('\n'),
            cons: mod.cons.join('\n'),
            notes: mod.notes,
            flags: [...mod.flags],
            lastUsed: mod.lastUsed ? mod.lastUsed.slice(0, 10) : '',
        })
        setFormError(null)
        setShowForm(true)
        setExpandedId(null)
    }

    const closeForm = () => { setShowForm(false); setEditingId(null); setForm(EMPTY_FORM); setFormError(null) }

    const toggleFlag = (flag: string) => {
        setForm(f => ({
            ...f,
            flags: f.flags.includes(flag) ? f.flags.filter(x => x !== flag) : [...f.flags, flag],
        }))
    }

    const handleSubmit = async () => {
        setSubmitting(true)
        setFormError(null)
        const payload = {
            workshopUrl: form.workshopUrl.trim(),
            name: form.name.trim(),
            thumbnailUrl: form.thumbnailUrl.trim(),
            pros: form.pros.split('\n').map(s => s.trim()).filter(Boolean),
            cons: form.cons.split('\n').map(s => s.trim()).filter(Boolean),
            notes: form.notes.trim(),
            flags: form.flags,
            lastUsed: form.lastUsed || null,
        }
        const url = editingId ? `/api/j2/mods/${editingId}` : '/api/j2/mods'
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
        if (!window.confirm('Delete this mod entry? This cannot be undone.')) return
        const res = await fetch(`/api/j2/mods/${id}`, { method: 'DELETE' }).catch(() => null)
        if (!res?.ok) { alert('Delete failed.'); return }
        setExpandedId(null)
        load(search || undefined)
    }

    const fmtDate = (iso: string | null) => iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

    return (
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Toolbar */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                    style={{ ...input, width: 280 }}
                    placeholder='Search mods…'
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <button type='button' style={btn(true)} onClick={openAdd}>+ Add Mod</button>
            </div>

            {/* Form */}
            {showForm && (
                <div style={{ border: '1px solid var(--line-2)', padding: 16, background: 'rgba(255,255,255,0.03)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span style={{ ...sectionLabel, fontSize: '0.65rem' }}>{editingId ? 'Edit Mod' : 'Add Mod'}</span>
                    {formError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{formError}</p>}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Workshop URL</span>
                            <input style={input} value={form.workshopUrl} onChange={e => setForm(f => ({ ...f, workshopUrl: e.target.value }))} onBlur={handleWorkshopUrlBlur} placeholder='https://steamcommunity.com/sharedfiles/filedetails/?id=…' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Name {autoFilling && <span style={{ color: 'var(--txt-3)' }}>(auto-filling…)</span>}</span>
                            <input style={input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder='Mod name' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Thumbnail URL</span>
                            <input style={input} value={form.thumbnailUrl} onChange={e => setForm(f => ({ ...f, thumbnailUrl: e.target.value }))} placeholder='Leave blank to auto-pull from Workshop' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Last Used</span>
                            <input type='date' style={input} value={form.lastUsed} onChange={e => setForm(f => ({ ...f, lastUsed: e.target.value }))} />
                        </label>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Pros (one per line)</span>
                            <textarea style={{ ...input, minHeight: 80, resize: 'vertical' }} value={form.pros} onChange={e => setForm(f => ({ ...f, pros: e.target.value }))} placeholder='One pro per line' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Cons (one per line)</span>
                            <textarea style={{ ...input, minHeight: 80, resize: 'vertical' }} value={form.cons} onChange={e => setForm(f => ({ ...f, cons: e.target.value }))} placeholder='One con per line' />
                        </label>
                    </div>

                    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span style={sectionLabel}>Notes</span>
                        <textarea style={{ ...input, minHeight: 60, resize: 'vertical' }} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder='Any additional notes' />
                    </label>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span style={sectionLabel}>Flags</span>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {ALL_FLAGS.map(flag => (
                                <label key={flag} style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer', fontSize: '0.78rem' }}>
                                    <input type='checkbox' checked={form.flags.includes(flag)} onChange={() => toggleFlag(flag)} />
                                    {flag}
                                </label>
                            ))}
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type='button' style={btn(true)} disabled={submitting} onClick={handleSubmit}>
                            {submitting ? 'Saving…' : editingId ? 'Save Changes' : 'Add Mod'}
                        </button>
                        <button type='button' style={btn()} onClick={closeForm}>Cancel</button>
                    </div>
                </div>
            )}

            {/* Content */}
            {error && <p style={{ color: '#ff8a80', fontSize: '0.85rem' }}>{error}</p>}
            {loading && !mods.length && <p style={{ color: 'var(--txt-3)', fontSize: '0.85rem' }}>Loading…</p>}
            {!loading && !mods.length && !error && (
                <p style={{ color: 'var(--txt-3)', fontSize: '0.85rem' }}>No mods found. Add one using the button above.</p>
            )}

            {/* Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {mods.map(mod => {
                    const expanded = expandedId === mod._id
                    return (
                        <div
                            key={mod._id}
                            style={{
                                border: `1px solid ${expanded ? 'var(--red)' : 'var(--line-2)'}`,
                                background: expanded ? 'rgba(219,0,29,0.06)' : 'rgba(255,255,255,0.03)',
                                display: 'flex', flexDirection: 'column', gap: 0,
                                cursor: 'pointer',
                                transition: 'border-color 0.12s',
                            }}
                            onClick={() => setExpandedId(expanded ? null : mod._id)}
                        >
                            {/* Thumbnail */}
                            {mod.thumbnailUrl && (
                                <div style={{ width: '100%', aspectRatio: '16/9', overflow: 'hidden', background: 'rgba(0,0,0,0.4)' }}>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={mod.thumbnailUrl} alt={mod.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                </div>
                            )}

                            <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1.3 }}>{mod.name}</span>

                                {/* Flags */}
                                {mod.flags.length > 0 && (
                                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                        {mod.flags.map(f => (
                                            <span key={f} style={{
                                                fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.1em',
                                                textTransform: 'uppercase', padding: '2px 7px',
                                                background: FLAG_COLOURS[f] ?? 'rgba(120,120,120,0.2)',
                                                border: `1px solid ${FLAG_BORDER[f] ?? 'rgba(180,180,180,0.4)'}`,
                                                color: 'var(--foreground)',
                                            }}>{f}</span>
                                        ))}
                                    </div>
                                )}

                                <span style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>
                                    Last used: {fmtDate(mod.lastUsed)}
                                </span>

                                {/* Expanded detail */}
                                {expanded && (
                                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }} onClick={e => e.stopPropagation()}>
                                        {mod.pros.length > 0 && (
                                            <div>
                                                <span style={{ ...sectionLabel, color: 'rgba(76,175,80,0.8)' }}>Pros</span>
                                                <ul style={{ margin: '4px 0 0', padding: '0 0 0 16px' }}>
                                                    {mod.pros.map((p, i) => <li key={i} style={{ fontSize: '0.78rem', color: 'var(--txt-2)', marginBottom: 2 }}>{p}</li>)}
                                                </ul>
                                            </div>
                                        )}
                                        {mod.cons.length > 0 && (
                                            <div>
                                                <span style={{ ...sectionLabel, color: 'rgba(219,0,29,0.8)' }}>Cons</span>
                                                <ul style={{ margin: '4px 0 0', padding: '0 0 0 16px' }}>
                                                    {mod.cons.map((c, i) => <li key={i} style={{ fontSize: '0.78rem', color: 'var(--txt-2)', marginBottom: 2 }}>{c}</li>)}
                                                </ul>
                                            </div>
                                        )}
                                        {mod.notes && (
                                            <div>
                                                <span style={sectionLabel}>Notes</span>
                                                <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--txt-2)', lineHeight: 1.5 }}>{mod.notes}</p>
                                            </div>
                                        )}
                                        {mod.workshopUrl && (
                                            <a
                                                href={mod.workshopUrl}
                                                target='_blank'
                                                rel='noopener noreferrer'
                                                style={{ fontSize: '0.72rem', color: 'var(--txt-2)', textDecoration: 'underline' }}
                                                onClick={e => e.stopPropagation()}
                                            >
                                                Steam Workshop ↗
                                            </a>
                                        )}
                                        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                                            <button type='button' style={btn()} onClick={() => openEdit(mod)}>Edit</button>
                                            {isLead && (
                                                <button type='button' style={btn(false, true)} onClick={() => handleDelete(mod._id)}>Delete</button>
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

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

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

const overlay: React.CSSProperties = {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 1000,
}

const modal: React.CSSProperties = {
    background: 'var(--bg-2, #1a1a1a)', border: '1px solid var(--line-2)',
    padding: 24, width: '100%', maxWidth: 600, maxHeight: '90vh',
    overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14,
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface CompositionView {
    _id: string
    workshopUrl: string
    workshopId?: string
    name: string
    author: string
    thumbnailUrl: string
    description: string
    tags?: string[]
    lastWorkshopSync?: string | null
    addedBy: string
    addedAt: string
    updatedAt: string
    updatedBy: string
}

type CompSortKey = 'alpha-asc' | 'alpha-desc' | 'date-added' | 'last-update'

interface FormState {
    workshopUrl: string
    workshopId: string
    name: string
    author: string
    thumbnailUrl: string
    description: string
}

const EMPTY_FORM: FormState = { workshopUrl: '', workshopId: '', name: '', author: '', thumbnailUrl: '', description: '' }

// ── Import Modal ──────────────────────────────────────────────────────────────

function ImportModal({
    onClose,
    onSaved,
}: {
    onClose: () => void
    onSaved: () => void
}) {
    const [tab, setTab] = useState<'url' | 'file'>('url')

    // URL tab state
    const [urlInput, setUrlInput] = useState('')
    const [fetchingMeta, setFetchingMeta] = useState(false)
    const [fetchError, setFetchError] = useState<string | null>(null)
    const [preview, setPreview] = useState<{
        name: string; thumbnailUrl: string; workshopUrl: string; workshopId: string; author: string; tags: string[]
    } | null>(null)
    const [editedPreview, setEditedPreview] = useState<{
        name: string; thumbnailUrl: string; author: string; description: string
    }>({ name: '', thumbnailUrl: '', author: '', description: '' })
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)

    // File tab state
    const fileRef = useRef<HTMLInputElement>(null)
    const [fileForm, setFileForm] = useState<{ name: string; author: string; description: string }>({ name: '', author: '', description: '' })
    const [fileSaving, setFileSaving] = useState(false)
    const [fileSaveError, setFileSaveError] = useState<string | null>(null)

    // ── URL tab handlers ──

    const handleFetchMeta = async () => {
        if (!urlInput.trim()) return
        setFetchingMeta(true)
        setFetchError(null)
        setPreview(null)
        // Re-use the mods fetch-metadata endpoint — same Steam API, same shape
        try {
            const res = await fetch('/api/j2/mods/fetch-metadata', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: urlInput.trim() }),
            })
            const data = await res.json() as { name?: string; thumbnailUrl?: string; workshopUrl?: string; workshopId?: string; author?: string; tags?: string[]; error?: string }
            if (!res.ok) { setFetchError(data.error ?? 'Failed to fetch metadata.'); return }
            setPreview({ name: data.name ?? '', thumbnailUrl: data.thumbnailUrl ?? '', workshopUrl: data.workshopUrl ?? '', workshopId: data.workshopId ?? '', author: data.author ?? '', tags: data.tags ?? [] })
            setEditedPreview({ name: data.name ?? '', thumbnailUrl: data.thumbnailUrl ?? '', author: data.author ?? '', description: '' })
        } catch {
            setFetchError('Network error.')
        } finally {
            setFetchingMeta(false)
        }
    }

    const handleUrlChange = (v: string) => {
        setUrlInput(v)
        setPreview(null)
        setFetchError(null)
    }

    const handleSaveUrl = async () => {
        if (!preview) return
        setSaving(true)
        setSaveError(null)
        const payload = {
            workshopUrl: preview.workshopUrl,
            workshopId: preview.workshopId,
            name: editedPreview.name.trim() || preview.name,
            author: editedPreview.author.trim(),
            thumbnailUrl: editedPreview.thumbnailUrl.trim(),
            description: editedPreview.description.trim(),
            tags: preview.tags,
        }
        try {
            const res = await fetch('/api/j2/compositions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })
            const data = await res.json()
            if (!res.ok) { setSaveError(data.error ?? 'Could not save.'); setSaving(false); return }
            onSaved()
            onClose()
        } catch {
            setSaveError('Network error.')
            setSaving(false)
        }
    }

    // ── File tab handlers ──

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        // Derive a default composition name from the filename (strip extension)
        const base = file.name.replace(/\.(sqf|zip|pbo)$/i, '').replace(/[_-]/g, ' ').trim()
        setFileForm(f => ({ ...f, name: base }))
    }

    const handleSaveFile = async () => {
        if (!fileForm.name.trim() || !fileForm.author.trim()) {
            setFileSaveError('Name and Author are required.')
            return
        }
        setFileSaving(true)
        setFileSaveError(null)
        const payload = {
            name: fileForm.name.trim(),
            author: fileForm.author.trim(),
            description: fileForm.description.trim(),
            workshopUrl: '',
            thumbnailUrl: '',
        }
        try {
            const res = await fetch('/api/j2/compositions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            })
            const data = await res.json()
            if (!res.ok) { setFileSaveError(data.error ?? 'Could not save.'); setFileSaving(false); return }
            onSaved()
            onClose()
        } catch {
            setFileSaveError('Network error.')
            setFileSaving(false)
        }
    }

    return (
        <div style={overlay} onClick={onClose}>
            <div style={modal} onClick={e => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ ...sectionLabel, fontSize: '0.65rem' }}>Add Composition</span>
                    <button type='button' style={btn()} onClick={onClose}>Close</button>
                </div>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid var(--line-2)' }}>
                    {(['url', 'file'] as const).map(t => (
                        <button
                            key={t}
                            type='button'
                            onClick={() => setTab(t)}
                            style={{
                                padding: '6px 14px', cursor: 'pointer', fontSize: '0.65rem',
                                fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
                                background: 'transparent', border: 'none',
                                borderBottom: tab === t ? '2px solid var(--red)' : '2px solid transparent',
                                color: tab === t ? 'var(--foreground)' : 'var(--txt-3)',
                            }}
                        >
                            {t === 'url' ? 'Workshop URL' : 'Upload File'}
                        </button>
                    ))}
                </div>

                {/* Tab: Workshop URL */}
                {tab === 'url' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Paste a Steam Workshop URL</span>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <input
                                    style={{ ...input, flex: 1 }}
                                    value={urlInput}
                                    onChange={e => handleUrlChange(e.target.value)}
                                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void handleFetchMeta() } }}
                                    placeholder='https://steamcommunity.com/sharedfiles/filedetails/?id=…'
                                />
                                <button type='button' style={btn(true)} onClick={() => void handleFetchMeta()} disabled={fetchingMeta || !urlInput.trim()}>
                                    {fetchingMeta ? '…' : 'Fetch'}
                                </button>
                            </div>
                        </label>

                        {fetchError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{fetchError}</p>}

                        {preview && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                                    {editedPreview.thumbnailUrl && (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={editedPreview.thumbnailUrl}
                                            alt={editedPreview.name}
                                            style={{ width: 100, height: 56, objectFit: 'cover', border: '1px solid var(--line-2)', flexShrink: 0 }}
                                        />
                                    )}
                                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                        <span style={sectionLabel}>Workshop item found</span>
                                        <span style={{ fontSize: '0.78rem', color: 'var(--txt-2)' }}>{preview.workshopUrl}</span>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <span style={sectionLabel}>Name</span>
                                        <input style={input} value={editedPreview.name} onChange={e => setEditedPreview(p => ({ ...p, name: e.target.value }))} />
                                    </label>
                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <span style={sectionLabel}>Author</span>
                                        <input style={input} value={editedPreview.author} onChange={e => setEditedPreview(p => ({ ...p, author: e.target.value }))} />
                                    </label>
                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>
                                        <span style={sectionLabel}>Thumbnail URL</span>
                                        <input style={input} value={editedPreview.thumbnailUrl} onChange={e => setEditedPreview(p => ({ ...p, thumbnailUrl: e.target.value }))} />
                                    </label>
                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>
                                        <span style={sectionLabel}>Description</span>
                                        <textarea style={{ ...input, minHeight: 60, resize: 'vertical' }} value={editedPreview.description} onChange={e => setEditedPreview(p => ({ ...p, description: e.target.value }))} placeholder='What this composition is used for' />
                                    </label>
                                    {preview.tags.length > 0 && (
                                        <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 4 }}>
                                            <span style={sectionLabel}>Steam Tags (stored automatically)</span>
                                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                                {preview.tags.map(t => (
                                                    <span key={t} style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '2px 7px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--line-2)', color: 'var(--txt-2)' }}>{t}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {saveError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{saveError}</p>}
                                <button type='button' style={btn(true)} onClick={() => void handleSaveUrl()} disabled={saving}>
                                    {saving ? 'Saving…' : 'Add Composition'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Tab: Upload File */}
                {tab === 'file' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Composition file (.sqf or .zip)</span>
                            <input
                                ref={fileRef}
                                type='file'
                                accept='.sqf,.zip,.pbo'
                                style={{ ...input, padding: '5px 10px' }}
                                onChange={handleFileChange}
                            />
                        </label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={sectionLabel}>Name</span>
                                <input style={input} value={fileForm.name} onChange={e => setFileForm(f => ({ ...f, name: e.target.value }))} placeholder='Composition name' />
                            </label>
                            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={sectionLabel}>Author</span>
                                <input style={input} value={fileForm.author} onChange={e => setFileForm(f => ({ ...f, author: e.target.value }))} placeholder='Author / creator' />
                            </label>
                            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>
                                <span style={sectionLabel}>Description</span>
                                <textarea style={{ ...input, minHeight: 60, resize: 'vertical' }} value={fileForm.description} onChange={e => setFileForm(f => ({ ...f, description: e.target.value }))} placeholder='What this composition is used for' />
                            </label>
                        </div>
                        {fileSaveError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{fileSaveError}</p>}
                        <button type='button' style={btn(true)} onClick={() => void handleSaveFile()} disabled={fileSaving}>
                            {fileSaving ? 'Saving…' : 'Add Composition'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function EdenCompositionsTab() {
    const [compositions, setCompositions] = useState<CompositionView[]>([])
    const [isLead, setIsLead] = useState(false)
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Sort
    const [sortKey, setSortKey] = useState<CompSortKey>('alpha-asc')

    // Import modal
    const [showImport, setShowImport] = useState(false)

    // Edit form
    const [showForm, setShowForm] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [form, setForm] = useState<FormState>(EMPTY_FORM)
    const [submitting, setSubmitting] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)

    // Expanded card
    const [expandedId, setExpandedId] = useState<string | null>(null)

    // Detail modal (double-click)
    const [detailComp, setDetailComp] = useState<CompositionView | null>(null)

    // Confirm modal
    const [confirmModal, setConfirmModal] = useState<{ open: boolean; message: string; onConfirm: () => void }>({ open: false, message: '', onConfirm: () => {} })
    function showConfirm(message: string, onConfirm: () => void) {
        setConfirmModal({ open: true, message, onConfirm })
    }

    // Sync Now
    const [syncing, setSyncing] = useState(false)
    const [syncMsg, setSyncMsg] = useState<string | null>(null)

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

    const openEdit = (comp: CompositionView) => {
        setEditingId(comp._id)
        setForm({
            workshopUrl: comp.workshopUrl,
            workshopId: comp.workshopId ?? '',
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
        if (!editingId) return
        setSubmitting(true)
        setFormError(null)
        const payload = {
            workshopUrl: form.workshopUrl.trim(),
            workshopId: form.workshopId.trim(),
            name: form.name.trim(),
            author: form.author.trim(),
            thumbnailUrl: form.thumbnailUrl.trim(),
            description: form.description.trim(),
        }
        const res = await fetch(`/api/j2/compositions/${editingId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null)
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

    const handleDelete = (id: string) => {
        showConfirm('Delete this composition? This cannot be undone.', async () => {
            const res = await fetch(`/api/j2/compositions/${id}`, { method: 'DELETE' }).catch(() => null)
            if (!res?.ok) { alert('Delete failed.'); return }
            setExpandedId(null)
            setDetailComp(null)
            load(search || undefined)
        })
    }

    const handleSyncNow = async () => {
        setSyncing(true)
        setSyncMsg(null)
        try {
            const res = await fetch('/api/j2/workshop-sync', { method: 'POST' })
            const data = await res.json() as { updated?: number; error?: string }
            if (!res.ok) { setSyncMsg(data.error ?? 'Sync failed.'); return }
            setSyncMsg(`Synced — ${data.updated ?? 0} item(s) updated.`)
            load(search || undefined)
        } catch {
            setSyncMsg('Network error.')
        } finally {
            setSyncing(false)
        }
    }

    const fmtDate = (iso: string | null | undefined) =>
        iso ? new Date(iso).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

    const displayedCompositions = compositions.slice().sort((a, b) => {
        if (sortKey === 'alpha-asc') return a.name.localeCompare(b.name)
        if (sortKey === 'alpha-desc') return b.name.localeCompare(a.name)
        if (sortKey === 'date-added') return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime()
        if (sortKey === 'last-update') {
            const at = a.lastWorkshopSync ? new Date(a.lastWorkshopSync).getTime() : 0
            const bt = b.lastWorkshopSync ? new Date(b.lastWorkshopSync).getTime() : 0
            return bt - at
        }
        return 0
    })

    return (
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Confirm modal */}
            {confirmModal.open && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ background: '#111', border: '1px solid var(--line-2)', borderTop: '2px solid rgba(219,0,29,0.5)', padding: '24px 28px', maxWidth: 440, width: '90%' }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)', marginBottom: 16, lineHeight: 1.5 }}>{confirmModal.message}</div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button onClick={() => setConfirmModal(m => ({ ...m, open: false }))} style={{ padding: '7px 18px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(237,237,237,0.5)', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em' }}>CANCEL</button>
                            <button onClick={() => { setConfirmModal(m => ({ ...m, open: false })); confirmModal.onConfirm() }} style={{ padding: '7px 18px', background: 'rgba(219,0,29,0.12)', border: '1px solid rgba(219,0,29,0.45)', color: 'rgba(219,0,29,0.9)', cursor: 'pointer', fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.08em' }}>DELETE</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Detail modal (double-click) */}
            {detailComp && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setDetailComp(null)}>
                    <div style={{ background: 'var(--bg-2, #1a1a1a)', border: '1px solid var(--line-2)', padding: 28, width: '100%', maxWidth: 720, maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                                {detailComp.thumbnailUrl && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={detailComp.thumbnailUrl} alt={detailComp.name} style={{ width: 160, height: 90, objectFit: 'cover', border: '1px solid var(--line-2)', flexShrink: 0 }} />
                                )}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1.3, marginBottom: 4 }}>{detailComp.name}</div>
                                    <div style={{ fontSize: '0.78rem', color: 'var(--txt-3)' }}>By {detailComp.author}</div>
                                </div>
                            </div>
                            <button onClick={() => setDetailComp(null)} style={{ background: 'none', border: 'none', color: 'rgba(237,237,237,0.4)', cursor: 'pointer', fontSize: '1.3rem', lineHeight: 1, padding: '0 4px', flexShrink: 0 }}>×</button>
                        </div>

                        {detailComp.description && (
                            <div>
                                <span style={sectionLabel}>Description</span>
                                <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--txt-2)', lineHeight: 1.6 }}>{detailComp.description}</p>
                            </div>
                        )}

                        {(detailComp.tags ?? []).length > 0 && (
                            <div>
                                <span style={sectionLabel}>Steam Tags</span>
                                <div style={{ marginTop: 5, display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                                    {(detailComp.tags ?? []).map(t => (
                                        <span key={t} style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '2px 7px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--line-2)', color: 'var(--txt-2)' }}>{t}</span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            <div>
                                <span style={sectionLabel}>Added</span>
                                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--txt-2)' }}>{fmtDate(detailComp.addedAt)}</p>
                            </div>
                            <div>
                                <span style={sectionLabel}>Last Workshop Update</span>
                                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--txt-2)' }}>{detailComp.lastWorkshopSync ? fmtDate(detailComp.lastWorkshopSync) : 'Never'}</p>
                            </div>
                        </div>

                        {detailComp.workshopUrl && (
                            <a href={detailComp.workshopUrl} target='_blank' rel='noopener noreferrer' style={{ fontSize: '0.78rem', color: 'var(--txt-2)', textDecoration: 'underline' }}>
                                Steam Workshop ↗
                            </a>
                        )}

                        <div style={{ display: 'flex', gap: 8 }}>
                            <button type='button' style={btn()} onClick={() => { openEdit(detailComp); setDetailComp(null) }}>Edit</button>
                            {isLead && (
                                <button type='button' style={btn(false, true)} onClick={() => handleDelete(detailComp._id)}>Delete</button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Toolbar */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                    style={{ ...input, width: 280 }}
                    placeholder='Search compositions…'
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <select
                    value={sortKey}
                    onChange={e => setSortKey(e.target.value as CompSortKey)}
                    style={{ ...input, width: 'auto', padding: '4px 8px', fontSize: '0.72rem', cursor: 'pointer' }}
                >
                    <option value='alpha-asc'>Alphabetical A–Z</option>
                    <option value='alpha-desc'>Alphabetical Z–A</option>
                    <option value='date-added'>Date Added (newest first)</option>
                    <option value='last-update'>Last Workshop Update (most recent first)</option>
                </select>
                <button type='button' style={btn(true)} onClick={() => setShowImport(true)}>+ Add Composition</button>
                {isLead && (
                    <button type='button' style={btn()} onClick={() => void handleSyncNow()} disabled={syncing}>
                        {syncing ? 'Syncing…' : 'Sync Now'}
                    </button>
                )}
                {syncMsg && <span style={{ fontSize: '0.72rem', color: 'var(--txt-3)' }}>{syncMsg}</span>}
            </div>

            {/* Import Modal */}
            {showImport && (
                <ImportModal
                    onClose={() => setShowImport(false)}
                    onSaved={() => load(search || undefined)}
                />
            )}

            {/* Edit Form */}
            {showForm && editingId && (
                <div style={{ border: '1px solid var(--line-2)', padding: 16, background: 'rgba(255,255,255,0.03)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span style={{ ...sectionLabel, fontSize: '0.65rem' }}>Edit Composition</span>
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
                        <button type='button' style={btn(true)} disabled={submitting} onClick={() => void handleSubmit()}>
                            {submitting ? 'Saving…' : 'Save Changes'}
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
                {displayedCompositions.map(comp => {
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
                            onDoubleClick={e => { e.stopPropagation(); setDetailComp(comp) }}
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

                                {comp.lastWorkshopSync && (
                                    <span style={{ fontSize: '0.63rem', color: 'var(--txt-3)' }}>
                                        Last synced: {fmtDate(comp.lastWorkshopSync)}
                                    </span>
                                )}

                                {/* Expanded detail */}
                                {expanded && (
                                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }} onClick={e => e.stopPropagation()}>
                                        {comp.description && (
                                            <div>
                                                <span style={sectionLabel}>Description</span>
                                                <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--txt-2)', lineHeight: 1.5 }}>{comp.description}</p>
                                            </div>
                                        )}
                                        {(comp.tags ?? []).length > 0 && (
                                            <div>
                                                <span style={sectionLabel}>Steam Tags</span>
                                                <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                                    {(comp.tags ?? []).map(t => (
                                                        <span key={t} style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '2px 7px', background: 'rgba(255,255,255,0.06)', border: '1px solid var(--line-2)', color: 'var(--txt-2)' }}>{t}</span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        <span style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>Added {fmtDate(comp.addedAt)}</span>
                                        <span style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>
                                            Last Workshop Update: {comp.lastWorkshopSync ? fmtDate(comp.lastWorkshopSync) : 'Never'}
                                        </span>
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
                                                <button type='button' style={btn(false, true)} onClick={() => void handleDelete(comp._id)}>Delete</button>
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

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

const ALL_MOD_TYPES = [
    'Animation', 'Boat', 'Campaign', 'Character', 'Editor Extension', 'Equipment',
    'Helicopter', 'Mechanics', 'Plane', 'Sound', 'Structure', 'Terrain',
    'Tracked', 'Weapon', 'Wheeled',
]

// ── BulletListEditor ──────────────────────────────────────────────────────────

/**
 * Renders a bullet list with individual inputs. Pressing Enter adds a new item
 * below the current one; Backspace on an empty item removes it and refocuses up.
 * The value prop / onChange callback use a plain newline-separated string.
 */
function BulletListEditor({
    value,
    onChange,
    placeholder,
}: {
    value: string
    onChange: (v: string) => void
    placeholder?: string
}) {
    const items = value.split('\n')
    const containerRef = useRef<HTMLDivElement>(null)

    const update = (newItems: string[]) => {
        onChange(newItems.join('\n'))
    }

    const handleChange = (i: number, v: string) => {
        const next = [...items]
        next[i] = v
        update(next)
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, i: number) => {
        if (e.key === 'Enter') {
            e.preventDefault()
            const next = [...items]
            next.splice(i + 1, 0, '')
            update(next)
            // Focus next input after state update
            setTimeout(() => {
                const inputs = containerRef.current?.querySelectorAll<HTMLInputElement>('input[data-bullet]')
                inputs?.[i + 1]?.focus()
            }, 0)
        } else if (e.key === 'Backspace' && items[i] === '') {
            e.preventDefault()
            if (items.length <= 1) return
            const next = items.filter((_, idx) => idx !== i)
            update(next)
            setTimeout(() => {
                const inputs = containerRef.current?.querySelectorAll<HTMLInputElement>('input[data-bullet]')
                inputs?.[Math.max(0, i - 1)]?.focus()
            }, 0)
        }
    }

    return (
        <div ref={containerRef} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {items.map((item, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ color: 'var(--txt-3)', fontSize: '0.75rem', flexShrink: 0, userSelect: 'none' }}>•</span>
                    <input
                        data-bullet
                        style={{
                            flex: 1, padding: '5px 8px', background: 'rgba(0,0,0,0.25)',
                            border: '1px solid var(--line-2)', color: 'inherit',
                            fontSize: '0.82rem', fontFamily: 'inherit', boxSizing: 'border-box',
                        }}
                        value={item}
                        onChange={e => handleChange(i, e.target.value)}
                        onKeyDown={e => handleKeyDown(e, i)}
                        placeholder={i === 0 ? placeholder : ''}
                    />
                </div>
            ))}
        </div>
    )
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface ModView {
    _id: string
    workshopUrl: string
    workshopId?: string
    author?: string
    name: string
    thumbnailUrl: string
    pros: string[]
    cons: string[]
    notes: string
    flags: string[]
    modTypes?: string[]
    lastUsed: string | null
    lastWorkshopSync?: string | null
    addedBy: string
    addedAt: string
    updatedAt: string
    updatedBy: string
}

interface FormState {
    workshopUrl: string
    workshopId: string
    author: string
    name: string
    thumbnailUrl: string
    pros: string
    cons: string
    notes: string
    flags: string[]
    lastUsed: string
}

const EMPTY_FORM: FormState = {
    workshopUrl: '', workshopId: '', author: '', name: '', thumbnailUrl: '',
    pros: '', cons: '', notes: '',
    flags: [], lastUsed: '',
}

interface ImportPreviewItem {
    workshopId: string
    name: string
    thumbnailUrl: string
    workshopUrl: string
    author: string
    checked: boolean
}

// ── Import Modal ──────────────────────────────────────────────────────────────

function ImportModal({
    onClose,
    onSaved,
}: {
    onClose: () => void
    onSaved: () => void
}) {
    const [tab, setTab] = useState<'url' | 'html'>('url')

    // URL tab state
    const [urlInput, setUrlInput] = useState('')
    const [fetchingMeta, setFetchingMeta] = useState(false)
    const [fetchError, setFetchError] = useState<string | null>(null)
    const [preview, setPreview] = useState<{
        name: string; thumbnailUrl: string; workshopUrl: string; workshopId: string; author: string; modTypes: string[]
    } | null>(null)
    const [editedPreview, setEditedPreview] = useState<{
        name: string; thumbnailUrl: string; author: string; modTypes: string[]
    }>({ name: '', thumbnailUrl: '', author: '', modTypes: [] })
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)

    // HTML tab state
    const [htmlInput, setHtmlInput] = useState('')
    const [htmlFileName, setHtmlFileName] = useState<string | null>(null)
    const [htmlDragOver, setHtmlDragOver] = useState(false)
    const [parsedItems, setParsedItems] = useState<ImportPreviewItem[]>([])
    const [htmlFetching, setHtmlFetching] = useState(false)
    const [htmlError, setHtmlError] = useState<string | null>(null)
    const [importingSaving, setImportingSaving] = useState(false)
    const [importSaveError, setImportSaveError] = useState<string | null>(null)

    // ── URL tab handlers ──

    const handleFetchMeta = async () => {
        if (!urlInput.trim()) return
        setFetchingMeta(true)
        setFetchError(null)
        setPreview(null)
        try {
            const res = await fetch('/api/j2/mods/fetch-metadata', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: urlInput.trim() }),
            })
            const data = await res.json() as { name?: string; thumbnailUrl?: string; workshopUrl?: string; workshopId?: string; author?: string; modTypes?: string[]; error?: string }
            if (!res.ok) { setFetchError(data.error ?? 'Failed to fetch metadata.'); return }
            setPreview({ name: data.name ?? '', thumbnailUrl: data.thumbnailUrl ?? '', workshopUrl: data.workshopUrl ?? '', workshopId: data.workshopId ?? '', author: data.author ?? '', modTypes: data.modTypes ?? [] })
            setEditedPreview({ name: data.name ?? '', thumbnailUrl: data.thumbnailUrl ?? '', author: data.author ?? '', modTypes: data.modTypes ?? [] })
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

    const togglePreviewModType = (type: string) => {
        setEditedPreview(p => ({
            ...p,
            modTypes: p.modTypes.includes(type) ? p.modTypes.filter(t => t !== type) : [...p.modTypes, type],
        }))
    }

    const handleSaveUrl = async () => {
        if (!preview) return
        setSaving(true)
        setSaveError(null)
        const payload = {
            workshopUrl: preview.workshopUrl,
            workshopId: preview.workshopId,
            name: editedPreview.name.trim() || preview.name,
            thumbnailUrl: editedPreview.thumbnailUrl.trim(),
            author: editedPreview.author.trim(),
            modTypes: editedPreview.modTypes,
            pros: [], cons: [], notes: '', flags: [], lastUsed: null,
        }
        try {
            const res = await fetch('/api/j2/mods', {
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

    // ── HTML tab handlers ──

    const loadHtmlFile = (file: File) => {
        if (!file.name.toLowerCase().endsWith('.html') && file.type !== 'text/html') {
            setHtmlError('Please upload an HTML file.')
            return
        }
        setHtmlFileName(file.name)
        setHtmlError(null)
        setParsedItems([])
        const reader = new FileReader()
        reader.onload = e => { setHtmlInput(e.target?.result as string ?? '') }
        reader.readAsText(file)
    }

    const parseIds = (html: string): string[] => {
        const ids: string[] = []
        const linkRe = /href="[^"]*[?&]id=(\d+)[^"]*"/g
        let m: RegExpExecArray | null
        while ((m = linkRe.exec(html)) !== null) {
            if (!ids.includes(m[1])) ids.push(m[1])
        }
        return ids
    }

    const handleParseHtml = async () => {
        const ids = parseIds(htmlInput)
        if (ids.length === 0) {
            setHtmlError('No Workshop item IDs found in the pasted HTML.')
            setParsedItems([])
            return
        }
        setHtmlFetching(true)
        setHtmlError(null)
        try {
            const res = await fetch('/api/j2/mods/fetch-metadata', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids }),
            })
            const data = await res.json()
            if (!res.ok) { setHtmlError(data.error ?? 'Failed to fetch metadata.'); return }
            const items: ImportPreviewItem[] = (data.items ?? []).map((item: Omit<ImportPreviewItem, 'checked'>) => ({
                ...item,
                checked: true,
            }))
            setParsedItems(items)
            if (items.length === 0) setHtmlError('Steam returned no results for those IDs.')
        } catch {
            setHtmlError('Network error.')
        } finally {
            setHtmlFetching(false)
        }
    }

    const toggleItem = (id: string) => {
        setParsedItems(prev => prev.map(it => it.workshopId === id ? { ...it, checked: !it.checked } : it))
    }

    const handleImportSelected = async () => {
        const selected = parsedItems.filter(it => it.checked)
        if (selected.length === 0) return
        setImportingSaving(true)
        setImportSaveError(null)
        let failed = 0
        for (const item of selected) {
            try {
                const res = await fetch('/api/j2/mods', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        workshopUrl: item.workshopUrl,
                        workshopId: item.workshopId,
                        name: item.name,
                        thumbnailUrl: item.thumbnailUrl,
                        author: item.author,
                        pros: [], cons: [], notes: '', flags: [], lastUsed: null,
                    }),
                })
                if (!res.ok) failed++
            } catch {
                failed++
            }
        }
        setImportingSaving(false)
        if (failed > 0) {
            setImportSaveError(`${failed} mod(s) failed to save.`)
        } else {
            onSaved()
            onClose()
        }
    }

    return (
        <div style={overlay} onClick={onClose}>
            <div style={modal} onClick={e => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ ...sectionLabel, fontSize: '0.65rem' }}>Add Mod</span>
                    <button type='button' style={btn()} onClick={onClose}>Close</button>
                </div>

                {/* Tabs */}
                <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid var(--line-2)' }}>
                    {(['url', 'html'] as const).map(t => (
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
                            {t === 'url' ? 'Workshop URL' : 'HTML Mod List'}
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
                                        <span style={{ ...sectionLabel }}>Workshop item found</span>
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
                                    <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <span style={sectionLabel}>Mod Types (from Steam)</span>
                                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                                            {ALL_MOD_TYPES.map(t => {
                                                const active = editedPreview.modTypes.includes(t)
                                                return (
                                                    <button
                                                        key={t}
                                                        type='button'
                                                        onClick={() => togglePreviewModType(t)}
                                                        style={{
                                                            padding: '3px 9px', cursor: 'pointer', fontSize: '0.6rem',
                                                            fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
                                                            background: active ? 'rgba(33,150,243,0.25)' : 'transparent',
                                                            border: `1px solid ${active ? 'rgba(33,150,243,0.6)' : 'var(--line-2)'}`,
                                                            color: active ? '#90caf9' : 'var(--txt-3)', borderRadius: 2,
                                                        }}
                                                    >{t}</button>
                                                )
                                            })}
                                        </div>
                                    </div>
                                </div>

                                {saveError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{saveError}</p>}
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <button type='button' style={btn(true)} onClick={() => void handleSaveUrl()} disabled={saving}>
                                        {saving ? 'Saving…' : 'Add Mod'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Tab: HTML Mod List */}
                {tab === 'html' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Upload Workshop collection HTML file</span>
                            {htmlFileName ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'rgba(219,0,29,0.06)', border: '1px solid rgba(219,0,29,0.3)' }}>
                                    <span style={{ fontSize: '0.78rem', color: 'var(--txt-2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{htmlFileName}</span>
                                    <button type='button' style={{ ...btn(), fontSize: '0.58rem', padding: '3px 9px' }} onClick={() => { setHtmlFileName(null); setHtmlInput(''); setParsedItems([]); setHtmlError(null) }}>Clear</button>
                                </div>
                            ) : (
                                <label
                                    style={{
                                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                        minHeight: 100, padding: 20, cursor: 'pointer',
                                        background: htmlDragOver ? 'rgba(219,0,29,0.08)' : 'rgba(0,0,0,0.25)',
                                        border: `2px dashed ${htmlDragOver ? 'rgba(219,0,29,0.6)' : 'var(--line-2)'}`,
                                        transition: 'background 0.12s, border-color 0.12s',
                                    }}
                                    onDragOver={e => { e.preventDefault(); setHtmlDragOver(true) }}
                                    onDragLeave={() => setHtmlDragOver(false)}
                                    onDrop={e => { e.preventDefault(); setHtmlDragOver(false); const f = e.dataTransfer.files[0]; if (f) loadHtmlFile(f) }}
                                >
                                    <input type='file' accept='.html,text/html' style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) loadHtmlFile(f) }} />
                                    <span style={{ fontSize: '0.78rem', color: 'var(--txt-3)', textAlign: 'center', pointerEvents: 'none' }}>
                                        Drop HTML file here or click to browse
                                    </span>
                                    <span style={{ fontSize: '0.65rem', color: 'var(--txt-3)', marginTop: 4, opacity: 0.6, pointerEvents: 'none' }}>
                                        .html only — save the Steam Workshop collection page as a file
                                    </span>
                                </label>
                            )}
                        </div>
                        <button type='button' style={btn(true)} onClick={() => void handleParseHtml()} disabled={htmlFetching || !htmlInput.trim()}>
                            {htmlFetching ? 'Fetching metadata…' : 'Parse & Preview'}
                        </button>

                        {htmlError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{htmlError}</p>}

                        {parsedItems.length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={sectionLabel}>{parsedItems.length} mod(s) detected — select to import</span>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <button type='button' style={{ ...btn(), fontSize: '0.58rem' }} onClick={() => setParsedItems(p => p.map(it => ({ ...it, checked: true })))}>All</button>
                                        <button type='button' style={{ ...btn(), fontSize: '0.58rem' }} onClick={() => setParsedItems(p => p.map(it => ({ ...it, checked: false })))}>None</button>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
                                    {parsedItems.map(item => (
                                        <label
                                            key={item.workshopId}
                                            style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '5px 8px', background: item.checked ? 'rgba(219,0,29,0.06)' : 'transparent', border: '1px solid var(--line-2)' }}
                                        >
                                            <input type='checkbox' checked={item.checked} onChange={() => toggleItem(item.workshopId)} />
                                            {item.thumbnailUrl && (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={item.thumbnailUrl} alt={item.name} style={{ width: 48, height: 27, objectFit: 'cover', flexShrink: 0 }} />
                                            )}
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                                                {item.author && <div style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>by {item.author}</div>}
                                            </div>
                                        </label>
                                    ))}
                                </div>

                                {importSaveError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{importSaveError}</p>}
                                <button
                                    type='button'
                                    style={btn(true)}
                                    disabled={importingSaving || parsedItems.every(it => !it.checked)}
                                    onClick={() => void handleImportSelected()}
                                >
                                    {importingSaving ? 'Importing…' : `Import Selected (${parsedItems.filter(it => it.checked).length})`}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

// ── Main component ────────────────────────────────────────────────────────────

type SortKey = 'alpha-asc' | 'alpha-desc' | 'date-added' | 'last-update'

export default function ModDatabaseTab() {
    const [mods, setMods] = useState<ModView[]>([])
    const [isLead, setIsLead] = useState(false)
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Filter / sort
    const [sortKey, setSortKey] = useState<SortKey>('alpha-asc')
    const [filterTypes, setFilterTypes] = useState<string[]>([])
    const [filterFlags, setFilterFlags] = useState<string[]>([])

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
    const [detailMod, setDetailMod] = useState<ModView | null>(null)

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

    const openEdit = (mod: ModView) => {
        setEditingId(mod._id)
        setForm({
            workshopUrl: mod.workshopUrl,
            workshopId: mod.workshopId ?? '',
            author: mod.author ?? '',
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
        if (!editingId) return
        setSubmitting(true)
        setFormError(null)
        const payload = {
            workshopUrl: form.workshopUrl.trim(),
            workshopId: form.workshopId.trim(),
            author: form.author.trim(),
            name: form.name.trim(),
            thumbnailUrl: form.thumbnailUrl.trim(),
            pros: form.pros.split('\n').map(s => s.trim()).filter(Boolean),
            cons: form.cons.split('\n').map(s => s.trim()).filter(Boolean),
            notes: form.notes.trim(),
            flags: form.flags,
            lastUsed: form.lastUsed || null,
        }
        const res = await fetch(`/api/j2/mods/${editingId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null)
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
        showConfirm('Delete this mod entry? This cannot be undone.', async () => {
            const res = await fetch(`/api/j2/mods/${id}`, { method: 'DELETE' }).catch(() => null)
            if (!res?.ok) { alert('Delete failed.'); return }
            setExpandedId(null)
            setDetailMod(null)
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

    const toggleFilterType = (t: string) => setFilterTypes(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])
    const toggleFilterFlag = (f: string) => setFilterFlags(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f])

    const displayedMods = mods
        .filter(m => {
            if (filterTypes.length > 0) {
                const types = m.modTypes ?? []
                if (!filterTypes.every(t => types.includes(t))) return false
            }
            if (filterFlags.length > 0) {
                if (!filterFlags.every(f => m.flags.includes(f))) return false
            }
            return true
        })
        .sort((a, b) => {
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
            {detailMod && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 9000, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setDetailMod(null)}>
                    <div style={{ background: 'var(--bg-2, #1a1a1a)', border: '1px solid var(--line-2)', padding: 28, width: '100%', maxWidth: 720, maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                                {detailMod.thumbnailUrl && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={detailMod.thumbnailUrl} alt={detailMod.name} style={{ width: 160, height: 90, objectFit: 'cover', border: '1px solid var(--line-2)', flexShrink: 0 }} />
                                )}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1.3, marginBottom: 4 }}>{detailMod.name}</div>
                                    {detailMod.author && <div style={{ fontSize: '0.78rem', color: 'var(--txt-3)', marginBottom: 6 }}>by {detailMod.author}</div>}
                                    {detailMod.flags.length > 0 && (
                                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                            {detailMod.flags.map(f => (
                                                <span key={f} style={{ fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', padding: '2px 7px', background: FLAG_COLOURS[f] ?? 'rgba(120,120,120,0.2)', border: `1px solid ${FLAG_BORDER[f] ?? 'rgba(180,180,180,0.4)'}`, color: 'var(--foreground)' }}>{f}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <button onClick={() => setDetailMod(null)} style={{ background: 'none', border: 'none', color: 'rgba(237,237,237,0.4)', cursor: 'pointer', fontSize: '1.3rem', lineHeight: 1, padding: '0 4px', flexShrink: 0 }}>×</button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                            <div>
                                <span style={sectionLabel}>Last Used</span>
                                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--txt-2)' }}>{fmtDate(detailMod.lastUsed)}</p>
                            </div>
                            <div>
                                <span style={sectionLabel}>Last Workshop Update</span>
                                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--txt-2)' }}>{detailMod.lastWorkshopSync ? fmtDate(detailMod.lastWorkshopSync) : 'Never'}</p>
                            </div>
                            <div>
                                <span style={sectionLabel}>Added</span>
                                <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--txt-2)' }}>{fmtDate(detailMod.addedAt)}</p>
                            </div>
                        </div>

                        {detailMod.pros.length > 0 && (
                            <div>
                                <span style={{ ...sectionLabel, color: 'rgba(76,175,80,0.8)' }}>Pros</span>
                                <ul style={{ margin: '4px 0 0', padding: '0 0 0 16px' }}>
                                    {detailMod.pros.map((p, i) => <li key={i} style={{ fontSize: '0.82rem', color: 'var(--txt-2)', marginBottom: 3 }}>{p}</li>)}
                                </ul>
                            </div>
                        )}
                        {detailMod.cons.length > 0 && (
                            <div>
                                <span style={{ ...sectionLabel, color: 'rgba(219,0,29,0.8)' }}>Cons</span>
                                <ul style={{ margin: '4px 0 0', padding: '0 0 0 16px' }}>
                                    {detailMod.cons.map((c, i) => <li key={i} style={{ fontSize: '0.82rem', color: 'var(--txt-2)', marginBottom: 3 }}>{c}</li>)}
                                </ul>
                            </div>
                        )}
                        {detailMod.notes && (
                            <div>
                                <span style={sectionLabel}>Notes</span>
                                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--txt-2)', lineHeight: 1.5 }}>{detailMod.notes}</p>
                            </div>
                        )}

                        {detailMod.workshopUrl && (
                            <a href={detailMod.workshopUrl} target='_blank' rel='noopener noreferrer' style={{ fontSize: '0.78rem', color: 'var(--txt-2)', textDecoration: 'underline' }}>
                                Steam Workshop ↗
                            </a>
                        )}

                        <div style={{ display: 'flex', gap: 8 }}>
                            <button type='button' style={btn()} onClick={() => { openEdit(detailMod); setDetailMod(null) }}>Edit</button>
                            {isLead && (
                                <button type='button' style={btn(false, true)} onClick={() => handleDelete(detailMod._id)}>Delete</button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Toolbar */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                    style={{ ...input, width: 280 }}
                    placeholder='Search mods…'
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
                <button type='button' style={btn(true)} onClick={() => setShowImport(true)}>+ Add Mod</button>
                {isLead && (
                    <button type='button' style={btn()} onClick={() => void handleSyncNow()} disabled={syncing}>
                        {syncing ? 'Syncing…' : 'Sync Now'}
                    </button>
                )}
                {syncMsg && <span style={{ fontSize: '0.72rem', color: 'var(--txt-3)' }}>{syncMsg}</span>}
            </div>

            {/* Filter / Sort bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line-2)' }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={sectionLabel}>Sort</span>
                    <select
                        value={sortKey}
                        onChange={e => setSortKey(e.target.value as SortKey)}
                        style={{ ...input, width: 'auto', padding: '4px 8px', fontSize: '0.72rem', cursor: 'pointer' }}
                    >
                        <option value='alpha-asc'>Alphabetical A–Z</option>
                        <option value='alpha-desc'>Alphabetical Z–A</option>
                        <option value='date-added'>Date Added (newest first)</option>
                        <option value='last-update'>Last Workshop Update (most recent first)</option>
                    </select>
                    {(filterTypes.length > 0 || filterFlags.length > 0) && (
                        <button type='button' style={{ ...btn(), fontSize: '0.58rem', padding: '3px 9px' }} onClick={() => { setFilterTypes([]); setFilterFlags([]) }}>Clear Filters</button>
                    )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={sectionLabel}>Filter by Mod Type</span>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {ALL_MOD_TYPES.map(t => {
                            const active = filterTypes.includes(t)
                            return (
                                <button
                                    key={t}
                                    type='button'
                                    onClick={() => toggleFilterType(t)}
                                    style={{
                                        padding: '3px 9px', cursor: 'pointer', fontSize: '0.6rem',
                                        fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
                                        background: active ? 'rgba(33,150,243,0.25)' : 'transparent',
                                        border: `1px solid ${active ? 'rgba(33,150,243,0.6)' : 'var(--line-2)'}`,
                                        color: active ? '#90caf9' : 'var(--txt-3)', borderRadius: 2,
                                    }}
                                >{t}</button>
                            )
                        })}
                    </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={sectionLabel}>Filter by Flag</span>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {ALL_FLAGS.map(f => {
                            const active = filterFlags.includes(f)
                            return (
                                <button
                                    key={f}
                                    type='button'
                                    onClick={() => toggleFilterFlag(f)}
                                    style={{
                                        padding: '3px 9px', cursor: 'pointer', fontSize: '0.6rem',
                                        fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
                                        background: active ? (FLAG_COLOURS[f] ?? 'rgba(120,120,120,0.2)') : 'transparent',
                                        border: `1px solid ${active ? (FLAG_BORDER[f] ?? 'rgba(180,180,180,0.4)') : 'var(--line-2)'}`,
                                        color: active ? 'var(--foreground)' : 'var(--txt-3)', borderRadius: 2,
                                    }}
                                >{f}</button>
                            )
                        })}
                    </div>
                </div>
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
                    <span style={{ ...sectionLabel, fontSize: '0.65rem' }}>Edit Mod</span>
                    {formError && <p style={{ margin: 0, color: '#ff8a80', fontSize: '0.78rem' }}>{formError}</p>}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Workshop URL</span>
                            <input style={input} value={form.workshopUrl} onChange={e => setForm(f => ({ ...f, workshopUrl: e.target.value }))} placeholder='https://steamcommunity.com/sharedfiles/filedetails/?id=…' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Name</span>
                            <input style={input} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder='Mod name' />
                        </label>
                        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={sectionLabel}>Author</span>
                            <input style={input} value={form.author} onChange={e => setForm(f => ({ ...f, author: e.target.value }))} placeholder='Author / creator' />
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
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={{ ...sectionLabel, color: 'rgba(76,175,80,0.8)' }}>Pros</span>
                            <BulletListEditor value={form.pros} onChange={v => setForm(f => ({ ...f, pros: v }))} placeholder='Add a pro…' />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={{ ...sectionLabel, color: 'rgba(219,0,29,0.8)' }}>Cons</span>
                            <BulletListEditor value={form.cons} onChange={v => setForm(f => ({ ...f, cons: v }))} placeholder='Add a con…' />
                        </div>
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
                        <button type='button' style={btn(true)} disabled={submitting} onClick={() => void handleSubmit()}>
                            {submitting ? 'Saving…' : 'Save Changes'}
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
            {!loading && mods.length > 0 && displayedMods.length === 0 && (
                <p style={{ color: 'var(--txt-3)', fontSize: '0.85rem' }}>No mods match the active filters.</p>
            )}

            {/* Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {displayedMods.map(mod => {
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
                            onDoubleClick={e => { e.stopPropagation(); setDetailMod(mod) }}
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
                                {mod.author && <span style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>by {mod.author}</span>}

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
                                        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '0.68rem', color: 'var(--txt-3)' }}>Last Workshop Update: {mod.lastWorkshopSync ? fmtDate(mod.lastWorkshopSync) : 'Never'}</span>
                                        </div>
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
                                                <button type='button' style={btn(false, true)} onClick={() => void handleDelete(mod._id)}>Delete</button>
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

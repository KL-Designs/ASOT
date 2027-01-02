'use client'

import { useState } from 'react'

// ── CampaignWithId (mirrored from CampaignDevPanel to avoid cross-import) ─────

interface CampaignWithId extends Omit<J2Campaign, '_id'> {
    _id: string
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
    campaign: CampaignWithId
    isLead: boolean
    meId: string
    meName: string
    onUpdated: (c: CampaignWithId) => void
}

// ── Default items ─────────────────────────────────────────────────────────────

const DEFAULT_CHECKLIST_ITEMS: Omit<J2PrepCheckItem, 'id' | 'checked'>[] = [
    { category: 'planning',     label: 'Mission concept briefed to J2 lead' },
    { category: 'planning',     label: 'Operation order written' },
    { category: 'planning',     label: 'Briefing slides prepared' },
    { category: 'technical',    label: 'Mission file named correctly (ASOT_YYYY_MM_DD_MissionName.pbo)' },
    { category: 'technical',    label: 'Mission uploaded to server' },
    { category: 'technical',    label: 'Server tested locally (no crashes, map loads)' },
    { category: 'technical',    label: 'Required mods verified in modlist' },
    { category: 'technical',    label: 'Eden composition reviewed' },
    { category: 'coordination', label: 'RSVP opened on website' },
    { category: 'coordination', label: 'J3 notified of attendance capacity' },
    { category: 'coordination', label: 'Zeus roles assigned' },
    { category: 'media',        label: 'OCAP recording configured' },
    { category: 'media',        label: 'Debrief/AAR scheduled' },
]

const CATEGORY_LABELS: Record<J2PrepCheckItem['category'], string> = {
    planning:     'Planning',
    technical:    'Technical',
    coordination: 'Coordination',
    media:        'Media',
}

const CATEGORIES: J2PrepCheckItem['category'][] = ['planning', 'technical', 'coordination', 'media']

// ── Helpers ───────────────────────────────────────────────────────────────────

function newItemId() {
    return Math.random().toString(36).slice(2, 10)
}

function formatDate(d: Date | string | undefined) {
    if (!d) return ''
    return new Date(d).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function makeDefaultChecklist(missionLabel: string): J2MissionPrepChecklist {
    const now = new Date()
    return {
        missionLabel,
        items: DEFAULT_CHECKLIST_ITEMS.map(base => ({
            ...base,
            id: newItemId(),
            checked: false,
        })),
        createdAt: now,
        updatedAt: now,
    }
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ChecklistPanel({ campaign, isLead, meId, meName, onUpdated }: Props) {
    const checklists: J2MissionPrepChecklist[] = campaign.prepChecklists ?? []

    const [selectedIdx, setSelectedIdx] = useState<number | null>(checklists.length > 0 ? 0 : null)
    const [draft, setDraft] = useState<J2MissionPrepChecklist | null>(
        checklists.length > 0 ? structuredClone(checklists[0]) : null
    )
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [showNewForm, setShowNewForm] = useState(false)
    const [newLabel, setNewLabel] = useState('')
    const [editLabelIdx, setEditLabelIdx] = useState<number | null>(null)
    const [labelDraft, setLabelDraft] = useState('')
    const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null)
    const [newItemLabel, setNewItemLabel] = useState('')
    const [showAddItemCat, setShowAddItemCat] = useState<J2PrepCheckItem['category'] | null>(null)
    const [expandedNotes, setExpandedNotes] = useState<string | null>(null)

    function selectChecklist(idx: number) {
        setSelectedIdx(idx)
        setDraft(structuredClone(checklists[idx]))
        setEditLabelIdx(null)
        setShowAddItemCat(null)
        setConfirmDeleteIdx(null)
        setError(null)
    }

    async function persist(updated: J2MissionPrepChecklist[]) {
        setSaving(true)
        setError(null)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaign._id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prepChecklists: updated }),
            })
            if (!res.ok) throw new Error((await res.json()).error ?? 'Save failed')
            onUpdated({ ...campaign, prepChecklists: updated })
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Save failed')
        } finally {
            setSaving(false)
        }
    }

    function saveDraft() {
        if (selectedIdx === null || !draft) return
        const updated = checklists.map((c, i) =>
            i === selectedIdx ? { ...draft, updatedAt: new Date() } : c
        )
        persist(updated)
    }

    function createChecklist() {
        if (!newLabel.trim()) return
        const nc = makeDefaultChecklist(newLabel.trim())
        const updated = [...checklists, nc]
        setNewLabel('')
        setShowNewForm(false)
        persist(updated).then(() => {
            const idx = updated.length - 1
            setSelectedIdx(idx)
            setDraft(structuredClone(nc))
        })
    }

    function deleteChecklist(idx: number) {
        const updated = checklists.filter((_, i) => i !== idx)
        persist(updated).then(() => {
            if (selectedIdx === idx) {
                const newIdx = updated.length > 0 ? Math.min(idx, updated.length - 1) : null
                setSelectedIdx(newIdx)
                setDraft(newIdx !== null ? structuredClone(updated[newIdx]) : null)
            } else if (selectedIdx !== null && selectedIdx > idx) {
                setSelectedIdx(selectedIdx - 1)
            }
            setConfirmDeleteIdx(null)
        })
    }

    function toggleItem(itemId: string, meId: string, meName: string) {
        if (!draft) return
        const now = new Date()
        setDraft({
            ...draft,
            items: draft.items.map(item =>
                item.id !== itemId ? item : item.checked
                    ? { ...item, checked: false, checkedById: undefined, checkedByName: undefined, checkedAt: undefined }
                    : { ...item, checked: true, checkedById: meId, checkedByName: meName, checkedAt: now }
            ),
        })
    }

    function updateItemLabel(itemId: string, label: string) {
        if (!draft) return
        setDraft({ ...draft, items: draft.items.map(item => item.id !== itemId ? item : { ...item, label }) })
    }

    function updateItemNotes(itemId: string, notes: string) {
        if (!draft) return
        setDraft({ ...draft, items: draft.items.map(item => item.id !== itemId ? item : { ...item, notes: notes || undefined }) })
    }

    function addItem(category: J2PrepCheckItem['category']) {
        if (!draft || !newItemLabel.trim()) return
        const item: J2PrepCheckItem = {
            id: newItemId(),
            label: newItemLabel.trim(),
            checked: false,
            category,
        }
        setDraft({ ...draft, items: [...draft.items, item] })
        setNewItemLabel('')
        setShowAddItemCat(null)
    }

    function removeItem(itemId: string) {
        if (!draft) return
        setDraft({ ...draft, items: draft.items.filter(item => item.id !== itemId) })
    }

    function progressText(cl: J2MissionPrepChecklist) {
        const total = cl.items.length
        const done = cl.items.filter(i => i.checked).length
        return `${done}/${total} complete`
    }

    function categoryProgress(items: J2PrepCheckItem[], cat: J2PrepCheckItem['category']) {
        const catItems = items.filter(i => i.category === cat)
        if (catItems.length === 0) return null
        const done = catItems.filter(i => i.checked).length
        return `${done}/${catItems.length}`
    }

    function overallPct(cl: J2MissionPrepChecklist) {
        const total = cl.items.length
        if (total === 0) return 0
        return Math.round((cl.items.filter(i => i.checked).length / total) * 100)
    }

    // ── Styles ─────────────────────────────────────────────────────────────────

    const panelSx: React.CSSProperties = {
        display: 'flex', height: '100%', background: '#0a0a0b', color: 'rgba(237,237,237,0.85)',
        fontFamily: 'var(--mono, monospace)',
    }

    const sidebarSx: React.CSSProperties = {
        width: 200, flexShrink: 0, display: 'flex', flexDirection: 'column',
        borderRight: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden',
    }

    const mainSx: React.CSSProperties = {
        flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden',
    }

    const lbl: React.CSSProperties = {
        fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.18em',
        textTransform: 'uppercase', color: 'rgba(219,0,29,0.6)',
    }

    const smallBtn = (active?: boolean, danger?: boolean): React.CSSProperties => ({
        padding: '4px 10px', fontSize: '0.6rem', fontWeight: 700,
        letterSpacing: '0.12em', textTransform: 'uppercase', cursor: 'pointer',
        background: active ? 'rgba(219,0,29,0.85)' : 'rgba(255,255,255,0.05)',
        border: `1px solid ${danger ? 'rgba(219,0,29,0.4)' : active ? 'rgba(219,0,29,0.85)' : 'rgba(255,255,255,0.12)'}`,
        color: active ? '#fff' : danger ? 'rgba(219,0,29,0.75)' : 'rgba(237,237,237,0.7)',
    })

    const inputSx: React.CSSProperties = {
        padding: '5px 8px', background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.85)',
        fontSize: '0.78rem', outline: 'none', width: '100%', boxSizing: 'border-box',
    }

    return (
        <div style={panelSx}>

            {/* Left sidebar: checklist list */}
            <div style={sidebarSx}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.5)' }}>
                        Mission Checklists
                    </span>
                    <button type='button' style={smallBtn()} onClick={() => setShowNewForm(v => !v)}>
                        + New
                    </button>
                </div>

                {showNewForm && (
                    <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <input
                            style={inputSx}
                            placeholder='Mission label (e.g. Week 1 Sat)'
                            value={newLabel}
                            onChange={e => setNewLabel(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') createChecklist() }}
                        />
                        <div style={{ display: 'flex', gap: 5 }}>
                            <button type='button' style={{ ...smallBtn(true), flex: 1 }} onClick={createChecklist} disabled={saving}>
                                {saving ? '…' : 'Create'}
                            </button>
                            <button type='button' style={{ ...smallBtn(), flex: 1 }} onClick={() => setShowNewForm(false)}>
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                <div style={{ flex: 1, overflowY: 'auto', padding: '4px 0' }}>
                    {checklists.length === 0 && (
                        <div style={{ padding: '12px 14px', fontSize: '0.72rem', color: 'rgba(237,237,237,0.3)' }}>
                            No checklists yet
                        </div>
                    )}
                    {checklists.map((cl, idx) => (
                        <button
                            key={idx}
                            type='button'
                            onClick={() => selectChecklist(idx)}
                            style={{
                                width: '100%', textAlign: 'left',
                                background: selectedIdx === idx ? 'rgba(255,255,255,0.06)' : 'none',
                                border: 'none',
                                borderLeft: selectedIdx === idx ? '2px solid rgba(219,0,29,0.85)' : '2px solid transparent',
                                padding: '8px 12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 3,
                            }}
                        >
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: selectedIdx === idx ? 'rgba(237,237,237,0.95)' : 'rgba(237,237,237,0.7)', letterSpacing: '0.03em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {cl.missionLabel}
                            </span>
                            <span style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.35)', letterSpacing: '0.06em' }}>
                                {progressText(cl)}
                            </span>
                            <div style={{ height: 2, background: 'rgba(255,255,255,0.08)', borderRadius: 1, marginTop: 2 }}>
                                <div style={{ height: '100%', width: `${overallPct(cl)}%`, background: 'rgba(219,0,29,0.7)', borderRadius: 1, transition: 'width 0.2s' }} />
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Main detail area */}
            <div style={mainSx}>
                {draft === null || selectedIdx === null ? (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.78rem', color: 'rgba(237,237,237,0.25)' }}>
                        Select a checklist or create one
                    </div>
                ) : (
                    <>
                        {/* Header */}
                        <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                            {editLabelIdx === selectedIdx ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
                                    <input
                                        style={{ ...inputSx, width: 220 }}
                                        value={labelDraft}
                                        onChange={e => setLabelDraft(e.target.value)}
                                        onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                                setDraft({ ...draft, missionLabel: labelDraft })
                                                setEditLabelIdx(null)
                                            }
                                            if (e.key === 'Escape') setEditLabelIdx(null)
                                        }}
                                        autoFocus
                                    />
                                    <button type='button' style={smallBtn(true)} onClick={() => {
                                        setDraft({ ...draft, missionLabel: labelDraft })
                                        setEditLabelIdx(null)
                                    }}>Save</button>
                                    <button type='button' style={smallBtn()} onClick={() => setEditLabelIdx(null)}>Cancel</button>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                                    <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)', letterSpacing: '0.04em' }}>
                                        {draft.missionLabel}
                                    </span>
                                    {isLead && (
                                        <button type='button' style={{ ...smallBtn(), padding: '2px 7px', fontSize: '0.55rem' }} onClick={() => {
                                            setLabelDraft(draft.missionLabel)
                                            setEditLabelIdx(selectedIdx)
                                        }}>Edit</button>
                                    )}
                                    <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.4)', marginLeft: 4 }}>
                                        {progressText(draft)}
                                    </span>
                                </div>
                            )}

                            {/* Progress bar */}
                            <div style={{ height: 4, width: 120, background: 'rgba(255,255,255,0.08)', borderRadius: 2, flexShrink: 0 }}>
                                <div style={{ height: '100%', width: `${overallPct(draft)}%`, background: 'rgba(219,0,29,0.85)', borderRadius: 2, transition: 'width 0.2s' }} />
                            </div>
                        </div>

                        {/* Items */}
                        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                            {CATEGORIES.map(cat => {
                                const catItems = draft.items.filter(i => i.category === cat)
                                const prog = categoryProgress(draft.items, cat)
                                return (
                                    <div key={cat}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                            <span style={lbl}>{CATEGORY_LABELS[cat]}</span>
                                            {prog && (
                                                <span style={{ fontSize: '0.58rem', color: 'rgba(237,237,237,0.35)', letterSpacing: '0.06em' }}>
                                                    {prog}
                                                </span>
                                            )}
                                        </div>
                                        {catItems.length === 0 && (
                                            <div style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.25)', marginBottom: 4 }}>No items</div>
                                        )}
                                        {catItems.map(item => (
                                            <div key={item.id} style={{ marginBottom: 4 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                                    <input
                                                        type='checkbox'
                                                        checked={item.checked}
                                                        onChange={() => toggleItem(item.id, meId, meName)}
                                                        style={{ accentColor: 'rgba(219,0,29,0.85)', cursor: 'pointer', flexShrink: 0 }}
                                                    />
                                                    {isLead ? (
                                                        <input
                                                            style={{
                                                                ...inputSx,
                                                                padding: '2px 5px',
                                                                textDecoration: item.checked ? 'line-through' : 'none',
                                                                color: item.checked ? 'rgba(237,237,237,0.4)' : 'rgba(237,237,237,0.85)',
                                                                background: 'none', border: '1px solid transparent',
                                                            }}
                                                            value={item.label}
                                                            onChange={e => updateItemLabel(item.id, e.target.value)}
                                                        />
                                                    ) : (
                                                        <span style={{ flex: 1, fontSize: '0.78rem', textDecoration: item.checked ? 'line-through' : 'none', color: item.checked ? 'rgba(237,237,237,0.4)' : 'rgba(237,237,237,0.85)' }}>
                                                            {item.label}
                                                        </span>
                                                    )}
                                                    <button
                                                        type='button'
                                                        onClick={() => setExpandedNotes(expandedNotes === item.id ? null : item.id)}
                                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: item.notes ? 'rgba(219,0,29,0.6)' : 'rgba(237,237,237,0.25)', fontSize: '0.65rem', flexShrink: 0, padding: '0 2px' }}
                                                        title='Notes'
                                                    >
                                                        ✎
                                                    </button>
                                                    {isLead && (
                                                        <button
                                                            type='button'
                                                            onClick={() => removeItem(item.id)}
                                                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(219,0,29,0.5)', fontSize: '0.65rem', flexShrink: 0, padding: '0 2px' }}
                                                        >
                                                            ✕
                                                        </button>
                                                    )}
                                                </div>
                                                {item.checked && item.checkedByName && (
                                                    <div style={{ fontSize: '0.58rem', color: 'rgba(237,237,237,0.3)', paddingLeft: 24, marginTop: 2 }}>
                                                        Checked by {item.checkedByName}{item.checkedAt ? ` · ${formatDate(item.checkedAt)}` : ''}
                                                    </div>
                                                )}
                                                {expandedNotes === item.id && (
                                                    <textarea
                                                        style={{ ...inputSx, marginTop: 4, height: 56, resize: 'vertical', fontSize: '0.72rem' }}
                                                        placeholder='Add a note…'
                                                        value={item.notes ?? ''}
                                                        onChange={e => updateItemNotes(item.id, e.target.value)}
                                                    />
                                                )}
                                            </div>
                                        ))}

                                        {/* Add item to category */}
                                        {showAddItemCat === cat ? (
                                            <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
                                                <input
                                                    style={{ ...inputSx, flex: 1 }}
                                                    placeholder='Item label'
                                                    value={newItemLabel}
                                                    onChange={e => setNewItemLabel(e.target.value)}
                                                    onKeyDown={e => { if (e.key === 'Enter') addItem(cat); if (e.key === 'Escape') setShowAddItemCat(null) }}
                                                    autoFocus
                                                />
                                                <button type='button' style={smallBtn(true)} onClick={() => addItem(cat)}>Add</button>
                                                <button type='button' style={smallBtn()} onClick={() => setShowAddItemCat(null)}>Cancel</button>
                                            </div>
                                        ) : (
                                            <button type='button' style={{ ...smallBtn(), marginTop: 5, fontSize: '0.58rem' }} onClick={() => { setShowAddItemCat(cat); setNewItemLabel('') }}>
                                                + Add Item
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                        </div>

                        {/* Footer */}
                        <div style={{ flexShrink: 0, padding: '10px 16px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 8 }}>
                            {error && (
                                <span style={{ fontSize: '0.68rem', color: 'rgba(219,0,29,0.85)', flex: 1 }}>{error}</span>
                            )}
                            <div style={{ flex: 1 }} />
                            {isLead && (
                                confirmDeleteIdx === selectedIdx ? (
                                    <div style={{ display: 'flex', gap: 5 }}>
                                        <button type='button' style={smallBtn(false, true)} onClick={() => deleteChecklist(selectedIdx)} disabled={saving}>
                                            {saving ? '…' : 'Confirm Delete'}
                                        </button>
                                        <button type='button' style={smallBtn()} onClick={() => setConfirmDeleteIdx(null)}>Cancel</button>
                                    </div>
                                ) : (
                                    <button type='button' style={smallBtn(false, true)} onClick={() => setConfirmDeleteIdx(selectedIdx)}>
                                        Delete Checklist
                                    </button>
                                )
                            )}
                            <button
                                type='button'
                                style={smallBtn(true)}
                                onClick={saveDraft}
                                disabled={saving}
                            >
                                {saving ? 'Saving…' : 'Save'}
                            </button>
                        </div>
                    </>
                )}
            </div>

        </div>
    )
}

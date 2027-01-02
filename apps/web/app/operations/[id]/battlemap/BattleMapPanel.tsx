'use client'

import { useState, useCallback } from 'react'

// ── Serialised snapshot (server serialises ObjectId to string) ─────────────────

interface SnapshotWithId extends Omit<J2BattleMapSnapshot, '_id' | 'createdAt' | 'updatedAt'> {
    _id: string
    createdAt: string
    updatedAt: string
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
    operationId: string
    campaignId: string
    campaignName: string
    operationTitle: string
    themeColor?: string
    initialSnapshots: SnapshotWithId[]
    meId: string
    meName: string
    isLead: boolean
}

// ── Marker type labels ─────────────────────────────────────────────────────────

const MARKER_TYPE_LABELS: Record<J2BattleMapMarker['markerType'], string> = {
    friendly: 'Friendly',
    enemy: 'Enemy',
    objective: 'Objective',
    poi: 'POI',
    note: 'Note',
}

const MARKER_TYPE_COLORS: Record<J2BattleMapMarker['markerType'], string> = {
    friendly: 'rgba(60,160,255,0.85)',
    enemy: 'rgba(219,0,29,0.85)',
    objective: 'rgba(255,200,0,0.85)',
    poi: 'rgba(100,220,100,0.85)',
    note: 'rgba(180,180,180,0.7)',
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string | Date) {
    return new Date(iso).toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' })
}

function newMarkerId() {
    return Math.random().toString(36).slice(2, 10)
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function BattleMapPanel({
    operationId: _operationId,
    campaignId,
    campaignName,
    operationTitle,
    themeColor,
    initialSnapshots,
    meId,
    meName,
    isLead,
}: Props) {
    const accent = themeColor || '#db001d'

    const [snapshots, setSnapshots] = useState<SnapshotWithId[]>(initialSnapshots)
    const [selected, setSelected] = useState<SnapshotWithId | null>(null)
    const [saving, setSaving] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [newSnapshotLabel, setNewSnapshotLabel] = useState('')
    const [showNewForm, setShowNewForm] = useState(false)
    const [editLabel, setEditLabel] = useState(false)
    const [labelDraft, setLabelDraft] = useState('')
    const [newMarker, setNewMarker] = useState<Partial<J2BattleMapMarker>>({ markerType: 'friendly', xPct: 50, yPct: 50 })
    const [showAddMarker, setShowAddMarker] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)

    const refreshSnapshots = useCallback(async () => {
        try {
            const res = await fetch(`/api/j2/campaigns/${campaignId}/battlemap`)
            const data = await res.json()
            setSnapshots(data.snapshots ?? [])
        } catch { /* silently fail */ }
    }, [campaignId])

    async function createSnapshot() {
        if (!newSnapshotLabel.trim()) return
        setSaving(true)
        setError(null)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaignId}/battlemap`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    label: newSnapshotLabel.trim(),
                    markers: [],
                    createdById: meId,
                    createdByName: meName,
                }),
            })
            if (!res.ok) throw new Error((await res.json()).error ?? 'Save failed')
            const data = await res.json()
            setNewSnapshotLabel('')
            setShowNewForm(false)
            await refreshSnapshots()
            if (data.snapshot) setSelected(data.snapshot)
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Save failed')
        } finally {
            setSaving(false)
        }
    }

    async function saveSnapshot(patch: Partial<SnapshotWithId>) {
        if (!selected) return
        setSaving(true)
        setError(null)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaignId}/battlemap`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ _id: selected._id, ...patch }),
            })
            if (!res.ok) throw new Error((await res.json()).error ?? 'Save failed')
            const data = await res.json()
            const updated = data.snapshot as SnapshotWithId
            setSelected(updated)
            setSnapshots(prev => prev.map(s => s._id === updated._id ? updated : s))
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Save failed')
        } finally {
            setSaving(false)
        }
    }

    async function deleteSnapshot() {
        if (!selected) return
        setDeleting(true)
        setError(null)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaignId}/battlemap?snapshotId=${selected._id}`, {
                method: 'DELETE',
            })
            if (!res.ok) throw new Error((await res.json()).error ?? 'Delete failed')
            setSelected(null)
            setConfirmDelete(false)
            await refreshSnapshots()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Delete failed')
        } finally {
            setDeleting(false)
        }
    }

    function addMarker() {
        if (!selected || !newMarker.label?.trim()) return
        const marker: J2BattleMapMarker = {
            id: newMarkerId(),
            label: newMarker.label.trim(),
            markerType: newMarker.markerType ?? 'friendly',
            xPct: newMarker.xPct ?? 50,
            yPct: newMarker.yPct ?? 50,
            notes: newMarker.notes ?? undefined,
        }
        const updatedMarkers = [...selected.markers, marker]
        setSelected({ ...selected, markers: updatedMarkers })
        setNewMarker({ markerType: 'friendly', xPct: 50, yPct: 50 })
        setShowAddMarker(false)
    }

    function removeMarker(markerId: string) {
        if (!selected) return
        setSelected({ ...selected, markers: selected.markers.filter(m => m.id !== markerId) })
    }

    function progressOf(snap: SnapshotWithId) {
        return snap.markers.length
    }

    const panelSx: React.CSSProperties = {
        display: 'flex', height: '100%', background: '#0a0a0b', color: 'rgba(237,237,237,0.85)',
        fontFamily: 'var(--mono, monospace)',
    }

    const sidebarSx: React.CSSProperties = {
        width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column',
        borderRight: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden',
    }

    const sidebarHeadSx: React.CSSProperties = {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)',
        flexShrink: 0,
    }

    const mainSx: React.CSSProperties = {
        flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden',
    }

    const detailSx: React.CSSProperties = {
        width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column',
        borderLeft: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden',
    }

    const lbl: React.CSSProperties = {
        fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.18em',
        textTransform: 'uppercase', color: `${accent}99`,
    }

    const smallBtn = (active?: boolean): React.CSSProperties => ({
        padding: '4px 10px', fontSize: '0.6rem', fontWeight: 700,
        letterSpacing: '0.12em', textTransform: 'uppercase', cursor: 'pointer',
        background: active ? accent : 'rgba(255,255,255,0.05)',
        border: `1px solid ${active ? accent : 'rgba(255,255,255,0.12)'}`,
        color: active ? '#fff' : 'rgba(237,237,237,0.7)',
    })

    const inputSx: React.CSSProperties = {
        padding: '5px 8px', background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.85)',
        fontSize: '0.78rem', outline: 'none', width: '100%', boxSizing: 'border-box',
    }

    return (
        <div style={panelSx}>

            {/* Left sidebar: snapshot list */}
            <div style={sidebarSx}>
                <div style={sidebarHeadSx}>
                    <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.5)' }}>
                        Week Snapshots
                    </span>
                    <button type='button' style={smallBtn()} onClick={() => setShowNewForm(v => !v)}>
                        + New
                    </button>
                </div>

                {showNewForm && (
                    <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <input
                            style={inputSx}
                            placeholder='Snapshot label (e.g. Week 1)'
                            value={newSnapshotLabel}
                            onChange={e => setNewSnapshotLabel(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') createSnapshot() }}
                        />
                        <div style={{ display: 'flex', gap: 6 }}>
                            <button type='button' style={{ ...smallBtn(true), flex: 1 }} onClick={createSnapshot} disabled={saving}>
                                {saving ? '…' : 'Create'}
                            </button>
                            <button type='button' style={{ ...smallBtn(), flex: 1 }} onClick={() => setShowNewForm(false)}>
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
                    {snapshots.length === 0 && (
                        <div style={{ padding: '12px 14px', fontSize: '0.72rem', color: 'rgba(237,237,237,0.3)' }}>
                            No snapshots yet
                        </div>
                    )}
                    {snapshots.map(snap => (
                        <button
                            key={snap._id}
                            type='button'
                            onClick={() => {
                                setSelected(snap)
                                setEditLabel(false)
                                setShowAddMarker(false)
                                setConfirmDelete(false)
                            }}
                            style={{
                                width: '100%', textAlign: 'left', background: selected?._id === snap._id
                                    ? 'rgba(255,255,255,0.06)' : 'none',
                                border: 'none',
                                borderLeft: selected?._id === snap._id ? `2px solid ${accent}` : '2px solid transparent',
                                padding: '8px 12px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 2,
                            }}
                        >
                            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: selected?._id === snap._id ? 'rgba(237,237,237,0.95)' : 'rgba(237,237,237,0.7)', letterSpacing: '0.03em' }}>
                                {snap.label}
                            </span>
                            <span style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.35)', letterSpacing: '0.06em' }}>
                                {formatDate(snap.createdAt)} · {progressOf(snap)} marker{progressOf(snap) !== 1 ? 's' : ''}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Main area */}
            <div style={mainSx}>
                {/* Header */}
                <div style={{ padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(237,237,237,0.5)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                        {operationTitle}
                    </span>
                    <span style={{ color: 'rgba(237,237,237,0.2)' }}>·</span>
                    {selected ? (
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(237,237,237,0.85)', letterSpacing: '0.06em' }}>
                            {selected.label}
                        </span>
                    ) : (
                        <span style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.3)' }}>
                            Select a snapshot
                        </span>
                    )}
                </div>

                {/* Map area */}
                <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: 'rgba(18,24,18,0.95)' }}>
                    {/* Terrain grid lines */}
                    <div style={{
                        position: 'absolute', inset: 0,
                        backgroundImage: 'linear-gradient(rgba(60,80,60,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(60,80,60,0.2) 1px, transparent 1px)',
                        backgroundSize: '32px 32px',
                    }} />

                    {selected ? (
                        <>
                            <div style={{
                                position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
                                fontSize: '0.62rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
                                color: 'rgba(237,237,237,0.25)', pointerEvents: 'none',
                            }}>
                                Map visualization — {campaignName}
                            </div>
                            {selected.markers.map(marker => (
                                <div
                                    key={marker.id}
                                    title={`${marker.label}${marker.notes ? ` — ${marker.notes}` : ''}`}
                                    style={{
                                        position: 'absolute',
                                        left: `${marker.xPct}%`,
                                        top: `${marker.yPct}%`,
                                        transform: 'translate(-50%, -50%)',
                                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                                        pointerEvents: 'none',
                                    }}
                                >
                                    <div style={{
                                        width: 10, height: 10, borderRadius: '50%',
                                        background: MARKER_TYPE_COLORS[marker.markerType],
                                        border: '1.5px solid rgba(0,0,0,0.5)',
                                        boxShadow: `0 0 6px ${MARKER_TYPE_COLORS[marker.markerType]}`,
                                    }} />
                                    <span style={{
                                        fontSize: '0.5rem', fontWeight: 700, letterSpacing: '0.08em',
                                        color: MARKER_TYPE_COLORS[marker.markerType],
                                        textShadow: '0 1px 3px rgba(0,0,0,0.9)',
                                        whiteSpace: 'nowrap',
                                    }}>
                                        {marker.label}
                                    </span>
                                </div>
                            ))}
                        </>
                    ) : (
                        <div style={{
                            fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
                            color: 'rgba(237,237,237,0.2)',
                        }}>
                            Map visualization — {campaignName}
                        </div>
                    )}
                </div>

                {/* Markers table */}
                {selected && selected.markers.length > 0 && (
                    <div style={{ flexShrink: 0, borderTop: '1px solid rgba(255,255,255,0.06)', maxHeight: 160, overflowY: 'auto', padding: '8px 16px' }}>
                        <div style={{ ...lbl, marginBottom: 6 }}>Markers</div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem' }}>
                            <thead>
                                <tr style={{ color: 'rgba(237,237,237,0.4)' }}>
                                    <th style={{ textAlign: 'left', fontWeight: 600, padding: '2px 8px 2px 0', fontSize: '0.62rem', letterSpacing: '0.08em' }}>Label</th>
                                    <th style={{ textAlign: 'left', fontWeight: 600, padding: '2px 8px 2px 0', fontSize: '0.62rem', letterSpacing: '0.08em' }}>Type</th>
                                    <th style={{ textAlign: 'left', fontWeight: 600, padding: '2px 8px 2px 0', fontSize: '0.62rem', letterSpacing: '0.08em' }}>X%</th>
                                    <th style={{ textAlign: 'left', fontWeight: 600, padding: '2px 8px 2px 0', fontSize: '0.62rem', letterSpacing: '0.08em' }}>Y%</th>
                                    <th style={{ textAlign: 'left', fontWeight: 600, padding: '2px 0', fontSize: '0.62rem', letterSpacing: '0.08em' }}>Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {selected.markers.map(m => (
                                    <tr key={m.id} style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                                        <td style={{ padding: '3px 8px 3px 0', color: 'rgba(237,237,237,0.85)' }}>{m.label}</td>
                                        <td style={{ padding: '3px 8px 3px 0', color: MARKER_TYPE_COLORS[m.markerType] }}>{MARKER_TYPE_LABELS[m.markerType]}</td>
                                        <td style={{ padding: '3px 8px 3px 0', color: 'rgba(237,237,237,0.5)' }}>{m.xPct}</td>
                                        <td style={{ padding: '3px 8px 3px 0', color: 'rgba(237,237,237,0.5)' }}>{m.yPct}</td>
                                        <td style={{ padding: '3px 0', color: 'rgba(237,237,237,0.4)' }}>{m.notes ?? '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Right detail panel */}
            {selected && (
                <div style={detailSx}>
                    <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 14 }}>

                        {/* Snapshot label */}
                        <div>
                            <div style={{ ...lbl, marginBottom: 5 }}>Snapshot</div>
                            {editLabel ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                    <input
                                        style={inputSx}
                                        value={labelDraft}
                                        onChange={e => setLabelDraft(e.target.value)}
                                        onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                                setSelected({ ...selected, label: labelDraft })
                                                setEditLabel(false)
                                            }
                                            if (e.key === 'Escape') setEditLabel(false)
                                        }}
                                        autoFocus
                                    />
                                    <div style={{ display: 'flex', gap: 5 }}>
                                        <button type='button' style={smallBtn(true)} onClick={() => {
                                            setSelected({ ...selected, label: labelDraft })
                                            setEditLabel(false)
                                        }}>Save</button>
                                        <button type='button' style={smallBtn()} onClick={() => setEditLabel(false)}>Cancel</button>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)' }}>{selected.label}</span>
                                    <button type='button' style={{ ...smallBtn(), padding: '2px 7px', fontSize: '0.55rem' }} onClick={() => {
                                        setLabelDraft(selected.label)
                                        setEditLabel(true)
                                    }}>Edit</button>
                                </div>
                            )}
                            <div style={{ marginTop: 4, fontSize: '0.62rem', color: 'rgba(237,237,237,0.35)' }}>
                                {formatDate(selected.createdAt)} · by {selected.createdByName}
                            </div>
                        </div>

                        {/* Situation note */}
                        <div>
                            <div style={{ ...lbl, marginBottom: 5 }}>Situation Note</div>
                            <textarea
                                style={{ ...inputSx, height: 80, resize: 'vertical' }}
                                placeholder='Describe the tactical situation at this point in the campaign…'
                                value={selected.situationNote ?? ''}
                                onChange={e => setSelected({ ...selected, situationNote: e.target.value })}
                            />
                        </div>

                        {/* Markers */}
                        <div>
                            <div style={{ ...lbl, marginBottom: 5 }}>Markers ({selected.markers.length})</div>
                            {selected.markers.length === 0 && (
                                <div style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.3)', marginBottom: 6 }}>No markers yet</div>
                            )}
                            {selected.markers.map(m => (
                                <div key={m.id} style={{
                                    display: 'flex', alignItems: 'center', gap: 6,
                                    padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.05)',
                                }}>
                                    <div style={{ width: 7, height: 7, borderRadius: '50%', background: MARKER_TYPE_COLORS[m.markerType], flexShrink: 0 }} />
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'rgba(237,237,237,0.85)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.label}</div>
                                        <div style={{ fontSize: '0.6rem', color: MARKER_TYPE_COLORS[m.markerType] }}>{MARKER_TYPE_LABELS[m.markerType]} · {m.xPct}%, {m.yPct}%</div>
                                    </div>
                                    <button
                                        type='button'
                                        onClick={() => removeMarker(m.id)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'rgba(219,0,29,0.6)', fontSize: '0.7rem', padding: '0 2px', flexShrink: 0 }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}

                            {showAddMarker ? (
                                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                                    <input style={inputSx} placeholder='Label' value={newMarker.label ?? ''} onChange={e => setNewMarker(p => ({ ...p, label: e.target.value }))} />
                                    <select
                                        style={{ ...inputSx }}
                                        value={newMarker.markerType ?? 'friendly'}
                                        onChange={e => setNewMarker(p => ({ ...p, markerType: e.target.value as J2BattleMapMarker['markerType'] }))}
                                    >
                                        {(Object.keys(MARKER_TYPE_LABELS) as J2BattleMapMarker['markerType'][]).map(t => (
                                            <option key={t} value={t}>{MARKER_TYPE_LABELS[t]}</option>
                                        ))}
                                    </select>
                                    <div style={{ display: 'flex', gap: 5 }}>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: '0.58rem', color: 'rgba(237,237,237,0.4)', marginBottom: 2 }}>X %</div>
                                            <input type='number' min={0} max={100} style={inputSx} value={newMarker.xPct ?? 50} onChange={e => setNewMarker(p => ({ ...p, xPct: Number(e.target.value) }))} />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <div style={{ fontSize: '0.58rem', color: 'rgba(237,237,237,0.4)', marginBottom: 2 }}>Y %</div>
                                            <input type='number' min={0} max={100} style={inputSx} value={newMarker.yPct ?? 50} onChange={e => setNewMarker(p => ({ ...p, yPct: Number(e.target.value) }))} />
                                        </div>
                                    </div>
                                    <input style={inputSx} placeholder='Notes (optional)' value={newMarker.notes ?? ''} onChange={e => setNewMarker(p => ({ ...p, notes: e.target.value }))} />
                                    <div style={{ display: 'flex', gap: 5 }}>
                                        <button type='button' style={{ ...smallBtn(true), flex: 1 }} onClick={addMarker}>Add</button>
                                        <button type='button' style={{ ...smallBtn(), flex: 1 }} onClick={() => setShowAddMarker(false)}>Cancel</button>
                                    </div>
                                </div>
                            ) : (
                                <button type='button' style={{ ...smallBtn(), marginTop: 8 }} onClick={() => setShowAddMarker(true)}>
                                    + Add Marker
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    <div style={{ flexShrink: 0, padding: '10px 14px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {error && (
                            <div style={{ fontSize: '0.68rem', color: 'rgba(219,0,29,0.85)', padding: '4px 0' }}>{error}</div>
                        )}
                        <button
                            type='button'
                            style={{ ...smallBtn(true), width: '100%' }}
                            onClick={() => saveSnapshot({ label: selected.label, situationNote: selected.situationNote, markers: selected.markers })}
                            disabled={saving}
                        >
                            {saving ? 'Saving…' : 'Save Snapshot'}
                        </button>
                        {isLead && (
                            confirmDelete ? (
                                <div style={{ display: 'flex', gap: 5 }}>
                                    <button type='button' style={{ ...smallBtn(), flex: 1, borderColor: 'rgba(219,0,29,0.6)', color: 'rgba(219,0,29,0.85)' }} onClick={deleteSnapshot} disabled={deleting}>
                                        {deleting ? '…' : 'Confirm Delete'}
                                    </button>
                                    <button type='button' style={{ ...smallBtn(), flex: 1 }} onClick={() => setConfirmDelete(false)}>Cancel</button>
                                </div>
                            ) : (
                                <button type='button' style={{ ...smallBtn(), width: '100%', color: 'rgba(219,0,29,0.6)', borderColor: 'rgba(219,0,29,0.3)' }} onClick={() => setConfirmDelete(true)}>
                                    Delete Snapshot
                                </button>
                            )
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

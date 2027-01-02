'use client'

import { useState, useEffect, useCallback } from 'react'
import { CircularProgress } from '@mui/material'
import { CheckCircle, HourglassEmpty, Delete, Edit, Check } from '@mui/icons-material'

type AcronymRow = J2Acronym & { _id: string }
type Filter = 'all' | 'approved' | 'pending'

const btnBase: React.CSSProperties = {
    fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
    padding: '3px 9px', borderRadius: 3, cursor: 'pointer', border: '1px solid transparent',
}

export default function AcronymsTab({ isLead }: { isLead: boolean }) {
    const [rows, setRows] = useState<AcronymRow[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [filter, setFilter] = useState<Filter>('all')

    // Add form state
    const [showAdd, setShowAdd] = useState(false)
    const [addAbbr, setAddAbbr] = useState('')
    const [addExp, setAddExp] = useState('')
    const [saving, setSaving] = useState(false)

    // Edit state
    const [editId, setEditId] = useState<string | null>(null)
    const [editAbbr, setEditAbbr] = useState('')
    const [editExp, setEditExp] = useState('')
    const [editSaving, setEditSaving] = useState(false)

    const load = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await fetch('/api/j2/acronyms')
            if (!res.ok) throw new Error(await res.text())
            const data = await res.json()
            setRows(data)
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e))
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { void load() }, [load])

    const filtered = rows.filter(r => {
        if (filter === 'approved') return r.approved
        if (filter === 'pending') return !r.approved
        return true
    })

    async function handleAdd() {
        if (!addAbbr.trim() || !addExp.trim()) return
        setSaving(true)
        try {
            const res = await fetch('/api/j2/acronyms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ abbreviation: addAbbr.trim(), expansion: addExp.trim() }),
            })
            if (!res.ok) throw new Error(await res.text())
            setAddAbbr('')
            setAddExp('')
            setShowAdd(false)
            await load()
        } catch (e) {
            alert(e instanceof Error ? e.message : String(e))
        } finally {
            setSaving(false)
        }
    }

    async function handleApprove(id: string) {
        try {
            const res = await fetch(`/api/j2/acronyms/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ approved: true }),
            })
            if (!res.ok) throw new Error(await res.text())
            await load()
        } catch (e) {
            alert(e instanceof Error ? e.message : String(e))
        }
    }

    async function handleDelete(id: string) {
        if (!confirm('Delete this acronym?')) return
        try {
            const res = await fetch(`/api/j2/acronyms/${id}`, { method: 'DELETE' })
            if (!res.ok) throw new Error(await res.text())
            await load()
        } catch (e) {
            alert(e instanceof Error ? e.message : String(e))
        }
    }

    function startEdit(row: AcronymRow) {
        setEditId(row._id)
        setEditAbbr(row.abbreviation)
        setEditExp(row.expansion)
    }

    async function commitEdit(id: string) {
        if (!editAbbr.trim() || !editExp.trim()) return
        setEditSaving(true)
        try {
            const res = await fetch(`/api/j2/acronyms/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ abbreviation: editAbbr.trim(), expansion: editExp.trim() }),
            })
            if (!res.ok) throw new Error(await res.text())
            setEditId(null)
            await load()
        } catch (e) {
            alert(e instanceof Error ? e.message : String(e))
        } finally {
            setEditSaving(false)
        }
    }

    const filterBtnSx = (active: boolean): React.CSSProperties => ({
        ...btnBase,
        background: active ? 'rgba(219,0,29,0.18)' : 'transparent',
        border: `1px solid ${active ? 'rgba(219,0,29,0.45)' : 'rgba(255,255,255,0.12)'}`,
        color: active ? 'var(--acc, #db001d)' : 'rgba(237,237,237,0.5)',
    })

    return (
        <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 5 }}>
                    {(['all', 'approved', 'pending'] as Filter[]).map(f => (
                        <button key={f} type='button' onClick={() => setFilter(f)} style={filterBtnSx(filter === f)}>
                            {f === 'all' ? 'All' : f === 'approved' ? 'Approved' : 'Pending Review'}
                        </button>
                    ))}
                </div>
                {isLead && (
                    <button
                        type='button'
                        onClick={() => setShowAdd(v => !v)}
                        style={{ ...btnBase, background: 'rgba(219,0,29,0.12)', border: '1px solid rgba(219,0,29,0.35)', color: 'var(--acc, #db001d)' }}
                    >
                        + Add Acronym
                    </button>
                )}
            </div>

            {showAdd && isLead && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 4 }}>
                    <input
                        value={addAbbr}
                        onChange={e => setAddAbbr(e.target.value)}
                        placeholder='Abbreviation (e.g. C/S)'
                        style={{ background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.18)', color: 'var(--ink, #eee)', fontSize: '0.78rem', outline: 'none', padding: '3px 4px', width: 140 }}
                    />
                    <input
                        value={addExp}
                        onChange={e => setAddExp(e.target.value)}
                        placeholder='Expansion (e.g. Callsign)'
                        onKeyDown={e => { if (e.key === 'Enter') void handleAdd() }}
                        style={{ background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.18)', color: 'var(--ink, #eee)', fontSize: '0.78rem', outline: 'none', padding: '3px 4px', flex: 1 }}
                    />
                    <button type='button' onClick={() => void handleAdd()} disabled={saving}
                        style={{ ...btnBase, background: 'rgba(219,0,29,0.18)', border: '1px solid rgba(219,0,29,0.4)', color: 'var(--acc, #db001d)', opacity: saving ? 0.5 : 1 }}
                    >{saving ? 'Saving…' : 'Save'}</button>
                    <button type='button' onClick={() => setShowAdd(false)}
                        style={{ ...btnBase, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(237,237,237,0.4)' }}
                    >Cancel</button>
                </div>
            )}

            {loading && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', color: 'rgba(237,237,237,0.4)', fontSize: '0.75rem' }}>
                    <CircularProgress size={14} sx={{ color: 'rgba(219,0,29,0.6)' }} />
                    Loading…
                </div>
            )}

            {error && (
                <div style={{ fontSize: '0.72rem', color: '#ef4444', padding: '6px 10px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 4 }}>
                    {error}
                </div>
            )}

            {!loading && !error && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {/* Header */}
                    <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr 120px 80px', gap: 8, padding: '4px 8px', fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(237,237,237,0.35)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                        <span>Abbreviation</span>
                        <span>Expansion</span>
                        <span>Status</span>
                        {isLead && <span>Actions</span>}
                    </div>

                    {filtered.length === 0 && (
                        <div style={{ fontSize: '0.72rem', color: 'rgba(237,237,237,0.35)', padding: '12px 8px' }}>
                            {filter === 'pending' ? 'No pending acronyms.' : filter === 'approved' ? 'No approved acronyms.' : 'No acronyms yet.'}
                        </div>
                    )}

                    {filtered.map(row => (
                        <div
                            key={row._id}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: `140px 1fr 120px${isLead ? ' 80px' : ''}`,
                                gap: 8, alignItems: 'center',
                                padding: '6px 8px',
                                borderBottom: '1px solid rgba(255,255,255,0.04)',
                                background: editId === row._id ? 'rgba(255,255,255,0.03)' : 'transparent',
                            }}
                        >
                            {editId === row._id ? (
                                <>
                                    <input
                                        value={editAbbr}
                                        onChange={e => setEditAbbr(e.target.value)}
                                        style={{ background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.2)', color: 'var(--ink, #eee)', fontSize: '0.8rem', fontWeight: 600, outline: 'none', padding: '2px 4px' }}
                                    />
                                    <input
                                        value={editExp}
                                        onChange={e => setEditExp(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') void commitEdit(row._id); if (e.key === 'Escape') setEditId(null) }}
                                        style={{ background: 'transparent', border: 'none', borderBottom: '1px solid rgba(255,255,255,0.2)', color: 'var(--ink, #eee)', fontSize: '0.78rem', outline: 'none', padding: '2px 4px' }}
                                    />
                                    <span />
                                    <div style={{ display: 'flex', gap: 4 }}>
                                        <button type='button' title='Save' onClick={() => void commitEdit(row._id)} disabled={editSaving}
                                            style={{ ...btnBase, background: 'rgba(34,197,94,0.15)', border: '1px solid rgba(34,197,94,0.35)', color: 'rgba(34,197,94,0.9)', padding: '3px 6px', opacity: editSaving ? 0.5 : 1 }}>
                                            <Check sx={{ fontSize: 11 }} />
                                        </button>
                                        <button type='button' title='Cancel' onClick={() => setEditId(null)}
                                            style={{ ...btnBase, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(237,237,237,0.4)', padding: '3px 6px' }}>
                                            ✕
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 700, fontFamily: 'monospace', color: 'var(--ink, #eee)', letterSpacing: '0.04em' }}>{row.abbreviation}</span>
                                    <span style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.7)' }}>{row.expansion || <em style={{ color: 'rgba(237,237,237,0.3)' }}>No expansion set</em>}</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                        {row.approved ? (
                                            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(34,197,94,0.85)' }}>
                                                <CheckCircle sx={{ fontSize: 11 }} /> Approved
                                            </span>
                                        ) : (
                                            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(245,158,11,0.85)', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 3, padding: '2px 6px' }}>
                                                <HourglassEmpty sx={{ fontSize: 11 }} /> Review
                                            </span>
                                        )}
                                    </div>
                                    {isLead && (
                                        <div style={{ display: 'flex', gap: 3 }}>
                                            {!row.approved && (
                                                <button type='button' title='Approve' onClick={() => void handleApprove(row._id)}
                                                    style={{ ...btnBase, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: 'rgba(34,197,94,0.85)', padding: '2px 6px' }}>
                                                    <CheckCircle sx={{ fontSize: 11 }} />
                                                </button>
                                            )}
                                            <button type='button' title='Edit' onClick={() => startEdit(row)}
                                                style={{ ...btnBase, background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', padding: '2px 6px' }}>
                                                <Edit sx={{ fontSize: 11 }} />
                                            </button>
                                            <button type='button' title='Delete' onClick={() => void handleDelete(row._id)}
                                                style={{ ...btnBase, background: 'transparent', border: '1px solid rgba(239,68,68,0.2)', color: 'rgba(239,68,68,0.6)', padding: '2px 6px' }}>
                                                <Delete sx={{ fontSize: 11 }} />
                                            </button>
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

'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'

// ── Layout constants ───────────────────────────────────────────────────────────

const CARD = 220
const GAP = 38
const ROW = 105
const LEVEL_GAP = 42
const CARD_H_BASE = 95
const CARD_H_LINE = 14

// ── Visual constants ───────────────────────────────────────────────────────────

const FACTION_BORDER: Record<J2OrbatUnit['faction'], string> = {
    friendly: 'rgba(60,160,255,0.6)',
    enemy: 'rgba(219,0,29,0.6)',
    neutral: 'rgba(120,200,120,0.6)',
}

const FACTION_BG: Record<J2OrbatUnit['faction'], string> = {
    friendly: 'rgba(60,160,255,0.08)',
    enemy: 'rgba(219,0,29,0.08)',
    neutral: 'rgba(120,200,120,0.08)',
}

const FACTION_ACCENT: Record<J2OrbatUnit['faction'], string> = {
    friendly: 'rgba(60,160,255,0.85)',
    enemy: 'rgba(219,0,29,0.85)',
    neutral: 'rgba(120,200,120,0.85)',
}

const UNIT_TYPE_LABEL: Record<J2OrbatUnit['unitType'], string> = {
    hq: 'HQ',
    platoon: 'PLT',
    section: 'SEC',
    fireteam: 'FT',
    element: 'ELM',
    vehicle: 'VEH',
    individual: 'IND',
}

const STATUS_COLOR: Record<NonNullable<J2OrbatUnit['status']>, string> = {
    agreed: 'rgba(0,200,80,0.85)',
    estimate: 'rgba(219,160,0,0.85)',
    pending: 'rgba(219,0,29,0.85)',
    proposal: 'rgba(160,80,220,0.85)',
}

const inputStyle: React.CSSProperties = {
    padding: '7px 10px',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)',
    color: 'rgba(237,237,237,0.85)',
    fontSize: '0.82rem',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
}

const lblStyle: React.CSSProperties = {
    fontSize: '0.6rem',
    color: 'rgba(237,237,237,0.4)',
    marginBottom: 3,
    fontWeight: 700,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
}

// ── Card height helper ─────────────────────────────────────────────────────────

function cardHeight(unit: J2OrbatUnit): number {
    let lines = 0
    if (unit.callsign) lines++
    if (unit.commander) lines++
    if (unit.headcount) lines++
    return CARD_H_BASE + lines * CARD_H_LINE
}

// ── Layout mode ────────────────────────────────────────────────────────────────

type LayoutMode = 'across' | 'down' | 'hq-row' | 'right'

function layoutMode(unit: J2OrbatUnit, units: J2OrbatUnit[]): LayoutMode {
    const hasChildren = units.some(u => u.parentId === unit.id)
    if (!hasChildren) return 'across'

    if (unit.isHQ && (unit.echelon === 'battalion' || unit.echelon === 'brigade')) {
        return 'hq-row'
    }

    if (unit.echelon === 'company' || unit.echelon === 'battalion' || unit.echelon === 'brigade') {
        return 'down'
    }

    if (unit.unitType === 'hq' && hasChildren) {
        return 'down'
    }

    if (unit.unitType === 'platoon') {
        return 'right'
    }

    return 'across'
}

// ── Tree node ─────────────────────────────────────────────────────────────────

interface TreeNode {
    unit: J2OrbatUnit
    children: TreeNode[]
}

function buildTree(units: J2OrbatUnit[], parentId: string | null): TreeNode[] {
    return units
        .filter(u => u.parentId === parentId)
        .map(u => ({ unit: u, children: buildTree(units, u.id) }))
}

// ── Measure ────────────────────────────────────────────────────────────────────

interface Size { w: number; h: number }

function measure(node: TreeNode, collapsed: Set<string>): Size {
    const ch = cardHeight(node.unit)

    if (collapsed.has(node.unit.id) || node.children.length === 0) {
        return { w: CARD, h: ch }
    }

    const mode = layoutMode(node.unit, node.children.map(c => c.unit))
    const childSizes = node.children.map(c => measure(c, collapsed))

    if (mode === 'across') {
        const totalW = childSizes.reduce((s, c) => s + c.w, 0) + GAP * (childSizes.length - 1)
        const maxH = Math.max(...childSizes.map(c => c.h))
        return {
            w: Math.max(CARD, totalW),
            h: ch + ROW + maxH,
        }
    }

    if (mode === 'right') {
        const totalW = childSizes.reduce((s, c) => s + c.w, 0) + GAP * (childSizes.length - 1)
        const maxH = Math.max(...childSizes.map(c => c.h))
        return {
            w: Math.max(CARD, totalW),
            h: ch + ROW + maxH + LEVEL_GAP,
        }
    }

    if (mode === 'down') {
        const maxW = Math.max(CARD, ...childSizes.map(c => c.w))
        const totalH = childSizes.reduce((s, c) => s + c.h, 0) + GAP * (childSizes.length - 1)
        return {
            w: maxW,
            h: ch + ROW + totalH,
        }
    }

    // hq-row
    const hqChild = node.children.find(c => c.unit.isHQ)
    const otherChildren = node.children.filter(c => !c.unit.isHQ)
    const hqSize = hqChild ? measure(hqChild, collapsed) : { w: CARD, h: ch }
    const otherSizes = otherChildren.map(c => measure(c, collapsed))

    const totalOtherW = otherSizes.reduce((s, c) => s + c.w, 0) + GAP * Math.max(0, otherSizes.length - 1)
    const maxOtherH = otherSizes.length > 0 ? Math.max(...otherSizes.map(c => c.h)) : 0
    const hqRowH = hqSize.h

    return {
        w: Math.max(CARD, totalOtherW, hqSize.w),
        h: ch + ROW + hqRowH + (otherChildren.length > 0 ? GAP + maxOtherH : 0),
    }
}

// ── Placement ─────────────────────────────────────────────────────────────────

interface Placement { id: string; x: number; y: number }

function place(node: TreeNode, x: number, y: number, collapsed: Set<string>): Placement[] {
    const result: Placement[] = [{ id: node.unit.id, x, y }]

    if (collapsed.has(node.unit.id) || node.children.length === 0) return result

    const ch = cardHeight(node.unit)
    const mode = layoutMode(node.unit, node.children.map(c => c.unit))
    const childSizes = node.children.map(c => measure(c, collapsed))

    if (mode === 'across' || mode === 'right') {
        const totalW = childSizes.reduce((s, c) => s + c.w, 0) + GAP * (childSizes.length - 1)
        let cx = x + CARD / 2 - totalW / 2
        const cy = y + ch + ROW + (mode === 'right' ? LEVEL_GAP : 0)

        for (let i = 0; i < node.children.length; i++) {
            const child = node.children[i]
            const cw = childSizes[i].w
            const childX = cx + cw / 2 - CARD / 2
            result.push(...place(child, childX, cy, collapsed))
            cx += cw + GAP
        }
        return result
    }

    if (mode === 'down') {
        let cy = y + ch + ROW
        for (const child of node.children) {
            result.push(...place(child, x, cy, collapsed))
            const sz = measure(child, collapsed)
            cy += sz.h + GAP
        }
        return result
    }

    // hq-row
    const hqChild = node.children.find(c => c.unit.isHQ)
    const otherChildren = node.children.filter(c => !c.unit.isHQ)
    const cy = y + ch + ROW

    if (hqChild) {
        result.push(...place(hqChild, x + CARD / 2 - CARD / 2, cy, collapsed))
    }

    const hqSize = hqChild ? measure(hqChild, collapsed) : { w: CARD, h: ch }
    const otherSizes = otherChildren.map(c => measure(c, collapsed))

    if (otherChildren.length > 0) {
        const totalOtherW = otherSizes.reduce((s, c) => s + c.w, 0) + GAP * (otherChildren.length - 1)
        let cx = x + CARD / 2 - totalOtherW / 2
        const oy = cy + hqSize.h + GAP

        for (let i = 0; i < otherChildren.length; i++) {
            const child = otherChildren[i]
            const cw = otherSizes[i].w
            const childX = cx + cw / 2 - CARD / 2
            result.push(...place(child, childX, oy, collapsed))
            cx += cw + GAP
        }
    }

    return result
}

// ── Edge building ─────────────────────────────────────────────────────────────

interface Edge { parentId: string; childId: string; d: string }

function buildEdges(
    placements: Placement[],
    units: J2OrbatUnit[],
    collapsed: Set<string>
): Edge[] {
    const posMap = new Map(placements.map(p => [p.id, p]))
    const edges: Edge[] = []

    for (const unit of units) {
        if (!unit.parentId) continue
        const parent = units.find(u => u.id === unit.parentId)
        if (!parent) continue

        if (collapsed.has(parent.id)) continue

        const pp = posMap.get(parent.id)
        const cp = posMap.get(unit.id)
        if (!pp || !cp) continue

        const pch = cardHeight(parent)
        const parentMode = layoutMode(parent, units.filter(u => u.parentId === parent.id))

        const px = pp.x + CARD / 2
        const py = pp.y + pch
        const cx = cp.x + CARD / 2
        const cy = cp.y

        if (parentMode === 'down') {
            const d = `M ${px} ${py} L ${cx} ${cy}`
            edges.push({ parentId: parent.id, childId: unit.id, d })
        } else {
            const midY = py + (cy - py) / 2
            const d = `M ${px} ${py} L ${px} ${midY} L ${cx} ${midY} L ${cx} ${cy}`
            edges.push({ parentId: parent.id, childId: unit.id, d })
        }
    }

    return edges
}

// ── Force totals ──────────────────────────────────────────────────────────────

function computeTotals(units: J2OrbatUnit[]) {
    const leaves = units.filter(u => !units.some(o => o.parentId === u.id))
    const friendly = leaves.filter(u => u.faction === 'friendly').reduce((s, u) => s + (u.headcount ?? 0), 0)
    const enemy = leaves.filter(u => u.faction === 'enemy').reduce((s, u) => s + (u.headcount ?? 0), 0)
    const neutral = leaves.filter(u => u.faction === 'neutral').reduce((s, u) => s + (u.headcount ?? 0), 0)
    const playerUnits = units.filter(u => u.isPlayerUnit).length
    const staffOnly = units.filter(u => u.staffOnly).length
    return { total: friendly + enemy + neutral, friendly, enemy, neutral, playerUnits, staffOnly }
}

// ── Unit card ─────────────────────────────────────────────────────────────────

interface UnitCardProps {
    unit: J2OrbatUnit
    x: number
    y: number
    selected: boolean
    editMode: boolean
    onClick: () => void
    onAddChild: () => void
    onDelete: () => void
    onCollapse: () => void
    isCollapsed: boolean
    hasChildren: boolean
    playerView: boolean
}

function UnitCard({ unit, x, y, selected, editMode, onClick, onAddChild, onDelete, onCollapse, isCollapsed, hasChildren, playerView }: UnitCardProps) {
    const ch = cardHeight(unit)
    const isHidden = playerView && unit.staffOnly
    const accent = FACTION_ACCENT[unit.faction]
    const border = FACTION_BORDER[unit.faction]
    const bg = FACTION_BG[unit.faction]

    return (
        <div
            onClick={onClick}
            style={{
                position: 'absolute',
                left: x,
                top: y,
                width: CARD,
                height: ch,
                background: selected ? `rgba(255,255,255,0.06)` : `rgba(10,10,11,0.95)`,
                border: `1px solid ${selected ? 'rgba(237,237,237,0.35)' : border}`,
                borderTop: `2px solid ${accent}`,
                outline: selected ? '1px solid rgba(237,237,237,0.2)' : 'none',
                cursor: 'pointer',
                opacity: isHidden ? 0.4 : unit.staffOnly ? 0.6 : 1,
                borderStyle: unit.staffOnly ? 'dashed' : undefined,
                boxSizing: 'border-box',
                userSelect: 'none',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
            }}
        >
            {/* Color bar */}
            <div style={{ height: 3, background: bg, flexShrink: 0 }} />

            {/* Body */}
            <div style={{ flex: 1, padding: '5px 8px 5px 8px', display: 'flex', flexDirection: 'column', gap: 2, position: 'relative' }}>
                {/* Top row: type badge + name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{
                        fontSize: '0.5rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        padding: '1px 5px',
                        background: `${accent}18`,
                        border: `1px solid ${accent}44`,
                        color: accent,
                        flexShrink: 0,
                    }}>
                        {unit.isHQ ? 'HQ' : UNIT_TYPE_LABEL[unit.unitType]}
                    </span>
                    <span style={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'rgba(237,237,237,0.92)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                    }}>
                        {unit.name}
                    </span>
                </div>

                {/* Callsign */}
                {unit.callsign && (
                    <div style={{ fontSize: '0.65rem', color: 'rgba(237,237,237,0.45)', paddingLeft: 1 }}>
                        {unit.callsign}
                    </div>
                )}

                {/* Commander */}
                {unit.commander && (
                    <div style={{ fontSize: '0.63rem', color: 'rgba(237,237,237,0.4)', paddingLeft: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        Cmd: {unit.commander}
                    </div>
                )}

                {/* Headcount */}
                {unit.headcount !== undefined && (
                    <div style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.35)', paddingLeft: 1 }}>
                        {unit.headcount} pax
                    </div>
                )}

                {/* Status badge */}
                {unit.status && (
                    <div style={{
                        position: 'absolute',
                        bottom: 5,
                        right: 6,
                        fontSize: '0.48rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        padding: '1px 4px',
                        background: `${STATUS_COLOR[unit.status]}22`,
                        border: `1px solid ${STATUS_COLOR[unit.status]}55`,
                        color: STATUS_COLOR[unit.status],
                    }}>
                        {unit.status.toUpperCase()}
                    </div>
                )}

                {/* Edit mode controls */}
                {editMode && (
                    <div style={{ position: 'absolute', top: 2, right: 4, display: 'flex', gap: 2 }}>
                        <button
                            onClick={e => { e.stopPropagation(); onAddChild() }}
                            title='Add child unit'
                            style={{
                                width: 16,
                                height: 16,
                                fontSize: '0.6rem',
                                lineHeight: '16px',
                                textAlign: 'center',
                                background: 'rgba(0,200,80,0.12)',
                                border: '1px solid rgba(0,200,80,0.35)',
                                color: 'rgba(0,200,80,0.8)',
                                cursor: 'pointer',
                                padding: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >+</button>
                        <button
                            onClick={e => { e.stopPropagation(); onDelete() }}
                            title='Delete unit and subtree'
                            style={{
                                width: 16,
                                height: 16,
                                fontSize: '0.72rem',
                                lineHeight: '16px',
                                textAlign: 'center',
                                background: 'rgba(219,0,29,0.12)',
                                border: '1px solid rgba(219,0,29,0.35)',
                                color: 'rgba(219,0,29,0.8)',
                                cursor: 'pointer',
                                padding: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >×</button>
                    </div>
                )}
            </div>

            {/* Collapse toggle */}
            {hasChildren && (
                <button
                    onClick={e => { e.stopPropagation(); onCollapse() }}
                    style={{
                        position: 'absolute',
                        bottom: -10,
                        left: CARD / 2 - 9,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background: '#1a1a1c',
                        border: `1px solid ${border}`,
                        color: 'rgba(237,237,237,0.5)',
                        cursor: 'pointer',
                        fontSize: '0.6rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 2,
                        padding: 0,
                    }}
                    title={isCollapsed ? 'Expand' : 'Collapse'}
                >
                    {isCollapsed ? '▶' : '▼'}
                </button>
            )}
        </div>
    )
}

// ── Edit panel ────────────────────────────────────────────────────────────────

interface EditPanelProps {
    unit: J2OrbatUnit
    onUpdate: (u: J2OrbatUnit) => void
    onClose: () => void
}

function EditPanel({ unit, onUpdate, onClose }: EditPanelProps) {
    function fld(key: keyof J2OrbatUnit, label: string, type: 'text' | 'number' = 'text') {
        return (
            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>{label}</div>
                <input
                    type={type}
                    value={(unit[key] as string | number | undefined) ?? ''}
                    onChange={e => onUpdate({
                        ...unit,
                        [key]: type === 'number' ? (e.target.value ? parseInt(e.target.value, 10) : undefined) : e.target.value,
                    })}
                    style={inputStyle}
                />
            </div>
        )
    }

    function selEchelon(label: string, options: [string, string][]) {
        return (
            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>{label}</div>
                <select
                    value={unit.echelon ?? ''}
                    onChange={e => onUpdate({ ...unit, echelon: (e.target.value as J2OrbatUnit['echelon']) || undefined })}
                    style={{ ...inputStyle, cursor: 'pointer' }}
                >
                    <option value=''>—</option>
                    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
            </div>
        )
    }

    function selStatus(label: string, options: [string, string][]) {
        return (
            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>{label}</div>
                <select
                    value={unit.status ?? ''}
                    onChange={e => onUpdate({ ...unit, status: (e.target.value as J2OrbatUnit['status']) || undefined })}
                    style={{ ...inputStyle, cursor: 'pointer' }}
                >
                    <option value=''>—</option>
                    {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
            </div>
        )
    }

    function chk(key: keyof J2OrbatUnit, label: string) {
        return (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: 'rgba(237,237,237,0.65)', cursor: 'pointer', marginBottom: 6 }}>
                <input
                    type='checkbox'
                    checked={(unit[key] as boolean) ?? false}
                    onChange={e => onUpdate({ ...unit, [key]: e.target.checked })}
                    style={{ accentColor: 'rgba(219,0,29,0.8)' }}
                />
                {label}
            </label>
        )
    }

    return (
        <div style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 200,
            height: '100%',
            background: '#0d0d0f',
            borderLeft: '1px solid rgba(255,255,255,0.08)',
            overflowY: 'auto',
            padding: '12px 12px',
            zIndex: 20,
            boxSizing: 'border-box',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.6)' }}>Edit Unit</div>
                <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(237,237,237,0.4)', cursor: 'pointer', fontSize: '0.9rem', padding: 0 }}>×</button>
            </div>

            {fld('name', 'Name')}
            {fld('callsign', 'Callsign')}

            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>Unit Type</div>
                <select value={unit.unitType} onChange={e => onUpdate({ ...unit, unitType: e.target.value as J2OrbatUnit['unitType'] })} style={{ ...inputStyle, cursor: 'pointer' }}>
                    {(['hq', 'platoon', 'section', 'fireteam', 'element', 'vehicle', 'individual'] as const).map(t => (
                        <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                    ))}
                </select>
            </div>

            {selEchelon('Echelon', [
                ['brigade', 'Brigade'],
                ['battalion', 'Battalion'],
                ['company', 'Company'],
                ['platoon', 'Platoon'],
                ['section', 'Section'],
                ['team', 'Team'],
                ['individual', 'Individual'],
            ])}

            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>Faction</div>
                <select value={unit.faction} onChange={e => onUpdate({ ...unit, faction: e.target.value as J2OrbatUnit['faction'] })} style={{ ...inputStyle, cursor: 'pointer' }}>
                    <option value='friendly'>Friendly</option>
                    <option value='enemy'>Enemy</option>
                    <option value='neutral'>Neutral</option>
                </select>
            </div>

            {selStatus('Status', [
                ['agreed', 'Agreed'],
                ['estimate', 'Estimate'],
                ['pending', 'Pending'],
                ['proposal', 'Proposal'],
            ])}

            {fld('commander', 'Commander')}
            {fld('headcount', 'Headcount', 'number')}

            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>Inventory</div>
                <input
                    type='text'
                    value={unit.inventory ?? ''}
                    onChange={e => onUpdate({ ...unit, inventory: e.target.value || undefined })}
                    style={inputStyle}
                    placeholder='Vehicles / equipment…'
                />
            </div>

            <div style={{ marginBottom: 8 }}>
                <div style={lblStyle}>Notes</div>
                <textarea
                    value={unit.notes ?? ''}
                    onChange={e => onUpdate({ ...unit, notes: e.target.value || undefined })}
                    rows={3}
                    style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
                />
            </div>

            {chk('isHQ', 'HQ unit')}
            {chk('isPlayerUnit', 'Player unit')}
            {chk('staffOnly', 'Staff only (hidden from players)')}
        </div>
    )
}

// ── Main component ─────────────────────────────────────────────────────────────

interface OrbatChartProps {
    units: J2OrbatUnit[]
    campaignId: string
    isLead: boolean
    onSaved: (units: J2OrbatUnit[]) => void
}

export default function OrbatChart({ units: initialUnits, campaignId, isLead, onSaved }: OrbatChartProps) {
    const [units, setUnits] = useState<J2OrbatUnit[]>(initialUnits ?? [])
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
    const [playerView, setPlayerView] = useState(false)
    const [editMode, setEditMode] = useState(false)
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [zoom, setZoom] = useState(1)
    const [pan, setPan] = useState({ x: 0, y: 0 })
    const [saving, setSaving] = useState(false)
    const [history, setHistory] = useState<J2OrbatUnit[][]>([])
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

    const containerRef = useRef<HTMLDivElement>(null)
    const isPanning = useRef(false)
    const lastMouse = useRef({ x: 0, y: 0 })

    const visibleUnits = useMemo(
        () => playerView ? units.filter(u => !u.staffOnly) : units,
        [units, playerView]
    )

    // Build trees per faction (root nodes grouped by faction of the root unit)
    const friendlyRoots = useMemo(
        () => buildTree(visibleUnits, null).filter(n => n.unit.faction === 'friendly'),
        [visibleUnits]
    )
    const enemyRoots = useMemo(
        () => buildTree(visibleUnits, null).filter(n => n.unit.faction === 'enemy'),
        [visibleUnits]
    )
    const neutralRoots = useMemo(
        () => buildTree(visibleUnits, null).filter(n => n.unit.faction === 'neutral'),
        [visibleUnits]
    )

    // Fall back to a flat tree if no faction split is needed
    const allRoots = useMemo(() => buildTree(visibleUnits, null), [visibleUnits])

    const hasFactionSplit = useMemo(() => {
        const factions = new Set(visibleUnits.filter(u => u.parentId === null).map(u => u.faction))
        return factions.has('friendly') && factions.has('enemy')
    }, [visibleUnits])

    // Build placements
    const { placements, totalW, totalH, edgeList } = useMemo(() => {
        const pad = 40
        let allPlacements: Placement[] = []
        let totalW = pad * 2
        let totalH = pad * 2

        if (hasFactionSplit) {
            const groups = [
                { label: 'BLUFOR', nodes: friendlyRoots, x: pad },
                { label: 'OPFOR', nodes: enemyRoots, x: 0 },
                { label: 'Neutral', nodes: neutralRoots, x: 0 },
            ].filter(g => g.nodes.length > 0)

            let cursorX = pad

            for (const group of groups) {
                const groupPlacements: Placement[] = []
                let groupW = 0
                let cx = 0

                for (const root of group.nodes) {
                    const sz = measure(root, collapsed)
                    const ps = place(root, cx, pad, collapsed)
                    groupPlacements.push(...ps)
                    cx += sz.w + GAP
                    groupW += sz.w + GAP
                }
                groupW = Math.max(0, groupW - GAP)

                const shifted = groupPlacements.map(p => ({ ...p, x: p.x + cursorX }))
                allPlacements.push(...shifted)
                cursorX += groupW + GAP * 3
            }

            totalW = cursorX + pad
            const maxY = allPlacements.reduce((m, p) => {
                const u = visibleUnits.find(u => u.id === p.id)
                const h = u ? cardHeight(u) : CARD_H_BASE
                return Math.max(m, p.y + h)
            }, 0)
            totalH = maxY + pad * 2
        } else {
            let cx = pad
            for (const root of allRoots) {
                const sz = measure(root, collapsed)
                const ps = place(root, cx, pad, collapsed)
                allPlacements.push(...ps)
                cx += sz.w + GAP * 2
            }
            const maxX = allPlacements.reduce((m, p) => Math.max(m, p.x + CARD), 0)
            const maxY = allPlacements.reduce((m, p) => {
                const u = visibleUnits.find(u => u.id === p.id)
                const h = u ? cardHeight(u) : CARD_H_BASE
                return Math.max(m, p.y + h)
            }, 0)
            totalW = Math.max(maxX + pad, 200)
            totalH = Math.max(maxY + pad * 2, 200)
        }

        const edgeList = buildEdges(allPlacements, visibleUnits, collapsed)
        return { placements: allPlacements, totalW, totalH, edgeList }
    }, [visibleUnits, collapsed, hasFactionSplit, friendlyRoots, enemyRoots, neutralRoots, allRoots])

    const totals = useMemo(() => computeTotals(visibleUnits), [visibleUnits])

    // ── Pan & zoom handlers ──────────────────────────────────────────────────

    function handleWheel(e: React.WheelEvent) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? 0.9 : 1.1
        setZoom(z => Math.min(3, Math.max(0.15, z * delta)))
    }

    function handleMouseDown(e: React.MouseEvent) {
        if ((e.target as HTMLElement).closest('button, input, select, textarea')) return
        if (e.button !== 0) return
        isPanning.current = true
        lastMouse.current = { x: e.clientX, y: e.clientY }
    }

    function handleMouseMove(e: React.MouseEvent) {
        if (!isPanning.current) return
        const dx = e.clientX - lastMouse.current.x
        const dy = e.clientY - lastMouse.current.y
        lastMouse.current = { x: e.clientX, y: e.clientY }
        setPan(p => ({ x: p.x + dx / zoom, y: p.y + dy / zoom }))
    }

    function handleMouseUp() {
        isPanning.current = false
    }

    function fitView() {
        if (!containerRef.current) return
        const rect = containerRef.current.getBoundingClientRect()
        if (totalW <= 0 || totalH <= 0) return
        const scaleX = rect.width / (totalW + 80)
        const scaleY = rect.height / (totalH + 80)
        const newZoom = Math.min(Math.min(scaleX, scaleY), 1)
        setZoom(newZoom)
        setPan({ x: 40, y: 40 })
    }

    // Auto-fit on first render when units are present
    const hasFit = useRef(false)
    useEffect(() => {
        if (!hasFit.current && visibleUnits.length > 0) {
            hasFit.current = true
            setTimeout(fitView, 50)
        }
    })

    // ── Undo ─────────────────────────────────────────────────────────────────

    const pushHistory = useCallback((prev: J2OrbatUnit[]) => {
        setHistory(h => [...h.slice(-19), prev])
    }, [])

    function undo() {
        if (history.length === 0) return
        const prev = history[history.length - 1]
        setHistory(h => h.slice(0, -1))
        setUnits(prev)
    }

    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (e.ctrlKey && e.key === 'z') { e.preventDefault(); undo() }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    })

    // ── Unit mutations ────────────────────────────────────────────────────────

    function addUnit(parentId: string | null) {
        pushHistory(units)
        const parentUnit = parentId ? units.find(u => u.id === parentId) : null
        const newUnit: J2OrbatUnit = {
            id: crypto.randomUUID(),
            parentId,
            name: 'New Unit',
            unitType: 'element',
            faction: parentUnit?.faction ?? 'friendly',
            isPlayerUnit: true,
            staffOnly: false,
        }
        setUnits(prev => [...prev, newUnit])
        setSelectedId(newUnit.id)
    }

    function updateUnit(updated: J2OrbatUnit) {
        setUnits(prev => prev.map(u => u.id === updated.id ? updated : u))
    }

    function deleteSubtree(id: string) {
        const toDelete = new Set<string>([id])
        let changed = true
        while (changed) {
            changed = false
            for (const u of units) {
                if (u.parentId && toDelete.has(u.parentId) && !toDelete.has(u.id)) {
                    toDelete.add(u.id)
                    changed = true
                }
            }
        }
        pushHistory(units)
        setUnits(prev => prev.filter(u => !toDelete.has(u.id)))
        if (selectedId && toDelete.has(selectedId)) setSelectedId(null)
        setDeleteConfirm(null)
    }

    // ── Save ──────────────────────────────────────────────────────────────────

    async function saveOrbat() {
        setSaving(true)
        try {
            const res = await fetch(`/api/j2/campaigns/${campaignId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ orbatUnits: units }),
            })
            if (res.ok) onSaved(units)
        } catch { /* silently fail */ } finally {
            setSaving(false)
        }
    }

    // ── Render ────────────────────────────────────────────────────────────────

    const selectedUnit = selectedId ? units.find(u => u.id === selectedId) ?? null : null

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#0a0a0b' }}>
            {/* Toolbar */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 12px',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
                flexShrink: 0,
                flexWrap: 'wrap',
                background: 'rgba(0,0,0,0.25)',
            }}>
                {/* View toggle */}
                <div style={{ display: 'flex', gap: 3 }}>
                    {(['Staff View', 'Player View'] as const).map((v, i) => {
                        const active = i === 0 ? !playerView : playerView
                        return (
                            <button key={v} onClick={() => setPlayerView(i === 1)}
                                style={{ padding: '4px 9px', fontSize: '0.6rem', fontWeight: 700, cursor: 'pointer', background: active ? 'rgba(219,0,29,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${active ? 'rgba(219,0,29,0.4)' : 'rgba(255,255,255,0.08)'}`, color: active ? 'rgba(219,0,29,0.85)' : 'rgba(237,237,237,0.35)' }}>
                                    {v}
                                </button>
                        )
                    })}
                </div>

                <div style={{ width: 1, height: 18, background: 'rgba(255,255,255,0.08)' }} />

                {/* Edit mode */}
                {isLead && (
                    <button
                        onClick={() => setEditMode(v => !v)}
                        style={{ padding: '4px 9px', fontSize: '0.6rem', fontWeight: 700, cursor: 'pointer', background: editMode ? 'rgba(219,160,0,0.12)' : 'rgba(255,255,255,0.03)', border: `1px solid ${editMode ? 'rgba(219,160,0,0.4)' : 'rgba(255,255,255,0.08)'}`, color: editMode ? 'rgba(219,160,0,0.9)' : 'rgba(237,237,237,0.4)' }}
                    >
                        {editMode ? 'Edit Mode ON' : 'Edit Mode'}
                    </button>
                )}

                {/* Add root unit */}
                {editMode && (
                    <button
                        onClick={() => addUnit(null)}
                        style={{ padding: '4px 9px', fontSize: '0.6rem', fontWeight: 700, cursor: 'pointer', background: 'rgba(0,200,80,0.08)', border: '1px solid rgba(0,200,80,0.3)', color: 'rgba(0,200,80,0.8)' }}
                    >
                        + Add Root
                    </button>
                )}

                <div style={{ width: 1, height: 18, background: 'rgba(255,255,255,0.08)' }} />

                {/* Zoom */}
                <button onClick={() => setZoom(z => Math.min(3, z * 1.2))} style={{ padding: '4px 8px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>+</button>
                <button onClick={() => setZoom(z => Math.max(0.15, z * 0.8))} style={{ padding: '4px 8px', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>−</button>
                <button onClick={fitView} style={{ padding: '4px 8px', fontSize: '0.6rem', fontWeight: 700, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>Fit</button>
                <span style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.25)', minWidth: 36 }}>{Math.round(zoom * 100)}%</span>

                {/* Save */}
                {isLead && (
                    <button
                        onClick={saveOrbat}
                        disabled={saving}
                        style={{ marginLeft: 'auto', padding: '4px 12px', fontSize: '0.6rem', fontWeight: 700, background: 'rgba(0,200,80,0.1)', border: '1px solid rgba(0,200,80,0.35)', color: 'rgba(0,200,80,0.8)', cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.6 : 1 }}
                    >
                        {saving ? 'Saving…' : 'Save ORBAT'}
                    </button>
                )}
            </div>

            {/* Chart viewport */}
            <div
                ref={containerRef}
                onWheel={handleWheel}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                style={{
                    flex: 1,
                    position: 'relative',
                    overflow: 'hidden',
                    cursor: isPanning.current ? 'grabbing' : 'grab',
                    background: '#0a0a0b',
                }}
            >
                {/* Subtle grid */}
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)',
                    backgroundSize: '32px 32px',
                    pointerEvents: 'none',
                }} />

                {/* Inner transformed div */}
                <div style={{
                    position: 'absolute',
                    transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
                    transformOrigin: '0 0',
                    width: totalW,
                    height: totalH,
                }}>
                    {/* SVG edges */}
                    <svg
                        style={{ position: 'absolute', inset: 0, width: totalW, height: totalH, pointerEvents: 'none', overflow: 'visible' }}
                    >
                        {/* Faction divider */}
                        {hasFactionSplit && (() => {
                            const friendlyPs = placements.filter(p => {
                                const u = visibleUnits.find(u => u.id === p.id)
                                return u?.faction === 'friendly'
                            })
                            const enemyPs = placements.filter(p => {
                                const u = visibleUnits.find(u => u.id === p.id)
                                return u?.faction === 'enemy'
                            })
                            if (friendlyPs.length === 0 || enemyPs.length === 0) return null
                            const maxFriendlyX = Math.max(...friendlyPs.map(p => p.x + CARD))
                            const minEnemyX = Math.min(...enemyPs.map(p => p.x))
                            const divX = (maxFriendlyX + minEnemyX) / 2
                            return (
                                <>
                                    <line
                                        x1={divX} y1={0} x2={divX} y2={totalH}
                                        stroke='rgba(255,255,255,0.06)' strokeWidth={1} strokeDasharray='6 4'
                                    />
                                    <text x={divX - 36} y={22} fill='rgba(60,160,255,0.35)' fontSize={10} fontWeight={700} letterSpacing={2}>BLUFOR</text>
                                    <text x={divX + 8} y={22} fill='rgba(219,0,29,0.35)' fontSize={10} fontWeight={700} letterSpacing={2}>OPFOR</text>
                                </>
                            )
                        })()}

                        {edgeList.map((e, i) => {
                            const parent = visibleUnits.find(u => u.id === e.parentId)
                            const child = visibleUnits.find(u => u.id === e.childId)
                            const color = parent ? FACTION_BORDER[parent.faction] : 'rgba(255,255,255,0.12)'
                            const isSelected = selectedId === e.childId || selectedId === e.parentId
                            return (
                                <path
                                    key={i}
                                    d={e.d}
                                    fill='none'
                                    stroke={isSelected ? 'rgba(237,237,237,0.4)' : color}
                                    strokeWidth={isSelected ? 1.5 : 1}
                                    strokeOpacity={child?.staffOnly ? 0.35 : 0.65}
                                />
                            )
                        })}
                    </svg>

                    {/* Unit cards */}
                    {placements.map(p => {
                        const unit = visibleUnits.find(u => u.id === p.id)
                        if (!unit) return null
                        const hasChildren = visibleUnits.some(u => u.parentId === unit.id)
                        return (
                            <UnitCard
                                key={unit.id}
                                unit={unit}
                                x={p.x}
                                y={p.y}
                                selected={selectedId === unit.id}
                                editMode={editMode}
                                onClick={() => {
                                    if (editMode) {
                                        setSelectedId(id => id === unit.id ? null : unit.id)
                                    }
                                }}
                                onAddChild={() => addUnit(unit.id)}
                                onDelete={() => setDeleteConfirm(unit.id)}
                                onCollapse={() => setCollapsed(c => {
                                    const next = new Set(c)
                                    if (next.has(unit.id)) next.delete(unit.id)
                                    else next.add(unit.id)
                                    return next
                                })}
                                isCollapsed={collapsed.has(unit.id)}
                                hasChildren={hasChildren}
                                playerView={playerView}
                            />
                        )
                    })}
                </div>

                {/* Force totals panel */}
                <div style={{
                    position: 'absolute',
                    top: 12,
                    right: editMode && selectedUnit ? 212 : 12,
                    background: 'rgba(10,10,11,0.88)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderTop: '2px solid rgba(219,0,29,0.4)',
                    padding: '10px 12px',
                    zIndex: 10,
                    minWidth: 140,
                    transition: 'right 0.15s',
                }}>
                    <div style={{ fontSize: '0.52rem', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(219,0,29,0.55)', marginBottom: 8 }}>Force Totals</div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 6 }}>
                        <span style={{ fontSize: '0.62rem', color: 'rgba(237,237,237,0.4)' }}>Total</span>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'rgba(237,237,237,0.85)' }}>{totals.total} pax</span>
                    </div>

                    <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', marginBottom: 6 }} />

                    {totals.friendly > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
                            <span style={{ fontSize: '0.6rem', color: 'rgba(60,160,255,0.6)' }}>BLUFOR</span>
                            <span style={{ fontSize: '0.68rem', color: 'rgba(60,160,255,0.85)' }}>{totals.friendly}</span>
                        </div>
                    )}
                    {totals.enemy > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
                            <span style={{ fontSize: '0.6rem', color: 'rgba(219,0,29,0.65)' }}>OPFOR</span>
                            <span style={{ fontSize: '0.68rem', color: 'rgba(219,0,29,0.85)' }}>{totals.enemy}</span>
                        </div>
                    )}
                    {totals.neutral > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
                            <span style={{ fontSize: '0.6rem', color: 'rgba(120,200,120,0.6)' }}>Neutral</span>
                            <span style={{ fontSize: '0.68rem', color: 'rgba(120,200,120,0.85)' }}>{totals.neutral}</span>
                        </div>
                    )}

                    <div style={{ height: 1, background: 'rgba(255,255,255,0.05)', margin: '6px 0' }} />

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 3 }}>
                        <span style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.3)' }}>Players</span>
                        <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.6)' }}>{totals.playerUnits}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
                        <span style={{ fontSize: '0.6rem', color: 'rgba(237,237,237,0.3)' }}>Staff</span>
                        <span style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.6)' }}>{totals.staffOnly}</span>
                    </div>
                </div>

                {/* Edit panel */}
                {editMode && selectedUnit && (
                    <EditPanel
                        unit={selectedUnit}
                        onUpdate={u => { pushHistory(units); updateUnit(u) }}
                        onClose={() => setSelectedId(null)}
                    />
                )}

                {/* Empty state */}
                {visibleUnits.length === 0 && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                        <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.2)', marginBottom: 6 }}>No ORBAT units.</div>
                            {isLead && !editMode && (
                                <div style={{ fontSize: '0.68rem', color: 'rgba(237,237,237,0.15)' }}>Enable Edit Mode and click + Add Root to begin.</div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Delete confirm modal */}
            {deleteConfirm && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ background: '#0f0f10', border: '1px solid rgba(219,0,29,0.3)', borderTop: '2px solid rgba(219,0,29,0.7)', padding: '22px 26px', maxWidth: 360, width: '90%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'rgba(237,237,237,0.9)' }}>Delete Unit?</div>
                        <div style={{ fontSize: '0.78rem', color: 'rgba(237,237,237,0.5)' }}>
                            This will also delete all subordinate units in this subtree.
                        </div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button onClick={() => setDeleteConfirm(null)} style={{ padding: '7px 14px', fontSize: '0.7rem', fontWeight: 700, background: 'none', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(237,237,237,0.4)', cursor: 'pointer' }}>CANCEL</button>
                            <button onClick={() => deleteSubtree(deleteConfirm)} style={{ padding: '7px 14px', fontSize: '0.7rem', fontWeight: 700, background: 'rgba(219,0,29,0.2)', border: '1px solid rgba(219,0,29,0.5)', color: 'rgba(237,237,237,0.85)', cursor: 'pointer' }}>DELETE</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}



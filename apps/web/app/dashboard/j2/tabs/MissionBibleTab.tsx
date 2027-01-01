'use client'

import { useState } from 'react'
import MissionMakingBibleContent from './mission-bible/MissionMakingBibleContent'
import ModDatabaseTab from './mission-bible/ModDatabaseTab'
import EdenCompositionsTab from './mission-bible/EdenCompositionsTab'

type SubTab = 'bible' | 'mods' | 'compositions'

const subTabBtn = (active: boolean): React.CSSProperties => ({
    fontSize: '0.65rem',
    fontWeight: 700,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    padding: '5px 16px',
    background: active ? 'rgba(219,0,29,0.25)' : 'rgba(255,255,255,0.05)',
    border: `1px solid ${active ? 'rgba(219,0,29,0.5)' : 'var(--line-2)'}`,
    color: active ? 'var(--foreground)' : 'rgba(237,237,237,0.5)',
    cursor: 'pointer',
    borderRadius: 2,
    transition: 'background 0.12s, color 0.12s',
})

/**
 * Mission Making Bible — outer container with three sub-tabs:
 *  1. Mission Making Bible (the versioned document)
 *  2. Mod Database         (ARMA 3 mods catalogue)
 *  3. Eden Compositions    (Eden Editor compositions catalogue)
 */
export default function MissionBibleTab() {
    const [subTab, setSubTab] = useState<SubTab>('bible')

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            {/* Sub-tab bar */}
            <div style={{
                display: 'flex',
                gap: 6,
                padding: '12px 24px 0',
                borderBottom: '1px solid var(--line-2)',
                paddingBottom: 12,
                flexShrink: 0,
            }}>
                <button type='button' style={subTabBtn(subTab === 'bible')} onClick={() => setSubTab('bible')}>
                    Mission Making Bible
                </button>
                <button type='button' style={subTabBtn(subTab === 'mods')} onClick={() => setSubTab('mods')}>
                    Mod Database
                </button>
                <button type='button' style={subTabBtn(subTab === 'compositions')} onClick={() => setSubTab('compositions')}>
                    Eden Compositions
                </button>
            </div>

            {/* Content area */}
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                {subTab === 'bible' && <MissionMakingBibleContent />}
                {subTab === 'mods' && <ModDatabaseTab />}
                {subTab === 'compositions' && <EdenCompositionsTab />}
            </div>
        </div>
    )
}

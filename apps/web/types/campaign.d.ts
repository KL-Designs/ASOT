interface J2Campaign {
    _id: import('mongodb').ObjectId
    title: string
    codename?: string
    status: 'planning' | 'active' | 'completed' | 'archived'
    branches: { id: string; name: string }[]
    createdById: string
    createdByName: string
    createdAt: Date
    updatedAt: Date
    wizardStage: number   // 0–10, 0 = not started, 10 = complete
    wizardComplete: boolean
    decisions: J2WizardDecision[]
    orbatUnits: J2OrbatUnit[]
    prepChecklists?: J2MissionPrepChecklist[]
}

interface J2BattleMapMarker {
    id: string
    label: string
    markerType: 'friendly' | 'enemy' | 'objective' | 'poi' | 'note'
    xPct: number
    yPct: number
    notes?: string
}

interface J2BattleMapSnapshot {
    _id: import('mongodb').ObjectId
    campaignId: string
    operationId?: string
    weekNumber?: number
    label: string
    situationNote?: string
    markers: J2BattleMapMarker[]
    createdById: string
    createdByName: string
    createdAt: Date
    updatedAt: Date
}

interface J2PrepCheckItem {
    id: string
    label: string
    checked: boolean
    checkedById?: string
    checkedByName?: string
    checkedAt?: Date
    notes?: string
    category: 'planning' | 'technical' | 'coordination' | 'media'
}

interface J2MissionPrepChecklist {
    missionLabel: string
    items: J2PrepCheckItem[]
    createdAt: Date
    updatedAt: Date
}

interface J2WizardDecision {
    stage: number       // 1–10
    stageName: string
    summary: string     // AI-generated markdown summary
    completedAt: Date
}

interface J2WizardMessage {
    _id: import('mongodb').ObjectId
    campaignId: string      // string form of campaign ObjectId
    role: 'user' | 'assistant'
    content: string
    stage: number           // which wizard stage this message belongs to
    createdAt: Date
}

interface J2CampaignIntel {
    _id: import('mongodb').ObjectId
    campaignId: string
    entryType: 'unit' | 'location' | 'document' | 'npc' | 'event' | 'other'
    title: string
    content: string
    playerContent?: string
    classification: 'top_secret' | 'secret' | 'confidential' | 'unclassified'
    isStaffTruth: boolean
    confidence: 'confirmed' | 'probable' | 'possible' | 'speculative'
    status: 'draft' | 'submitted' | 'approved' | 'rejected'
    aiGenerated: boolean
    linkedUnitId?: string
    linkedOperationId?: string
    tags: string[]
    submittedById: string
    submittedByName: string
    reviewedById?: string
    reviewedByName?: string
    reviewNotes?: string
    createdAt: Date
    updatedAt: Date
}

interface J2OrbatUnit {
    id: string              // client-generated UUID
    parentId: string | null // null = root
    name: string
    callsign?: string
    unitType: 'hq' | 'platoon' | 'section' | 'fireteam' | 'element' | 'vehicle' | 'individual'
    commander?: string      // name/callsign of commander
    headcount?: number
    faction: 'friendly' | 'enemy' | 'neutral'
    isPlayerUnit: boolean
    staffOnly: boolean      // true = hidden from player-facing views
    notes?: string
    echelon?: 'brigade' | 'battalion' | 'company' | 'platoon' | 'section' | 'team' | 'individual'
    isHQ?: boolean
    status?: 'agreed' | 'estimate' | 'pending' | 'proposal'
    inventory?: string
}

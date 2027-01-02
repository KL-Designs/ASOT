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
}

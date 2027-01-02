/**
 * Seed script: populate j2_acronyms collection with ASOT standard acronyms.
 * Run from repo root: node scripts/seed-j2-acronyms.mjs
 * Safe to re-run — uses upsert on abbreviation so duplicates are skipped.
 */

import { MongoClient } from 'mongodb'
import * as dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: resolve(__dirname, '../.env') })

const uri = process.env.MONGO_URI
const db  = process.env.MONGO_DB
if (!uri || !db) { console.error('MONGO_URI / MONGO_DB not set'); process.exit(1) }

// ── Approved acronyms (provided by J4 / ASOT staff) ──────────────────────────

const approved = [
    { abbreviation: '1IC',    expansion: 'First In Charge' },
    { abbreviation: '2IC',    expansion: 'Second In Charge' },
    { abbreviation: '3IC',    expansion: 'Third In Charge' },
    { abbreviation: 'AAR',    expansion: 'After Action Report' },
    { abbreviation: 'AoA',    expansion: 'Avenues of Approach' },
    { abbreviation: 'BPT',    expansion: 'Be Prepared To' },
    { abbreviation: 'BUA',    expansion: 'Built Up Area' },
    { abbreviation: 'COA',    expansion: 'Course of Action' },
    { abbreviation: 'C/S',    expansion: 'Call Sign' },
    { abbreviation: 'All C/S', expansion: 'All Call Signs' },
    { abbreviation: 'CCP',    expansion: 'Casualty Collection Point' },
    { abbreviation: 'COC',    expansion: 'Chain of Command' },
    { abbreviation: 'COY',    expansion: 'Company' },
    { abbreviation: 'CP',     expansion: 'Checkpoint' },
    { abbreviation: 'CPP',    expansion: 'Close Personal Protection' },
    { abbreviation: 'CSS',    expansion: 'Combat Service Support' },
    { abbreviation: 'DFSW',   expansion: 'Direct Fire Support Weapons' },
    { abbreviation: 'DT',     expansion: 'Decisive Terrain' },
    { abbreviation: 'EN',     expansion: 'Enemy' },
    { abbreviation: 'ERV',    expansion: 'Emergency Rendezvous' },
    { abbreviation: 'FOB',    expansion: 'Forward Operating Base' },
    { abbreviation: 'FOF',    expansion: 'Field of Fire' },
    { abbreviation: 'FR',     expansion: 'Friendly' },
    { abbreviation: 'FSP',    expansion: 'Force Separation Point' },
    { abbreviation: 'GR',     expansion: 'Grid Reference' },
    { abbreviation: 'FUP',    expansion: 'Form Up Point' },
    { abbreviation: 'HVT',    expansion: 'High Value Target' },
    { abbreviation: 'IAW',    expansion: 'In Accordance With' },
    { abbreviation: 'IOT',    expansion: 'In Order To' },
    { abbreviation: 'ISR',    expansion: 'Intelligence, Surveillance, Reconnaissance' },
    { abbreviation: 'IVO',    expansion: 'In Vicinity Of' },
    { abbreviation: 'JTAC',   expansion: 'Joint Terminal Attack Controller' },
    { abbreviation: 'LOD',    expansion: 'Line of Departure (Starting location for an assault)' },
    { abbreviation: 'LD',     expansion: 'Line of Departure (Starting location for an assault)' },
    { abbreviation: 'LOE',    expansion: 'Limit of Exploitation' },
    { abbreviation: 'LOS',    expansion: 'Line of Sight' },
    { abbreviation: 'ME',     expansion: 'Main Effort' },
    { abbreviation: 'MSR',    expansion: 'Main Supply/Service Route' },
    { abbreviation: 'N/C',    expansion: 'No Change' },
    { abbreviation: 'NAI',    expansion: 'Named Area of Interest' },
    { abbreviation: 'NFE',    expansion: 'Night Fighting Equipment' },
    { abbreviation: 'NLT',    expansion: 'No Later Than' },
    { abbreviation: 'O/O',    expansion: 'On Order' },
    { abbreviation: 'OBJ',    expansion: 'Objective' },
    { abbreviation: 'OFOF',   expansion: 'Observation and Fields of Fire / Order For Opening Fire (context-dependent)' },
    { abbreviation: 'OOM',    expansion: 'Order of March' },
    { abbreviation: 'OS',     expansion: 'Offensive Support (Mortars, artillery or direct fires from fixed weapons)' },
    { abbreviation: 'PIR',    expansion: 'Primary Information Requirement' },
    { abbreviation: 'PL',     expansion: 'Platoon' },
    { abbreviation: 'POI',    expansion: 'Point of Interest' },
    { abbreviation: 'QRF',    expansion: 'Quick Reaction Force' },
    { abbreviation: 'RATEL',  expansion: 'Radio Telecommunications' },
    { abbreviation: 'RL',     expansion: 'Report Line' },
    { abbreviation: 'ROE',    expansion: 'Rules of Engagement' },
    { abbreviation: 'RV',     expansion: 'Rendezvous' },
    { abbreviation: 'SA',     expansion: 'Situational Awareness' },
    { abbreviation: 'SBF',    expansion: 'Support by Fire' },
    { abbreviation: 'SOP',    expansion: 'Standard Operating Procedure' },
    { abbreviation: 'SOSRA',  expansion: 'Suppress, Obscure, Secure, Reduce, Assault (Obstacle breaching procedure)' },
    { abbreviation: 'SP',     expansion: 'Survey Point' },
    { abbreviation: 'SSE',    expansion: 'Sensitive Site Exploitation' },
    { abbreviation: 'SSR',    expansion: 'Secondary Supply/Service Route' },
    { abbreviation: 'TAI',    expansion: 'Targeted Area of Interest' },
    { abbreviation: 'VCP',    expansion: 'Vehicle Check Point' },
]

// ── AI-suggested acronyms (pending J2 review) ─────────────────────────────────

const aiSuggested = [
    { abbreviation: 'AO',       expansion: 'Area of Operations' },
    { abbreviation: 'CAS',      expansion: 'Close Air Support' },
    { abbreviation: 'CASEVAC',  expansion: 'Casualty Evacuation' },
    { abbreviation: 'CO',       expansion: 'Commanding Officer' },
    { abbreviation: 'DZ',       expansion: 'Drop Zone' },
    { abbreviation: 'EXFIL',    expansion: 'Exfiltration' },
    { abbreviation: 'FO',       expansion: 'Forward Observer' },
    { abbreviation: 'HQ',       expansion: 'Headquarters' },
    { abbreviation: 'IED',      expansion: 'Improvised Explosive Device' },
    { abbreviation: 'INFIL',    expansion: 'Infiltration' },
    { abbreviation: 'KIA',      expansion: 'Killed in Action' },
    { abbreviation: 'LZ',       expansion: 'Landing Zone' },
    { abbreviation: 'MEDEVAC',  expansion: 'Medical Evacuation' },
    { abbreviation: 'OC',       expansion: 'Officer Commanding' },
    { abbreviation: 'OP',       expansion: 'Observation Post' },
    { abbreviation: 'OPORD',    expansion: 'Operations Order' },
    { abbreviation: 'ORBAT',    expansion: 'Order of Battle' },
    { abbreviation: 'RECCE',    expansion: 'Reconnaissance' },
    { abbreviation: 'SITREP',   expansion: 'Situation Report' },
    { abbreviation: 'TF',       expansion: 'Task Force' },
    { abbreviation: 'TIC',      expansion: 'Troops in Contact' },
    { abbreviation: 'TOC',      expansion: 'Tactical Operations Centre' },
    { abbreviation: 'UAV',      expansion: 'Unmanned Aerial Vehicle' },
    { abbreviation: 'UXO',      expansion: 'Unexploded Ordnance' },
    { abbreviation: 'WIA',      expansion: 'Wounded in Action' },
    { abbreviation: 'XO',       expansion: 'Executive Officer' },
]

const client = new MongoClient(uri)

try {
    await client.connect()
    const col = client.db(db).collection('j2_acronyms')

    const now = new Date()
    let upserted = 0

    for (const a of approved) {
        const r = await col.updateOne(
            { abbreviation: a.abbreviation },
            { $setOnInsert: { ...a, approved: true, createdAt: now } },
            { upsert: true },
        )
        if (r.upsertedCount) upserted++
    }

    for (const a of aiSuggested) {
        const r = await col.updateOne(
            { abbreviation: a.abbreviation },
            { $setOnInsert: { ...a, approved: false, suggestedFrom: 'seed-script', createdAt: now } },
            { upsert: true },
        )
        if (r.upsertedCount) upserted++
    }

    console.log(`Done — ${upserted} new acronyms inserted (${approved.length} approved, ${aiSuggested.length} pending review).`)
} finally {
    await client.close()
}

/** Which family a badge belongs to, and so the outline and enamel of its frame. Kept apart from badge.ts so that pages can use it without the 3D code. */
export type Family = 'course' | 'craft' | 'drive' | 'lab'
const FAMILY: Record<string, Family> = { comeback: 'craft', perfect: 'craft', stretch: 'craft', streak5: 'craft', closer: 'craft', fluent: 'craft', blackout: 'craft', proven: 'lab', pilot: 'drive', weather: 'drive', copilot: 'drive', steady: 'drive', duel: 'drive', arena: 'drive', mechanic: 'lab', tester: 'lab', inquiry: 'lab' }
export const familyOf = (id: string): Family => FAMILY[id] ?? 'course'

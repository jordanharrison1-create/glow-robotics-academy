// Curriculum links for the Republic of Ireland, kept apart so another region can be added later.
// Checked on 28 December 2026 against the Transition Year Programme Statement (Oide summary of the
// student dimensions) and the Junior Cycle Coding short course on curriculumonline.ie. The wording
// below is a short paraphrase, so check the official document before quoting it.
export const REGION = { name: 'Republic of Ireland', stage: 'Transition Year', currency: 'EUR' }
export const TY_DIMENSIONS = ['Being a Learner', 'Personal Growth', 'Civic and Community Engagement', 'Career Exploration']
export const JC_CODING: Record<string, string> = {
  '1.5': 'Work with algorithms', '1.6': 'Write code to carry out short tasks', '1.7': 'Use structured programming', '1.8': 'Test code and manage errors', '1.9': 'Evaluate work in groups',
  '3.1': 'Write code for short tasks using operators', '3.3': 'Use functions to organise code', '3.4': 'Control the flow of a program', '3.6': 'Document code', '3.7': 'Present code and explain it', '3.8': 'Test with other people', '3.9': 'Analyse code and find errors', '3.10': 'Reflect on the process',
}
export const LC_NOTE = 'This course prepares students for Leaving Certificate Computer Science. It does not cover that course.'

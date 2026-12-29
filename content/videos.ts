import { MODULES } from './modules.ts'

// Every place in the academy that is waiting for Jordan or Chris on camera. To add a recording, put the file in
// public/video and set `src` to its name, for example src: 'welcome.mp4'. The page then plays it instead of the frame.
// docs/SHOT_LIST.md has the same list, with a script outline for each.

export type Film = { id: string; title: string; mins: number; /** What the recording covers, in the viewer's words. */ brief: string; src?: string; captions?: string }
const BRIEF: Record<string, string> = {
  m0: 'What a program is, and what to expect from your first drive.',
  m1: 'A real robot on the bench. Each part is held up, named and switched on.',
  m2: 'Why pilots plan a flight before they take off, and how exact numbers keep a drone safe.',
  m3: 'The square from the workshop, and why a loop beats writing the same thing four times.',
  m4: 'How to break a big route into small pieces and name each piece.',
  m5: 'What a distance sensor really sees, shown with a hand, a box and a glass door.',
  m6: 'How a robot chooses. Two paths, one question, and what happens when the question is wrong.',
  m7: 'A bug we made ourselves in a real workshop, and how we found it.',
  m8: 'The move from blocks to Python, line by line, with nothing new to be afraid of.',
  m9: 'Why a robot that works alone needs a rule for when it is stuck.',
  m10: 'Meeting somebody whose day the robot could change, and what to ask them.',
  m11: 'What makes a good demonstration, and how to talk about something that went wrong.',
}
export const FILMS: Film[] = [
  { id: 'welcome', title: 'Welcome to the academy', mins: 2, brief: 'Who we are, what you will build over the twelve weeks and how to get going.' },
  { id: 'robots', title: 'Meet the nine units', mins: 3, brief: 'A walk through every robot: what it is for, how it moves and which one to try first.' },
  ...MODULES.map((m) => ({ id: m.id, title: m.title, mins: 2, brief: BRIEF[m.id] ?? m.idea })),
  { id: 'debugging', title: 'How we debug', mins: 2, brief: 'Read what happened, change one thing, run it again. A real fault, solved out loud.' },
  { id: 'teachers', title: 'Teacher walkthrough', mins: 5, brief: 'Set up a class, open a lesson, take over the screens and see who needs a hand.' },
  { id: 'schools', title: 'A word for school leaders', mins: 2, brief: 'What students get out of it, what it asks of staff and how it links to our workshop.' },
  { id: 'finish', title: 'Well done', mins: 1, brief: 'A message for students who finish, and where they could take it next.' },
]
export const film = (id: string) => FILMS.find((f) => f.id === id)!

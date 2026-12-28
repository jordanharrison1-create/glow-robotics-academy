// Three people to interview before the design project. They are made up, and the page says so.
// Each one asks for a gadget first. Good questions get past that to what they really need.

export type Ask = { q: string; a: string; /** Tells you something you could design for. */ good: boolean; why: string }
export type Person = {
  id: string; who: string; art: string; hello: string; asks: Ask[]
  needs: { text: string; reply: string }[]; answer: number
  /** What goes into the plan. */
  user: string; need: string; site: string; zone: string
}
export const ASKS = 3
export const PEOPLE: Person[] = [
  {
    id: 'home', who: 'A retired bus driver who lives alone', art: 'm10', hello: 'My hands are stiff and I use a stick. What I want is a robot that makes tea.',
    asks: [
      { q: 'Would you like a robot to help you?', a: 'Oh, that would be lovely.', good: false, why: 'Most people say yes to be polite. You learned nothing you can design for.' },
      { q: 'Walk me through the last time you made tea.', a: 'Kettle, cup, no bother. Then I have the cup in one hand and the stick in the other, and I spill half of it on the way to my chair.', good: true, why: 'Asking about the last time gets you a real story, not an opinion.' },
      { q: 'What do you do about it now?', a: 'I stand in the kitchen and drink it there. It is a bit lonely, to be honest. The window and the radio are in the other room.', good: true, why: 'How someone copes today shows how much the problem matters.' },
      { q: 'What colour should the robot be?', a: 'I have never thought about it. Green?', good: false, why: 'That is a detail for much later.' },
      { q: 'What is the hardest part?', a: 'The doorway. There is a small step in the floor, and I am watching the cup when I should be watching my feet.', good: true, why: 'Asking for the hardest part points you at the thing to test first.' },
      { q: 'How much would you pay for it?', a: 'I would have to see it first.', good: false, why: 'Nobody can price something that does not exist yet.' },
    ],
    needs: [
      { text: 'A robot that boils the kettle and makes tea', reply: 'That is what they asked for, but making the tea is no bother to them. Look at what happens after.' },
      { text: 'A way to get a hot cup from the kitchen to the chair without spilling it', reply: 'Yes. The problem is the walk, not the tea. A robot that carries is also much easier to build than one that brews.' },
      { text: 'A stronger walking stick', reply: 'It might help with walking, but they would still have only one free hand.' },
    ], answer: 1,
    user: 'A retired person who lives alone and walks with a stick', need: 'A way to get a hot drink from the kitchen to their chair without spilling it, because one hand is always on the stick', site: 'home', zone: 'person',
  },
  {
    id: 'farm', who: 'A sheep farmer who works alone', art: 'farm', hello: 'Get me one of those drones. The neighbours have one.',
    asks: [
      { q: 'What would the drone do for you?', a: 'Well, I would send it round to look at the gates.', good: true, why: 'Asking what a gadget is for gets you from the gadget to the job.' },
      { q: 'Tell me about the last time a gate caused trouble.', a: 'November. Someone left the bottom one open and I had forty sheep on the road at eleven at night.', good: true, why: 'One real story tells you when, where and how bad it was.' },
      { q: 'Do you like technology?', a: 'I do, when it works.', good: false, why: 'A friendly answer, but it does not tell you what to make.' },
      { q: 'What do you do about it now?', a: 'I walk the whole way down every night with a torch, whatever the weather. Nine nights out of ten it is shut.', good: true, why: 'Now you know the cost: a long walk, most of it for nothing.' },
      { q: 'Wouldn\'t a robot dog be cool?', a: 'I have a real dog.', good: false, why: 'You suggested your own idea. Questions that lead someone only tell you what you already think.' },
      { q: 'How many sheep do you have?', a: 'About two hundred.', good: false, why: 'A fact, but one that would not change your design.' },
    ],
    needs: [
      { text: 'A way to know the bottom gate is shut without walking down in the dark', reply: 'Yes. The need is to know, not to fly. A small robot that checks the gate would do it, and so would a sensor on the gate itself.' },
      { text: 'A drone with a camera', reply: 'That is the gadget they started with. What would they use it for?' },
      { text: 'A robot that rounds up sheep', reply: 'The dog has that covered. The sheep were only out because of something else.' },
    ], answer: 0,
    user: 'A sheep farmer who works alone', need: 'A way to know the bottom gate is shut at night, because it is a long walk in the dark and it is nearly always fine', site: 'garden', zone: 'gate',
  },
  {
    id: 'porter', who: 'A night porter in a hospital', art: 'hospital', hello: 'I need a robot that is faster than me. I never stop walking.',
    asks: [
      { q: 'What did you carry on your last shift?', a: 'Two beds and one wheelchair. The rest was small stuff. Blood samples, a blanket, a phone charger.', good: true, why: 'Specific questions about a real shift beat general ones.' },
      { q: 'Are you good at your job?', a: 'I would like to think so.', good: false, why: 'It sounds like a test, and it tells you nothing about the problem.' },
      { q: 'What happens while you are off fetching something small?', a: 'Somebody waits. Last night a man sat in the corridor for twenty minutes because I had gone to the lab with one tube.', good: true, why: 'You found who else is affected. It is not only the porter.' },
      { q: 'Would you use my robot?', a: 'I am sure it is very good.', good: false, why: 'People are kind about your idea. Ask about their life, not your robot.' },
      { q: 'Which part would you never hand over?', a: 'The patients. People are frightened at night. You talk to them on the way.', good: true, why: 'Knowing what must stay human is as useful as knowing what can change.' },
      { q: 'How tall should it be?', a: 'Not too tall?', good: false, why: 'Too early. You do not know the job yet.' },
    ],
    needs: [
      { text: 'A robot that moves patients quickly', reply: 'They told you that is the part to keep. People need someone to talk to.' },
      { text: 'A robot that runs faster than a person', reply: 'That is what they asked for. Speed is not the problem. Being in two places at once is.' },
      { text: 'A way to send small things around the hospital so that nobody is left waiting', reply: 'Yes. Send the small things by robot and the porter has time for people.' },
    ], answer: 2,
    user: 'A hospital porter who works nights', need: 'A way to send small things to the lab and back, because patients are left waiting every time they go themselves', site: 'warehouse', zone: 'bay 4',
  },
]
/** The places a project can be tested in, and where the robot can be asked to finish. */
export const PROJECT_ZONES: Record<string, string[]> = { warehouse: ['bay 2', 'bay 4'], home: ['kitchen', 'person', 'door'], garden: ['gate', 'shed'], rescue: ['survivor'] }

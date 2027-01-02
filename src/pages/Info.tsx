import { CONTACT } from '../../content/contact.ts'
import { LEGO_LINE } from '../../content/lessons.ts'

export function Info({ page }: { page: string }) {
  if (page === 'privacy') return <Privacy />
  if (page === 'privacy-students') return <StudentPrivacy />
  return <Credits />
}
/** Who to ask. The email and phone appear once they are in content/contact.ts. */
export const ContactLinks = () => <span className="contact-links">{CONTACT.email && <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>}{CONTACT.phone && <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>{CONTACT.phone}</a>}<a href={CONTACT.web}>{CONTACT.web.replace('https://www.', '')}</a></span>
export const Contact = () => <p><b>{CONTACT.name}</b><ContactLinks /></p>
function Privacy() {
  return (
    <div className="wrap narrow prose">
      <p className="why"><b>Draft.</b> This notice needs to be checked by a solicitor before any school uses the Academy.</p>
      <h1>Privacy notice</h1><p>For parents, guardians and school staff.</p>
      <h2>Who is responsible</h2><p>The school decides to use the Academy and is the data controller for its students. Glow Group runs the service for the school as a data processor, under a written agreement. Glow Group is the controller for teacher accounts and invoice requests.</p>
      <h2>How to reach us</h2><Contact />
      <h2>What we hold about students</h2><ul><li>A first name or nickname, sometimes with one initial. The student types it, or the teacher adds a class list of first names</li><li>If they use a school Google or Microsoft account: a scrambled number that lets us recognise the account next time. We do not keep the name, email or account number</li><li>Their class</li><li>Progress: programs, results, stars and dates used</li><li>Short written reflections, a project plan and their TY folder: goals, reviews, key moments, interview notes and a practice log</li><li>If the class designs something for a real person, notes from that conversation. Students are told to write the person's role, such as "a farmer", and never a name</li><li>Missions they build in Mission Studio and choose to post, and their first answers to warm-up questions</li><li>For the class cup, the settings of the robot player they made and the names in each match</li></ul>
      <p>We do not ask for a surname, email address, date of birth, photo or location. There is no open chat, no advertising, no tracking and no outside analytics.</p>
      <h2>What we hold about staff</h2><p>Name, email address and an account number from Google or Microsoft sign-in, plus the school and role you give us. A school may give us the email addresses of teachers it expects, so they are let in without waiting. We delete one when that teacher signs in. We also hold each class's lesson dates. If you ask for an invoice, we hold what you type in the form. We send short emails to teachers and to our own staff, for example when an account is approved. They never contain a student's name or work.</p>
      <h2>Why, and on what basis</h2><p>To run the course the school has chosen. The school sets out its legal basis for students, which is usually its public task in education. For staff accounts we rely on our agreement with the school.</p>
      <h2>Who can see it</h2><p>Teachers see their own classes. Classmates see a student's chosen name, their league run if the student puts it on the board, shared project plans, and any missions the student posts. A teacher can run the class's answers together on the board. Names are off unless the teacher turns them on. Votes in a live lesson are shown as totals, never with names, and are not saved. The class cup shows first names and robot brains on the board, if a student enters. In a class match the two players see each other's first name, what each of them played and the result, and the teacher sees who played whom. There are no messages, only challenges and three fixed replies. Matches are deleted after 14 days. If the teacher uses crews, the class sees each crew's total and not who earned it. The teacher can switch the league, matches and crews off. Reflections and the TY folder are for the student and their teacher. A teacher may quote a reflection in a report or at a parent-teacher meeting only if the student ticked the box that allows it. A student can make a page for a parent or guardian. Everything on it is held inside the link, so it is not stored by us, and anyone the link is given to can read it. If the teacher switches it on, a parent or guardian can also sign in with a private family code. They see that one student's progress: first name, class, lesson dates, modules finished, rank, badges and best Test Drive times. They do not see written answers, reflections, marks, who the student spoke to for a project, or anybody else in the class, and we ask parents for nothing about themselves. The teacher can change the code or switch this off at any time. Voice recordings made in interview practice stay in the page and are never saved or sent.</p>
      <h2>Joining a class</h2><p>A student needs the class code to join. The teacher chooses whether joining is open, needs a personal card, or is closed, and can change the code at any time. After the first time, a student also needs their own comeback code.</p>
      <h2>Companies that help us</h2><ul><li>A hosting company in the European Union runs the server and holds the database</li><li>A storage company in the European Union holds a second copy, locked with a key that only Glow Group has</li><li>Brevo, a company in France, sends our emails to staff. It never receives student data</li><li>Google or Microsoft, only if somebody chooses to sign in with their school account</li></ul>
      <h2>Where it is kept, and for how long</h2><p>On a server in the European Union. All class data is deleted on 30 September after the school year. Teachers can delete a student or class sooner. We make a copy every hour in case something breaks. Copies are deleted after seven days, so deleted data is gone from them within a week. The hosting company may keep its own disk copies for up to 30 days.</p>
      <h2>When a page breaks</h2><p>The browser tells us which page stopped working and the error message. It does not say who was using it, and words in quotation marks are taken out first. These reports are deleted after 60 days.</p>
      <h2>Your rights</h2><p>You can ask to see, correct, export or delete the data. Ask the school first, because it is responsible for student data. You can also complain to the Data Protection Commission at dataprotection.ie.</p>
      <h2>Cookies</h2><p>One cookie keeps you signed in. On a shared school device it goes when the browser closes or after a few hours. A second cookie, with no name in it, lasts one day and lets us slow down anyone guessing class codes. Progress and settings are also saved in your browser. We use nothing else, so there is no cookie banner.</p>
    </div>
  )
}
function StudentPrivacy() {
  return (
    <div className="wrap narrow prose">
      <p className="why"><b>Draft.</b> This notice needs to be checked by a solicitor before any school uses the Academy.</p>
      <h1>Your data, in plain words</h1>
      <h2>What we save</h2><p>The first name or nickname you type, your class, your programs and results, the missions you post, and what you write in reflections, your project and your TY folder. If you interview somebody for a project, write their role and not their name. If you record yourself in interview practice, the sound stays on your device and is gone when you leave the page.</p>
      <h2>If you use your school account</h2><p>We keep a scrambled number so we know it is you next time. We don't keep your email or full name.</p>
      <h2>If you share the device</h2><p>When you join, say whether the device is yours or shared. On a shared one you are signed out when the browser closes, and signing out clears your work from the screen. Your work stays safe in your class.</p>
      <h2>What we don't ask for</h2><p>Your surname, email, age, photo or location. We don't show ads and we don't track you around the web.</p>
      <h2>Who sees it</h2><p>Your teacher sees your progress, reflections and TY folder. They can quote a reflection in a report or at a parent-teacher meeting only if you ticked the box under it. You can untick it. If your teacher switches it on, a parent or guardian with your family code can see which modules you finished, your rank, your badges and your best driving times, but not what you wrote. If you make a page for home, anyone you give the link to can read it. Your class sees your name, your league run if you put it on the board, your crew's total but not your own points, your team's project plan, your robot brain if you enter the class cup, and any mission you choose to post. If you play a class match, the other player sees what you sent and the result, and your teacher can see that you played. Matches are deleted after 14 days. Your teacher may show the class's answers on the board, without names unless they turn names on. Nobody else.</p>
      <h2>Keep it out of here</h2><p>Don't write anything private in a reflection or your folder: no surnames, addresses, health details or stories about other people.</p>
      <h2>When it goes</h2><p>Everything is deleted on 30 September after your school year. Our safety copies are gone within a week after that. Print your folder before then if you want to keep it.</p>
      <h2>If you want something changed</h2><p>Ask your teacher. They can fix your name, give you a copy of everything, or delete it. If you are not happy with the answer, you can contact the Data Protection Commission.</p>
    </div>
  )
}
function Credits() {
  return (
    <div className="wrap narrow prose">
      <h1>Credits</h1>
      <p>Designed and built for Glow Group. The robot, the sites and all the pictures here are our own work.</p>
      <h2>Open source</h2><ul><li>React, by Meta and contributors (MIT)</li><li>three.js, by its authors (MIT)</li><li>qrcode-generator, by Kazuhiko Arase (MIT)</li><li>Goldman, by Jaikishan Patel (SIL Open Font License)</li><li>Barlow, by Jeremy Tribby (SIL Open Font License)</li><li>JetBrains Mono, by JetBrains (SIL Open Font License)</li><li>Lexend, by its authors (SIL Open Font License)</li></ul>
      <h2>Trademarks</h2><p>{LEGO_LINE}</p>
      <p>Python is a registered trademark of the Python Software Foundation. The Academy uses a small part of the Python language, written for our robot.</p>
    </div>
  )
}

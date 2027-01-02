# Data protection impact assessment

**DRAFT. For review by a solicitor. Not legal advice and not signed off.** Written on 28 December 2026 and updated on 31 December 2026 to describe the software as built.

## 1. Why this is needed
The Academy handles data about people aged about 15 to 17, who are children in data protection law. It is used in class, so students can't freely refuse. The Data Protection Commission expects an assessment in this situation.

## 2. What happens to the data
| Data | Whose | Why | Kept until |
| --- | --- | --- | --- |
| First name or nickname, class, comeback code | Student | So work can be saved and returned to them | 30 September after the school year, or sooner if deleted |
| School account marker: a keyed hash of the Google or Microsoft account number, never the number, name or email | Student, only if they sign in with a school account | So they can come back without a code | Same |
| Family code | Student | So a parent or guardian can follow progress, only if the teacher switches it on | Same |
| Programs, results, stars, hints, dates used | Student | Marking, progress and teaching | Same |
| Reflections and project plan | Student | Portfolio | Same |
| TY folder: goals, reviews, key moments, interview notes, practice log | Student | End-of-year portfolio and interview | Same |
| Missions built in Mission Studio (a map, a name and up to 200 characters) | Student | Shared with the class if the student posts it | Same |
| First answers to warm-up questions | Student | Shows the teacher what to go over again | Same |
| League runs, whether the student put theirs on the board, and fixed reactions | Student | Weekly class mission | Same |
| Class matches: who played whom, the drive, program or robot brain, the result and one of three fixed replies | Student | Playing a classmate in their own time | 14 days after the last move |
| Crews: who is in which, weeks a teacher marked somebody away, and which weeks a student beat an earlier result | Teacher and the system | A shared score for three or four students | Crews are replaced every four weeks. The rest goes with the class |
| Robot brain entered in the class cup (a short code) | Student, if they enter | Class tournament | Same |
| Notes from talking to a real person about a design. The role only, never a name | Student, about a person outside the school | A project for a real need | Same |
| Whether a reflection may be quoted by the teacher | Student | Their choice about who else hears it | Same |
| Marks and credits the teacher enters | Student | Assessment by the school | Same |
| Crash reports: page, message, version, with quoted words removed. Not linked to anybody | Nobody | Finding faults | 60 days |
| A random number in a one-day cookie | Anyone on the join page | Slowing down guesses at class codes | One day |
| Name, email, sign-in number, school, role | Teacher | Approve and open an account | While the account is open |
| Email address of a teacher the school expects | Teacher | Let them in without waiting for approval | Until they first sign in, one year at most |
| School, contact name, email, note | School contact | Answer an invoice request | One year at most |

Flow: browser, to one server in the EU, to one database file on that server. Hourly copies stay on that server for seven days, and a locked copy goes to a second store in the EU for the same time. Short emails to staff go through Brevo in France and never hold student data. Work is also saved on the student's own device. No analytics, advertising, AI service or other company receives student data. Teachers sign in through Google or Microsoft, and students may use their school account. Students and parents can also sign in with a code, and parents give no details of their own. A parent sees one student's first name, class, lesson dates, finished modules, rank, badges and Test Drive times, never written work or marks.

## 3. Is it necessary and proportionate?
- Email, surname, age, photo and location are not asked for.
- Names are cut to the first word, with one initial at most, and anything that is not a letter is removed. Teachers adding a class list are told to use first names.
- Deletion is automatic.
- To confirm: the school's legal basis, the controller and processor roles, and how the school tells families.

## 4. Risks
| Risk | Likely | Harm | What the software does | What is left |
| --- | --- | --- | --- | --- |
| A student writes private details in a reflection | Medium | Medium | Reminder beside the box. Only the teacher can read it. The teacher can delete it | Low to medium |
| Someone outside guesses a class code | Low | Medium | About 33 million codes, limits on wrong tries, and new names show on the teacher's list. The teacher can close joining, ask for a personal card, or change the code | Low |
| A student joins as somebody on the class list | Medium | Medium | The teacher can require personal cards, which stops it. Where joining is open, the teacher sees each new sign-in and can make a new card | Low with cards, medium without |
| A student names the person they interviewed | Medium | Low | They are told to write a role. The box reminds them | Low |
| A student uses another's comeback code | Medium | Low | Codes work only inside the class. The teacher can see and remove | Low |
| A family code is lost or passed on | Medium | Low | It shows progress only and nothing can be changed with it. The teacher can make a new one, which ends the old one at once, or switch family sign-in off for the class. Off until switched on | Low |
| A parent who should not have access is given a code | Low | High | Codes are handed out by the school, not sent by the software. The school decides who gets one | Low if the school checks |
| A personal Google or Microsoft account is used by a student | Low | Low | Refused. Only school accounts are accepted for students | Low |
| Hurtful nickname | Medium | Medium | Word filter. The teacher can rename | Low to medium |
| A posted mission has unkind or private words | Medium | Medium | Web links, emails and a list of words are refused. Class only. The student or the teacher can take it down at once | Low to medium |
| A student's answer is shown to the class in class replay | Medium | Low | Names are off by default. Answers are grouped. Runs that failed are left out unless the teacher adds them | Low |
| A mission link is passed outside the class | Medium | Low | The link holds only the map, the name of the mission, the brief and one answer. Nothing says who made it | Low |
| A page for home is passed on to others | Medium | Low | The student chooses what is on it. First name at most. It is held in the link after the #, which browsers do not send to the server, and nothing is stored | Low |
| A student records their voice in interview practice | Low | Low | The sound stays in the page's memory. It is never uploaded or saved, and goes when the question changes | Low |
| Marks are seen by a student or parent | Low | Medium | Kept with the class on the server and shown only to that class's teacher | Low |
| Comparison in the league causes upset | Medium | Low | Class only. A student chooses whether their run goes up. Others see only the top three, themselves and the people beside them, so nobody is shown who came last. No board in a class under eight. Most improved has its own list. Can be switched off, no comments | Low |
| Class matches are used to pester or exclude somebody | Medium | Low | No messages, only challenges and three fixed replies. At most three open challenges to one person. A challenge can be turned down. The teacher sees who plays whom, can pause one student, limit matches to lessons or switch them off | Low |
| A crew blames a member for a low score | Medium | Low | The class sees crew totals only, scores are averages, everybody can earn the same three points, a teacher can mark somebody away, and crews change every four weeks. Off until a teacher turns crews on | Low |
| Stranger poses as a teacher | Low | High | Every teacher approved by hand into a school. Teachers see only their own classes | Low if checks are done properly |
| Server or backup is breached | Low | Medium | Little data held, encrypted connections, sign-in tokens stored as hashes | Low |
| Shared tablet shows someone else's work | Medium | Low | Students say whether a device is shared. On a shared one they are signed out when the browser closes or after 100 minutes. Signing out clears it, and work done before joining is only added after the student says it is theirs | Low |

## 5. To do before launch
- [ ] Solicitor review of this document, the agreement and both privacy notices
- [ ] Name a data protection contact at Glow Group
- [ ] Sign data processing agreements with the hosting company, the backup store and Brevo
- [ ] Ask two or three TY students and one parent to read the notices and say what is unclear
- [ ] Write down how you check that a teacher is who they say they are
- [ ] Independent security test
- [ ] Tell schools how to ask the people students interview, and whether they need anything in writing
- [ ] Check the live lesson note with the solicitor: votes and who is connected are held in the server's memory during a lesson, shown to the teacher as totals only, and never written to the database. Only the lesson step the class is on is written down, and it is removed when the lesson ends
- [ ] Write a breach plan (72 hours to tell the Data Protection Commission)

Signed: ______________________ Date: ______________

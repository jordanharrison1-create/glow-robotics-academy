// Prints every program in the course as JSON. scripts/real-python.py then runs them all in real Python 3:
//   node scripts/real-python.ts > /tmp/dump.json && python3 scripts/real-python.py /tmp/dump.json
const R='../'
const {LEVELS}=await import(R+'content/levels.ts'),{JOBS}=await import(R+'content/jobs.ts'),{parsePython,toPython}=await import(R+'engine/python.ts')
const o:any[]=[];for(const l of [...LEVELS,...JOBS])for(const c of [l.model,l.start,l.easier,...l.wrong]){if(!c)continue;let t:any=null;try{t=toPython(parsePython(c)).text}catch{};o.push([l.id,c,t])}
console.log(JSON.stringify(o))

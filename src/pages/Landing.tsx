import { SITE_KINDS } from '../../content/sites.ts'
import { Icon } from '../ui/icons.tsx'
import { asset } from '../ui/ui.tsx'

export function Landing() {
  return (
    <>
      <section className="hero">
        <img src={asset('art/hero.webp')} alt="A small white robot stopping in front of a crate in a warehouse aisle" fetchPriority="high" />
        <div className="wrap">
          <h1>Code a robot. Right now.</h1>
          <p>A twelve-week robotics course for Transition Year. The robot is in your browser, so there is no kit to buy and nothing to install.</p>
          <div className="row"><a className="btn main" href="#m0-1"><Icon id="play" size={18} />Drive the robot</a><a className="btn" href="#teacher">I'm a teacher</a></div>
        </div>
      </section>
      <section className="band"><div className="wrap">
        <h2>One robot, three jobs</h2>
        <div className="cards">
          {(['warehouse', 'garden', 'rescue'] as const).map((k) => <div key={k} className="shot" style={{ minHeight: 250 }}><img src={asset(`art/${k}.webp`)} alt="" loading="lazy" /><div className="in"><h2 style={{ fontSize: '1.3rem', margin: 0 }}>{SITE_KINDS[k].name}</h2><p>{SITE_KINDS[k].line}</p></div></div>)}
        </div>
      </div></section>
      <section className="band alt"><div className="wrap two even">
        <div><h2>Built for the teacher who has never coded</h2><p className="lead">Every class is planned to the minute. The lesson player tells you what to say, what students should see and what usually goes wrong. If you get stuck, one button runs the answer.</p><a className="btn" href="#teacher-lessons">See the lessons</a></div>
        <ul className="plan-line">{[['3 min', 'Hook', 'A short question or a robot run to open'], ['5 min', 'Predict', 'Read the code and guess before anything moves'], ['20 min', 'Main task', 'Change a program, then write one'], ['7 min', 'Share', 'Compare answers and talk about why'], ['5 min', 'Reflect', 'A few sentences for the portfolio']].map(([t, n, l]) => <li key={n}><b className="mono">{t}</b><span><b>{n}</b><br /><span className="mute">{l}</span></span></li>)}</ul>
      </div></section>
      <section className="band"><div className="wrap two even">
        <div><h2>From blocks to Python</h2><p className="lead">Students start by tapping blocks together. In week eight the same program appears as Python, and they carry on in the real language. The course prepares students for Leaving Cert Computer Science.</p></div>
        <pre className="py" style={{ margin: 0, borderRadius: 14, padding: 20 }}><code><span className="py-k">while</span> robot.<span className="py-f">distance</span>() {'>'} <span className="py-n">20</span>:{'\n'}    robot.<span className="py-f">drive</span>(<span className="py-n">10</span>){'\n\n'}robot.<span className="py-f">light</span>(<span className="py-s">"green"</span>)</code></pre>
      </div></section>
      <section className="band alt"><div className="wrap two even">
        <div><h2>€12 a student, for the school year</h2><p className="lead">The least a school pays is €300, and the most is €1,250. Schools that book our workshop get 25% off.</p><a className="btn main" href="#schools">Work out a price</a></div>
        <div><h2>Very little data</h2><p className="lead">Students need a class code and a first name. No email, no photo, no date of birth and no adverts. Everything is deleted at the end of the school year.</p><a className="btn" href="#privacy">Read the privacy notice</a></div>
      </div></section>
    </>
  )
}

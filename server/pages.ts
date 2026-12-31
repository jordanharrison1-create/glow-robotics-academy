// The public pages have real addresses, so a search engine can list them and a shared link shows the right
// title and picture. The page itself is the same app: these words only go in the top of the file.
type Pub = { at: string; hash: string; title: string; text: string }
const NAME = 'Robotics & Coding Academy'
export const PUBLIC: Pub[] = [
  { at: '/', hash: '', title: NAME, text: 'Program nine virtual robots in your browser. A coding and robotics course for Transition Year in Ireland, from Glow Group. No kits to buy.' },
  { at: '/schools', hash: 'schools', title: `For schools | ${NAME}`, text: 'Planned Transition Year classes in coding and robotics, written for teachers who don\'t code. €12 a student, nothing to install and no robots to buy.' },
  { at: '/parents', hash: 'family', title: `For parents | ${NAME}`, text: 'What your teenager does in the robotics course, what they will have to show for it, and what to ask them about it.' },
  { at: '/robots', hash: 'robots', title: `The nine robots | ${NAME}`, text: 'A drone, a robot dog, a factory arm, a humanoid and more. Take one apart and see how it works.' },
  { at: '/privacy', hash: 'privacy', title: `Privacy notice | ${NAME}`, text: 'What we hold about students and staff, who can see it, where it is kept and when it is deleted.' },
  { at: '/privacy-students', hash: 'privacy-students', title: `Your data, in plain words | ${NAME}`, text: 'What the Academy saves about you, who sees it and when it goes.' },
]
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
export function pageFor(html: string, path: string, site: string) {
  const at = path.replace(/\/+$/, '') || '/', p = PUBLIC.find((x) => x.at === at)
  // Any other address opens the app, but asks not to be listed.
  if (!p) return html.replace('</head>', '    <meta name="robots" content="noindex" />\n  </head>')
  const url = `${site}${p.at}`, tag = (k: string, v: string) => `    <meta property="${k}" content="${esc(v)}" />\n`
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(p.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a: string) => a + esc(p.text))
    .replace('</head>', () => `    <link rel="canonical" href="${esc(url)}" />\n${tag('og:type', 'website')}${tag('og:site_name', NAME)}${tag('og:title', p.title)}${tag('og:description', p.text)}${tag('og:url', url)}${tag('og:image', `${site}/art/share.jpg`)}${tag('og:locale', 'en_IE')}    <meta name="twitter:card" content="summary_large_image" />\n  </head>`)
}
export const robots = (site: string) => `User-agent: *\nDisallow: /api/\nDisallow: /auth/\n\nSitemap: ${site}/sitemap.xml\n`
export const sitemap = (site: string) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PUBLIC.map((p) => `  <url><loc>${esc(site + p.at)}</loc></url>`).join('\n')}\n</urlset>\n`

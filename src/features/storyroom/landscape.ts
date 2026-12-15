import { chapters } from './story'

// A printed backdrop for both the upright pop-up and the illustrated reader.
// Fixed coordinates keep every cutout and constellation in place when resizing.
export function landscape(page: number) {
  const { sky, land } = chapters[page]
  const repeat = (n: number, draw: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => draw(i)).join('')
  const trees = (side: number) =>
    repeat(10, (i) => {
      const x = side === 1 ? i * 42 : 1200 - i * 42
      const scale = (1.1 - i * 0.084) * (1 + (i % 3) * 0.18)
      return `<g transform="translate(${x} ${526 - (i % 4) * 11}) scale(${scale})">
      <path fill="${i % 2 ? '#103c50' : '#175166'}" d="M0 -240L-50 -141L-30 -146L-71 -65L-49 -74L-96 0H96L49 -74L71 -65L30 -146L50 -141Z"/>
      <path fill="#36767a" d="M0 -240L-50 -141L-30 -146L-71 -65L-49 -74L-96 0H0Z"/>
      </g>`
    })
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 560" width="1200" height="560">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stop-color="${sky[0]}"/><stop offset=".56" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/>
      </linearGradient>
      <radialGradient id="glow"><stop stop-color="#ffefad" stop-opacity=".75"/><stop offset="1" stop-color="#ffd086" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="1200" height="560" rx="50" fill="url(#sky)"/>
    ${repeat(85, (i) => `<circle cx="${31 + ((i * 131) % 1138)}" cy="${20 + ((i * i * 43) % 297)}" r="${1 + (i % 3) * 0.7}" fill="#ffefc4" opacity="${0.4 + (i % 5) * 0.14}"/>`)}
    ${repeat(12, (i) => `<path fill="#fff1c7" transform="translate(${55 + ((i * 217) % 1090)} ${50 + ((i * 87) % 210)})" d="M0 -11Q1 -1 8 0Q1 1 0 11Q-1 1 -8 0Q-1 -1 0 -11"/>`)}
    <g transform="translate(${page === 4 ? 230 : 990},118)">
      <circle r="114" fill="url(#glow)"/>
      <path fill="#fff1be" d="M0 -60 A60 60 0 1 0 57 20 Q-23 34 0 -60"/>
    </g>
    <path fill="${land[0]}" d="M0 330L105 250L213 340L360 183L502 345L564 284L670 362L830 200L1000 365L1130 244L1200 312V560H0Z"/>
    <path fill="#fdeccf" opacity=".84" d="M285 263L360 183L433 266L373 234L358 247L345 227ZM736 296L830 200L919 286L863 258L853 271L818 237Z"/>
    <path fill="${land[1]}" d="M0 397Q177 312 398 396T805 382T1200 380V560H0Z"/>
    ${page !== 3 ? trees(1) + trees(-1) : ''}
    <path fill="${land[2]}" d="M0 395Q250 460 480 442T930 420T1200 414V510Q1200 560 1150 560H50Q0 560 0 510Z"/>
    ${page === 2 ? repeat(26, (i) => `<rect x="${60 + ((i * 131) % 1060)}" y="${462 + ((i * 27) % 89)}" width="${18 + (i % 7) * 10}" height="3" rx="2" fill="#ffd8bb" opacity=".48"/>`) : ''}
    ${page === 3 ? repeat(13, (i) => `<circle cx="${100 + i * 82}" cy="${461 - ((i * 64) % 113)}" r="90" fill="#ffd9d6"/>`) : ''}
    ${repeat(28, (i) => `<g transform="translate(${40 + ((i * 243) % 1110)} ${300 + ((i * 89) % 238)})"><circle r="${page === 1 ? 29 : 11}" fill="url(#glow)"/><circle r="3" fill="#ffe7a2"/></g>`)}
    </svg>`)
  )
}

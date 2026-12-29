// Dessins SVG du site : vache, boue, herbe
export const loupe = '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"><circle cx="13" cy="13" r="9"/><path d="m20 20 9 9"/></svg>';
const H='M0 38C-62 -4 -56 -50 -27 -50C-8 -50 0 -36 0 -30C0 -36 8 -50 27 -50C56 -50 62 -4 0 38Z';
const dessinVache = (c,fleur=true)=>`<svg class="vache" viewBox="0 0 400 390" aria-hidden="true" focusable="false">
<g stroke="${c.trait}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
<path d="M122 78C92 70 78 42 88 12C100 38 124 46 150 52Z" fill="${c.corne}"/><path d="M278 78C308 70 322 42 312 12C300 38 276 46 250 52Z" fill="${c.corne}"/>
<path d="M104 104C64 70 22 78 8 104C20 146 70 160 108 142Z" fill="${c.tache}"/><path d="M296 104C336 70 378 78 392 104C380 146 330 160 292 142Z" fill="${c.tache}"/>
<path d="M200 44C268 44 306 76 302 138C299 190 286 220 284 262L116 262C114 220 101 190 98 138C94 76 132 44 200 44Z" fill="${c.peau}"/>
<path d="M170 47C122 54 95 84 98 138C100 176 107 200 112 224C150 226 176 190 170 150C166 118 190 80 170 47Z" fill="${c.tache}" stroke="none"/>
<path d="M262 60C296 78 305 104 302 138C300 160 297 178 293 194C268 180 246 100 262 60Z" fill="${c.tache}" stroke="none"/>
<path d="M200 44C268 44 306 76 302 138C299 190 286 220 284 262L116 262C114 220 101 190 98 138C94 76 132 44 200 44Z" fill="none"/>
<path d="M200 216C262 216 312 244 312 296C312 346 262 372 200 372C138 372 88 346 88 296C88 244 138 216 200 216Z" fill="${c.mufle}"/>
<ellipse cx="156" cy="274" rx="15" ry="20" fill="${c.trait}" transform="rotate(18 156 274)"/><ellipse cx="244" cy="274" rx="15" ry="20" fill="${c.trait}" transform="rotate(-18 244 274)"/>
<path d="M142 326C174 350 230 350 262 322" fill="none"/>
${fleur?`<path d="M250 332C284 344 318 334 340 312" fill="none" stroke="${c.tige||c.trait}"/>`:''}</g>
<g class="lunettes" stroke-linejoin="round"><path d="M186 148Q200 138 214 148M88 138L62 126M312 138L338 126" fill="none" stroke="${c.lunette}" stroke-width="12" stroke-linecap="round"/>
<g fill="${c.verre}" stroke="${c.lunette}" stroke-width="13"><path transform="translate(139 160)" d="${H}"/><path transform="translate(261 160)" d="${H}"/></g>
<g stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"><path d="M112 140Q112 128 120 124"/><path d="M234 140Q234 128 242 124"/></g></g>
${fleur?`<g transform="translate(346 304)" fill="#fff" stroke="${c.trait}" stroke-width="4">${[0,60,120,180,240,300].map(a=>`<ellipse cx="0" cy="-19" rx="10" ry="14" transform="rotate(${a})"/>`).join('')}<circle r="10" fill="#ffc800"/></g>`:''}</svg>`;
export const vache = dessinVache({peau:'#fff',tache:'#1b1b1b',mufle:'#ff9dbd',trait:'#1b1b1b',lunette:'#ff5c93',verre:'#26001a',corne:'#ffe9a8',tige:'#3c7a38'});
export const boue = (st)=>`<svg class="boue" style="${st}" viewBox="0 0 120 90" aria-hidden="true"><path fill="currentColor" d="M20 52C8 38 26 24 40 30C44 10 70 12 72 28C90 18 106 34 96 48C112 56 98 74 84 68C78 86 54 84 52 70C38 80 18 70 20 52Z"/><circle cx="106" cy="20" r="6" fill="currentColor"/><circle cx="10" cy="22" r="4" fill="currentColor"/><circle cx="110" cy="80" r="4" fill="currentColor"/><circle cx="30" cy="8" r="3" fill="currentColor"/></svg>`;
let p='';for(let x=0;x<1600;x+=20)p+=`L${x+6} ${18+((x*7)%23)}L${x+12} 48L${x+17} ${8+((x*13)%29)}L${x+20} 50`;
export const herbe = `<svg class="herbe" viewBox="0 0 1600 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="currentColor" d="M0 64L0 48${p}L1600 64Z"/></svg>`;
export const triangle = `<svg class="triangle" viewBox="0 0 300 268" width="300" height="268" aria-hidden="true"><path d="M150 14L288 254H12Z" fill="#fff" stroke="#fff" stroke-width="26" stroke-linejoin="round"/><path d="M150 24L278 246H22Z" fill="#fff" stroke="#c1121f" stroke-width="24" stroke-linejoin="round"/></svg>`;

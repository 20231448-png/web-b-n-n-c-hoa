import fs from 'node:fs';
import path from 'node:path';

const outDir = 'c:\\xamppp\\htdocs\\perfume-shop\\perfume-shop\\src\\main\\resources\\static\\images\\products';
fs.mkdirSync(outDir, { recursive: true });

const items = [
  { file: 'tom-ford-oud-wood.svg', title: 'Tom Ford Oud Wood', sub: 'Eau de Parfum · 50ml', bg: '#e8dfd5', accent: '#4a3525' },
  { file: 'tom-ford-black-orchid.svg', title: 'Black Orchid', sub: 'Eau de Parfum · 100ml', bg: '#e2dce6', accent: '#3c2a4d' },
  { file: 'tom-ford-lost-cherry.svg', title: 'Lost Cherry', sub: 'Eau de Parfum · 50ml', bg: '#f4d9df', accent: '#7a1f36' },
  { file: 'tom-ford-ombre-leather.svg', title: 'Ombré Leather', sub: 'Eau de Parfum · 100ml', bg: '#ebe5de', accent: '#3e352d' },
  { file: 'jo-malone-english-pear.svg', title: 'English Pear & Freesia', sub: 'Cologne · 100ml', bg: '#eef1e4', accent: '#4c5938' },
  { file: 'jo-malone-wood-sage.svg', title: 'Wood Sage & Sea Salt', sub: 'Cologne · 100ml', bg: '#e3eceb', accent: '#2f5250' },
  { file: 'jo-malone-peony-blush.svg', title: 'Peony & Blush Suede', sub: 'Cologne · 50ml', bg: '#f9e5e8', accent: '#8c4452' },
  { file: 'armani-acqua-di-gio.svg', title: 'Acqua di Giò Profondo', sub: 'Eau de Parfum · 100ml', bg: '#d7e6f2', accent: '#1e4263' },
  { file: 'armani-si-passione.svg', title: 'Sì Passione', sub: 'Eau de Parfum · 100ml', bg: '#f6dadb', accent: '#8e242c' },
  { file: 'armani-stronger-with-you.svg', title: 'Stronger With You', sub: 'Eau de Parfum · 100ml', bg: '#f3e3d3', accent: '#6e421f' },
  { file: 'armani-my-way.svg', title: 'Armani My Way', sub: 'Eau de Parfum · 90ml', bg: '#f5e1ee', accent: '#7a3360' },
  { file: 'lancome-la-vie-est-belle.svg', title: 'La Vie Est Belle', sub: 'Eau de Parfum · 75ml', bg: '#fae4e1', accent: '#8f4742' },
  { file: 'lancome-idole.svg', title: 'Lancôme Idôle', sub: 'Eau de Parfum · 75ml', bg: '#f9e8ee', accent: '#8d435f' },
  { file: 'lancome-tresor.svg', title: 'Trésor Midnight Rose', sub: 'Eau de Parfum · 75ml', bg: '#eaddef', accent: '#5a2d6b' },
  { file: 'chanel-n5-edp.svg', title: 'Chanel N°5', sub: 'Eau de Parfum · 100ml', bg: '#f7efd9', accent: '#7c6222' },
  { file: 'dior-homme-intense.svg', title: 'Dior Homme Intense', sub: 'Eau de Parfum · 100ml', bg: '#eadfd5', accent: '#523828' },
  { file: 'dior-miss-dior.svg', title: 'Miss Dior Blooming', sub: 'Eau de Toilette · 100ml', bg: '#fce8ec', accent: '#94485c' },
  { file: 'versace-pour-homme.svg', title: 'Versace Pour Homme', sub: 'Eau de Toilette · 100ml', bg: '#dcebf7', accent: '#1f4f78' },
  { file: 'gucci-flora-gorgeous.svg', title: 'Flora Gorgeous Gardenia', sub: 'Eau de Parfum · 50ml', bg: '#f8e6ee', accent: '#8a395c' },
  { file: 'jo-malone-mini-set.svg', title: 'Jo Malone Mini', sub: 'Cologne Mini · 9ml', bg: '#f4efe6', accent: '#5c4e36' },
];

for (const it of items) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">
  <rect width="400" height="500" fill="${it.bg}"/>
  <rect x="130" y="60" width="140" height="220" rx="20" fill="rgba(255,255,255,0.34)" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
  <rect x="145" y="80" width="110" height="180" rx="14" fill="rgba(255,255,255,0.45)"/>
  <ellipse cx="200" cy="58" rx="22" ry="12" fill="${it.bg}" stroke="rgba(255,255,255,0.55)" stroke-width="1.5"/>
  <rect x="188" y="30" width="24" height="30" rx="4" fill="rgba(255,255,255,0.38)"/>
  <line x1="200" y1="30" x2="200" y2="58" stroke="rgba(255,255,255,0.6)" stroke-width="2"/>
  <text x="200" y="175" font-family="Georgia,serif" font-size="22" font-weight="bold" fill="${it.accent}" text-anchor="middle" letter-spacing="2">PERFUME</text>
  <text x="200" y="200" font-family="Georgia,serif" font-size="13" fill="${it.accent}" text-anchor="middle" opacity="0.8">HOUSE</text>
  <text x="200" y="340" font-family="Georgia,serif" font-size="16" font-weight="bold" fill="${it.accent}" text-anchor="middle">${esc(it.title)}</text>
  <text x="200" y="365" font-family="Arial,sans-serif" font-size="11" fill="${it.accent}" text-anchor="middle" opacity="0.7">${esc(it.sub)}</text>
  <line x1="140" y1="378" x2="260" y2="378" stroke="${it.accent}" stroke-width="0.6" opacity="0.4"/>
  <text x="200" y="395" font-family="Arial,sans-serif" font-size="9" fill="${it.accent}" text-anchor="middle" opacity="0.45" letter-spacing="3">PERFUME HOUSE</text>
</svg>
`;
  fs.writeFileSync(path.join(outDir, it.file), svg, 'utf8');
}

console.log(`Generated ${items.length} SVG product images in ${outDir}`);

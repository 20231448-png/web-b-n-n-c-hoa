import fs from 'node:fs';
import path from 'node:path';

const outDir = 'c:\\xamppp\\htdocs\\perfume-shop\\perfume-shop\\src\\main\\resources\\static\\images\\brands';
fs.mkdirSync(outDir, { recursive: true });

const brands = [
  { file: 'chanel.svg', mark: 'CHANEL', sub: 'PARIS', bg: '#ffffff', fg: '#1a1a1a', accent: '#b8923a', ring: '#e8dec6' },
  { file: 'dior.svg', mark: 'DIOR', sub: 'PARIS', bg: '#fcfaf7', fg: '#1f232c', accent: '#b8923a', ring: '#e5dfd5' },
  { file: 'versace.svg', mark: 'VERSACE', sub: 'MILANO', bg: '#fffaf0', fg: '#2b2418', accent: '#b8923a', ring: '#e6d39c' },
  { file: 'gucci.svg', mark: 'GUCCI', sub: 'FIRENZE', bg: '#f7f8f5', fg: '#1f3629', accent: '#9e2a2b', ring: '#d8e0d6' },
  { file: 'ysl.svg', mark: 'YSL', sub: 'SAINT LAURENT', bg: '#faf9fc', fg: '#241c2c', accent: '#b8923a', ring: '#e3dce8' },
  { file: 'tom-ford.svg', mark: 'TOM FORD', sub: 'NEW YORK', bg: '#f7f3ee', fg: '#3b2c20', accent: '#8c6c22', ring: '#dfd3c3' },
  { file: 'jo-malone.svg', mark: 'JM', sub: 'LONDON', bg: '#f9f6f0', fg: '#2b2418', accent: '#7a6a4d', ring: '#ded6c5' },
  { file: 'giorgio-armani.svg', mark: 'ARMANI', sub: 'MILANO', bg: '#f5f8fb', fg: '#1d3247', accent: '#8c6c22', ring: '#d2deea' },
  { file: 'lancome.svg', mark: 'LANCÔME', sub: 'PARIS', bg: '#fdf6f7', fg: '#4a2333', accent: '#b8923a', ring: '#edd5dc' },
];

for (const b of brands) {
  const fontSize = b.mark.length <= 3 ? 28 : (b.mark.length <= 6 ? 19 : 14);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
  <rect width="160" height="160" rx="28" fill="${b.bg}"/>
  <rect x="8" y="8" width="144" height="144" rx="22" fill="none" stroke="${b.ring}" stroke-width="2"/>
  <rect x="14" y="14" width="132" height="132" rx="18" fill="none" stroke="${b.accent}" stroke-width="0.7" opacity="0.45"/>
  <text x="80" y="82" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="700" fill="${b.fg}" text-anchor="middle" letter-spacing="2.2">${b.mark}</text>
  <line x1="48" y1="95" x2="112" y2="95" stroke="${b.accent}" stroke-width="1.2" opacity="0.75"/>
  <text x="80" y="112" font-family="Arial, sans-serif" font-size="9" font-weight="600" fill="${b.accent}" text-anchor="middle" letter-spacing="2.6">${b.sub}</text>
</svg>
`;
  fs.writeFileSync(path.join(outDir, b.file), svg, 'utf8');
}

console.log(`Generated ${brands.length} brand logo SVGs in ${outDir}`);

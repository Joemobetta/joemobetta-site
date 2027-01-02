// Original flower art for Posy Pegs. Every flower is a ring: the centre is cut
// out with an SVG mask so the peg can show through the middle.

let svgCounter = 0;

function roundPetals({ count, offset = 0, rx, ry, cy, fill, edge, stroke = 2.6, shine = true }) {
  let out = '';
  const step = 360 / count;
  for (let k = 0; k < count; k += 1) {
    const angle = offset + k * step;
    const highlight = shine
      ? `<ellipse cx="${(-rx * 0.3).toFixed(2)}" cy="${(cy - ry * 0.22).toFixed(2)}" rx="${(rx * 0.28).toFixed(2)}" ry="${(ry * 0.36).toFixed(2)}" fill="#fff" opacity=".3"/>`
      : '';
    out += `<g transform="rotate(${angle})"><ellipse cx="0" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${edge}" stroke-width="${stroke}"/>${highlight}</g>`;
  }
  return out;
}

function heartPetals({ count, offset = 0, fill, edge, shine = true, scale = 1 }) {
  const step = 360 / count;
  let out = '';
  for (let k = 0; k < count; k += 1) {
    const angle = offset + k * step;
    const highlight = shine
      ? '<ellipse cx="-8.5" cy="-31" rx="4.2" ry="7.2" fill="#fff" opacity=".32" transform="rotate(-18 -8.5 -31)"/><ellipse cx="8.5" cy="-31" rx="4.2" ry="7.2" fill="#fff" opacity=".32" transform="rotate(18 8.5 -31)"/>'
      : '';
    out += `<g transform="rotate(${angle}) scale(${scale})"><path d="M0 -1 C-10 -6 -22 -16 -21 -30 C-20 -42 -7 -45 0 -36 C7 -45 20 -42 21 -30 C22 -16 10 -6 0 -1 Z" fill="${fill}" stroke="${edge}" stroke-width="2.6" stroke-linejoin="round"/>${highlight}</g>`;
  }
  return out;
}

function cloverLeaves({ fill, edge, shine = true }) {
  const leaf = 'M0 4 C-6 -2 -25 -8 -23 -25 C-22 -36 -11 -39 -6 -34 C-3 -31 -1 -27 0 -23 C1 -27 3 -31 6 -34 C11 -39 22 -36 23 -25 C25 -8 6 -2 0 4 Z';
  const highlight = shine
    ? '<ellipse cx="-9" cy="-25" rx="4.2" ry="8" fill="#fff" opacity=".3" transform="rotate(-20 -9 -25)"/>'
    : '';
  let out = '';
  for (let k = 0; k < 4; k += 1) {
    out += `<g transform="rotate(${k * 90}) scale(1.22)"><path d="${leaf}" fill="${fill}" stroke="${edge}" stroke-width="2.5" stroke-linejoin="round"/>${highlight}</g>`;
  }
  return out;
}

function lavenderPetal(fill, edge) {
  const leaf = 'M0 -2 C-16 -9 -20 -31 -9 -41 C-3 -46 3 -46 9 -41 C20 -31 16 -9 0 -2 Z';
  let out = '';
  for (let k = 0; k < 4; k += 1) {
    out += `<g transform="rotate(${45 + k * 90})"><path d="${leaf}" fill="${fill}" stroke="${edge}" stroke-width="2.6" stroke-linejoin="round"/><path d="M-6 -35 C-9 -29 -9 -20 -5 -12" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="3.6" stroke-linecap="round"/></g>`;
  }
  return out;
}

const centerRim = (radius, stroke, dash = '2 5.4') =>
  `<circle r="${radius}" fill="none" stroke="${stroke}" stroke-width="2.1" stroke-linecap="round" stroke-dasharray="${dash}"/>`;

export const FLOWERS = [
  {
    id: 'poppy',
    name: 'Poppy',
    confetti: ['#FF6B6B', '#FFA0A0', '#FFD166'],
    art: `
      <circle r="25" fill="#D84450"/>
      ${roundPetals({ count: 5, rx: 18.5, ry: 22, cy: -25, fill: '#FF6B6B', edge: '#D84450' })}
      <circle r="19" fill="#FFD15C" stroke="#D88C1F" stroke-width="2.4"/>
      ${centerRim(16, '#F1A52C')}
    `,
  },
  {
    id: 'buttercup',
    name: 'Buttercup',
    confetti: ['#FFC93C', '#FFE08A', '#FF9B2F'],
    art: `
      <circle r="24" fill="#E39A16"/>
      ${roundPetals({ count: 6, rx: 16, ry: 20.5, cy: -25.5, fill: '#FFCB3D', edge: '#E39A16' })}
      <circle r="18.5" fill="#FF9B2F" stroke="#D97A12" stroke-width="2.3"/>
      ${centerRim(16, '#B85C0A', '2 5')}
    `,
  },
  {
    id: 'cornflower',
    name: 'Cornflower',
    confetti: ['#6C9AF5', '#A9C8FF', '#3F6BD0'],
    art: `
      <circle r="25" fill="#3F6BD0"/>
      ${roundPetals({ count: 8, offset: 22.5, rx: 9.5, ry: 21.5, cy: -26.5, fill: '#4A78DC', edge: '#3F6BD0', stroke: 2.2, shine: false })}
      ${roundPetals({ count: 8, rx: 11, ry: 22.5, cy: -25.5, fill: '#6C9AF5', edge: '#3F6BD0', stroke: 2.3 })}
      <circle r="18.5" fill="#A9C8FF" stroke="#3F6BD0" stroke-width="2.4"/>
      ${centerRim(16, '#5F8CE8', '2 5')}
    `,
  },
  {
    id: 'lavender',
    name: 'Lavender',
    confetti: ['#A77BE8', '#D0B7F7', '#7D55C7'],
    art: `
      <circle r="24" fill="#7D55C7"/>
      ${lavenderPetal('#A77BE8', '#7D55C7')}
      <circle r="18.5" fill="#E7D8FF" stroke="#7D55C7" stroke-width="2.4"/>
      ${centerRim(16, '#B89BF0')}
    `,
  },
  {
    id: 'peach',
    name: 'Peach blossom',
    confetti: ['#FF9DB9', '#FFD0DE', '#F06E99'],
    art: `
      <circle r="25" fill="#E56B92"/>
      ${heartPetals({ count: 5, fill: '#FF9DB9', edge: '#E56B92' })}
      <circle r="18.5" fill="#FFE08A" stroke="#D9A13A" stroke-width="2.4"/>
      ${centerRim(16, '#E9B44C', '2 5')}
    `,
  },
  {
    id: 'clover',
    name: 'Clover',
    confetti: ['#4BC99D', '#9AEBCF', '#2E9C78'],
    art: `
      <circle r="21" fill="#2E9C78"/>
      ${cloverLeaves({ fill: '#4BC99D', edge: '#2E9C78' })}
      <circle r="17.5" fill="#D8F8E9" stroke="#2E9C78" stroke-width="2.4"/>
      ${centerRim(15.2, '#6DD0AD', '2 5')}
    `,
  },
];

export function flowerName(type) {
  return FLOWERS[type]?.name ?? 'Flower';
}

/** Full ring SVG with a real transparent hole in the centre. */
export function flowerSvg(type, uid) {
  svgCounter += 1;
  const maskId = `flower-hole-${uid ?? svgCounter}`;
  return `<svg class="flower-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="-50" y="-50" width="100" height="100"><rect x="-50" y="-50" width="100" height="100" fill="#fff"/><circle cx="0" cy="0" r="13.2" fill="#000"/></mask></defs><g mask="url(#${maskId})" transform="translate(50 50)">${FLOWERS[type].art}</g><circle cx="50" cy="50" r="13.7" fill="none" stroke="#21432F" stroke-opacity=".32" stroke-width="2"/><path d="M27 43 A28 28 0 0 1 39 27" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3.2" stroke-linecap="round"/></svg>`;
}

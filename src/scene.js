// The meadow scene: an original inline-SVG horse on a winding trail
// from the pond (start) to the stable (finish).

const SCENE_MARKUP = `
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#bfe8ff"/>
    <stop offset="1" stop-color="#eef9ff"/>
  </linearGradient>
</defs>
<rect width="1000" height="520" fill="url(#sky)"/>
<circle cx="890" cy="80" r="44" fill="#ffd95a"/>
<g fill="#ffffff" opacity="0.9">
  <ellipse cx="180" cy="90" rx="70" ry="24"/><ellipse cx="230" cy="76" rx="46" ry="26"/>
  <ellipse cx="560" cy="60" rx="60" ry="20"/><ellipse cx="600" cy="50" rx="36" ry="20"/>
</g>
<path d="M0 300 Q200 220 400 290 T800 270 T1000 285 V520 H0 Z" fill="#a6dc84"/>
<path d="M0 345 Q500 300 1000 345 V520 H0 Z" fill="#86cf63"/>

<g id="pond">
  <ellipse cx="85" cy="458" rx="78" ry="24" fill="#6ec6f0"/>
  <ellipse cx="70" cy="452" rx="30" ry="6" fill="#bfe9fb"/>
  <g fill="#f36f8f"><circle cx="20" cy="420" r="6"/><circle cx="170" cy="425" r="5"/></g>
  <g fill="#fff27a"><circle cx="20" cy="420" r="2.5"/><circle cx="170" cy="425" r="2"/></g>
</g>

<path id="trail" d="M110 430 C 260 470, 330 360, 480 390 S 700 450, 860 382"
      fill="none" stroke="#ecd09a" stroke-width="46" stroke-linecap="round"/>
<path d="M110 430 C 260 470, 330 360, 480 390 S 700 450, 860 382"
      fill="none" stroke="#d9b574" stroke-width="3" stroke-dasharray="14 16" stroke-linecap="round"/>

<g id="stable" transform="translate(800 245)">
  <rect x="0" y="45" width="150" height="100" fill="#c8442f"/>
  <polygon points="-12,50 75,-6 162,50" fill="#7a2a1f"/>
  <rect x="50" y="78" width="50" height="67" fill="#f4e1c1"/>
  <path d="M50 78 L100 145 M100 78 L50 145" stroke="#c8442f" stroke-width="6"/>
  <rect x="62" y="16" width="26" height="22" fill="#f4e1c1"/>
  <g fill="#e9c35b"><rect x="112" y="122" width="34" height="22" rx="4"/><rect x="118" y="108" width="24" height="16" rx="4"/></g>
</g>

<g id="horse-pos">
  <g id="horse">
    <g id="horse-flip">
      <g id="horse-bob">
        <path class="tail" d="M20 40 C2 46 2 72 12 84 C16 68 20 58 28 48 Z" fill="#6b3d1f"/>
        <g class="leg leg-b"><rect x="30" y="58" width="10" height="40" rx="4" fill="#a8652f"/><rect x="29" y="94" width="12" height="7" rx="2" fill="#3b2a1a"/></g>
        <g class="leg leg-a"><rect x="44" y="58" width="10" height="40" rx="4" fill="#b8733a"/><rect x="43" y="94" width="12" height="7" rx="2" fill="#3b2a1a"/></g>
        <g class="leg leg-a"><rect x="80" y="58" width="10" height="40" rx="4" fill="#a8652f"/><rect x="79" y="94" width="12" height="7" rx="2" fill="#3b2a1a"/></g>
        <g class="leg leg-b"><rect x="94" y="58" width="10" height="40" rx="4" fill="#b8733a"/><rect x="93" y="94" width="12" height="7" rx="2" fill="#3b2a1a"/></g>
        <ellipse cx="64" cy="52" rx="40" ry="23" fill="#c47a3d"/>
        <polygon points="56,36 68,36 61,49 72,49 52,70 58,54 48,54" fill="#ffd23f" stroke="#e0a800" stroke-width="1.5" stroke-linejoin="round"/>
        <g id="horse-head">
          <path d="M88 46 L101 14 L116 20 L106 54 Z" fill="#c47a3d"/>
          <path d="M99 9 C92 18 90 30 86 44 L93 44 C97 31 101 21 106 12 Z" fill="#6b3d1f"/>
          <polygon points="103,7 107,-4 112,9" fill="#c47a3d"/>
          <ellipse cx="114" cy="21" rx="17" ry="10" transform="rotate(25 114 21)" fill="#c47a3d"/>
          <ellipse cx="124" cy="28" rx="8" ry="6" fill="#dc9a60"/>
          <circle cx="111" cy="16" r="2.8" fill="#2b1a0e"/>
          <circle cx="112" cy="15" r="0.9" fill="#ffffff"/>
        </g>
      </g>
    </g>
  </g>
</g>`;

const HORSE_WIDTH = 130;
const HORSE_FOOT_Y = 98;

export function createScene(svg) {
  svg.setAttribute('viewBox', '0 0 1000 520');
  svg.innerHTML = SCENE_MARKUP; // static literal only, never user input
  const trail = svg.querySelector('#trail');
  const pos = svg.querySelector('#horse-pos');
  const horse = svg.querySelector('#horse');
  const flip = svg.querySelector('#horse-flip');
  const length = trail.getTotalLength();

  return {
    place(position, facingLeft) {
      const p = trail.getPointAtLength(length * position);
      pos.style.transform = `translate(${p.x - HORSE_WIDTH / 2}px, ${p.y - HORSE_FOOT_Y}px)`;
      flip.classList.toggle('facing-left', facingLeft);
    },
    setMode(mode) {
      svg.dataset.mode = mode;
    },
    arrive() {
      horse.classList.remove('arrive');
      void horse.getBoundingClientRect(); // restart the animation
      horse.classList.add('arrive');
    },
  };
}

// A single illustration on the sign-in screen, echoing the eight-ray Mastery mark.
const welcomeArt = `<div class="art" aria-hidden="true">
 <svg viewBox="0 0 1000 1000" focusable="false">
  <defs>
   <linearGradient id="mastery-petal" x1=".1" y1=".2" x2=".88" y2=".83">
    <stop stop-color="#3046ef"/><stop offset=".25" stop-color="#76ffbe"/>
    <stop offset=".5" stop-color="#fffff4"/><stop offset=".75" stop-color="#76ffbe"/>
    <stop offset="1" stop-color="#3046ef"/>
   </linearGradient>
   <radialGradient id="mastery-core" cx=".27" cy=".16" r=".93">
    <stop stop-color="#fffff4"/><stop offset=".25" stop-color="#76ffbe"/>
    <stop offset=".5" stop-color="#76ffbe"/><stop offset=".75" stop-color="#3046ef"/>
    <stop offset="1" stop-color="#101039"/>
   </radialGradient>
   <rect id="mastery-blade" x="-44" y="-420" width="154" height="442" rx="77" fill="url(#mastery-petal)"/>
  </defs>
  <g transform="translate(500 500)">
   ${Array.from({length:18},(_,i)=>`<use href="#mastery-blade" transform="rotate(${i*17-143})"/>`).join('')}
   <circle cx="29" cy="0" r="76" fill="url(#mastery-core)"/>
  </g>
 </svg>
</div>`;

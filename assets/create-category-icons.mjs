import fs from 'node:fs';
const shapes = {
 food:'<path d="M13 26h38l-4 25H17z" fill="#f6cb78"/><path d="m21 26-3-10m25 10 4-12"/><path d="M26 26c-9-13 2-23 7-9 9-12 17-1 6 9" fill="#88b88b"/><path d="M17 35h30M25 35v10m14-10v10"/>',
 milk:'<path d="m22 9 18 0 7 12v32H17V21z" fill="#d9eee5"/><path d="M22 9v12h25M17 21l5-12M22 9l7 12"/><path d="M23 30h18v14H23z" fill="#fff"/><path d="M32 32c-8 8-6 11 0 11s8-3 0-11" fill="#7bb7a4"/>',
 drink:'<path d="m18 22 4 31h20l4-31z" fill="#f6cb78"/><path d="M16 22h32M36 22l4-14h9"/><path d="m25 31 8-2 5 8-9 3z" fill="#fff"/><path d="M24 46h16"/>',
 spice:'<path d="M23 9h18v10H23z" fill="#8ebd9b"/><path d="M22 19h20l4 8v23a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V27z" fill="#edb19a"/><path d="M18 31h28v14H18" fill="#fff"/><path d="M32 34v8m-4-4h8"/>',
 snack:'<path d="m20 10 6 3 6-3 6 3 6-3-2 21 4 22-7-3-7 3-7-3-7 3 4-22z" fill="#f6cb78"/><path d="M27 26c9-6 18 3 9 10-11 5-15-3-9-10z" fill="#fff"/><path d="m29 27 6 7M24 19h17M23 44h19"/>',
 cleaning:'<path d="M27 10h14v9H27z" fill="#89bcae"/><path d="M25 19h18l5 12v21H16V34c0-6 3-11 9-15z" fill="#bfdfd1"/><path d="M25 24h-4l-2 9h6z" fill="#fff"/><path d="M24 37h17v10H24z" fill="#fff"/><path d="m50 11 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#f6cb78"/>',
 personal:'<path d="M23 21h19v32H18V29a8 8 0 0 1 5-8z" fill="#e9c9bc"/><path d="M25 21V11h17m-10 0v10M42 11v5"/><path d="M23 33h14v12H23z" fill="#fff"/><path d="M49 28v25m-4-24V15h8v14z" fill="#a4caba"/>'
};
for(const [name,shape] of Object.entries(shapes)) {
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><g stroke="#276344" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shape}</g></svg>`;
 fs.writeFileSync(new URL(`./category-${name}.svg`,import.meta.url),svg);
}
console.log('Created 7 original category SVG illustrations.');

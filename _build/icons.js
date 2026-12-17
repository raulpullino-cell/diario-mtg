const { chromium } = require('playwright'); const path=require('path');
const svg = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<rect width="512" height="512" rx="${pad?0:110}" fill="#C2551B"/>
<g transform="translate(256 262) scale(${pad?0.78:1}) translate(-256 -262)">
<rect x="150" y="104" width="200" height="270" rx="22" fill="#F8E3D6" transform="rotate(-12 250 239)"/>
<rect x="166" y="112" width="200" height="270" rx="22" fill="#FFFFFF" transform="rotate(6 266 247)"/>
<g transform="rotate(6 266 247)">
<text x="266" y="252" text-anchor="middle" font-family="Mono" font-size="92" font-weight="500" fill="#171C2A">2-1</text>
<rect x="206" y="290" width="120" height="14" rx="7" fill="#1E8A55"/>
<rect x="206" y="320" width="80" height="14" rx="7" fill="#D3D8E2"/>
<rect x="206" y="160" width="60" height="14" rx="7" fill="#C2551B"/>
</g></g></svg>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const font='data:font/woff2;base64,'+require('fs').readFileSync('/home/claude/app/fonts/IBMPlexMono-500-latin.woff2').toString('base64');
for (const [name,size,pad] of [['icon-512',512,0],['icon-192',192,0],['maskable-512',512,1],['apple-touch-icon',180,1]]){
 await p.setViewportSize({width:size,height:size});
 await p.setContent(`<style>@font-face{font-family:Mono;src:url(${font})}body{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg(pad)}`);
 await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:`/home/claude/app/icons/${name}.png`,omitBackground:true});
}
await b.close();})();

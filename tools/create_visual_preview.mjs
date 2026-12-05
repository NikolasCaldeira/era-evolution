import {readFileSync,writeFileSync} from 'node:fs';
const original=readFileSync('src/art/CharacterArt.js','utf8').replace(/^export /gm,'');
const style=readFileSync('src/systems/VisualStyleSystem.js','utf8').replace(/^export /gm,'');
const html=`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><title>ERA Evolution — amostra real de sprites</title><style>
body{font-family:system-ui;background:#10221d;color:#eef6e6;margin:0;padding:32px}h1{font-size:26px;margin:0 0 8px}p{color:#c3d5ca}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;max-width:1070px}article{background:#1b342a;border:1px solid #6c9075;border-radius:12px;padding:20px}h2{font-size:18px;margin:0 0 15px}canvas{image-rendering:pixelated;width:100%;max-width:500px;background:linear-gradient(155deg,#456348,#2d4a3c);border-radius:8px}footer{margin-top:24px;color:#a8bba9;font-size:13px}</style></head><body><h1>ERA: Evolution — Laboratório de sprites (Cretáceo)</h1><p>Os mesmos quadros existentes: original (esq.) × pixelização automática (dir.). Não é sprite art redesenhada.</p><section><article><h2>Vetorial procedural atual</h2><canvas id="original" width="480" height="320"></canvas></article><article><h2>Pixelização experimental</h2><canvas id="pixel" width="480" height="320"></canvas></article></section><footer>Teste de assets reais no Chromium · o jogo completo inclui cenário, movimento, HUD e combate.</footer><script>
${original}
${style}
(()=>{
  const store=new Map();const textures={exists:k=>store.has(k),get:k=>store.get(k),createCanvas(k,w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const item={getSourceImage(){return canvas},getContext(){return canvas.getContext('2d')},refresh(){}};store.set(k,item);return item}};
  const scene={textures};createCharacterArt(scene);const count=preparePixelPreviewTextures(scene);
  for(const name of ['original','pixel']){
    const ctx=document.getElementById(name).getContext('2d');const pixel=name==='pixel';
    const keys=['era-player-down-0','era-compsognato-right-0','era-anquilossauro-right-0','era-pterossauro-right-0'];
    keys.forEach((key,i)=>{const src=store.get(pixel?visualTexture(key,'pixel'):key).getSourceImage();ctx.imageSmoothingEnabled=false;ctx.drawImage(src,17+i*116,65,112,150)});
  }
  document.body.dataset.ready=String(count);
})();
</script></body></html>`;
writeFileSync('docs/arte-ciclo19-preview.html',html);

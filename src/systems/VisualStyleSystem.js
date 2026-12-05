/** Ciclo 19: laboratório isolado de linguagem visual do Cretáceo.
 * O jogo comercial não depende do filtro nem do desenho experimental.
 * 'pixel' é uma aproximação gerada de assets existentes, não pixel art final.
 */
export const VISUAL_STYLES=Object.freeze({
  original:Object.freeze({name:'Vetorial original',pixelStep:0}),
  pixel:Object.freeze({name:'Pixelização experimental',pixelStep:4})
});
export const PIXEL_SUFFIX='__visual19pixel';

export function normaliseVisualStyle(value){
  return value==='pixel'?'pixel':'original';
}
export function visualTexture(baseKey,style='original'){
  return normaliseVisualStyle(style)==='pixel'?`${baseKey}${PIXEL_SUFFIX}`:baseKey;
}
export function previewTextureKeys(){
  const keys=[];
  const facings=['down','down-right','right','up-right','up','up-left','left','down-left'];
  for(const facing of facings)for(let frame=0;frame<4;frame++)keys.push(`era-player-${facing}-${frame}`);
  for(const species of ['compsognato','anquilossauro','pterossauro'])
    for(const direction of ['left','right'])for(let frame=0;frame<4;frame++)
      keys.push(`era-${species}-${direction}-${frame}`);
  return keys;
}

/** Gera cada quadro uma única vez: downsample + upscale sem suavização.
 * Evita atualizar texturas ao longo da partida (custos em WebGL).
 */
export function preparePixelPreviewTextures(scene,doc=globalThis.document){
  if(!scene?.textures||!doc?.createElement)return 0;
  let created=0;
  for(const key of previewTextureKeys()){
    const output=visualTexture(key,'pixel');
    if(!scene.textures.exists(key)||scene.textures.exists(output))continue;
    const input=scene.textures.get(key).getSourceImage();
    if(!input?.width||!input?.height)continue;
    const width=input.width,height=input.height;
    const tiny=doc.createElement('canvas');
    tiny.width=Math.max(1,Math.ceil(width/4));
    tiny.height=Math.max(1,Math.ceil(height/4));
    const small=tiny.getContext('2d');
    if(!small)continue;
    small.imageSmoothingEnabled=false;
    small.drawImage(input,0,0,tiny.width,tiny.height);
    const texture=scene.textures.createCanvas(output,width,height);
    if(!texture)continue;
    const dest=texture.getContext();
    dest.imageSmoothingEnabled=false;
    dest.clearRect(0,0,width,height);
    dest.drawImage(tiny,0,0,width,height);
    texture.refresh();
    created++;
  }
  return created;
}

export function pixelEffectSupported(scene){
  return Boolean(scene?.game?.renderer?.gl && scene?.cameras?.main?.postFX?.addPixelate);
}

/** Estilo de câmera apenas durante o laboratório. HUD também recebe o filtro:
 * uma das desvantagens que desejamos comparar visualmente.
 */
export function applyVisualCameraStyle(scene,style){
  const camera=scene.cameras?.main;
  if(scene.visualPreviewFX && camera?.postFX?.remove){
    camera.postFX.remove(scene.visualPreviewFX);
    scene.visualPreviewFX=null;
  }
  if(normaliseVisualStyle(style)==='pixel'&&pixelEffectSupported(scene)){
    scene.visualPreviewFX=camera.postFX.addPixelate(2.5);
    return 'pixel-completo';
  }
  return normaliseVisualStyle(style)==='pixel'?'pixel-sprites':'original';
}

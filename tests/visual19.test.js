import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normaliseVisualStyle,visualTexture,previewTextureKeys,preparePixelPreviewTextures,pixelEffectSupported,applyVisualCameraStyle,VISUAL_STYLES} from '../src/systems/VisualStyleSystem.js';

test('O laboratório tem estilos explícitos, com valor inválido retornando ao original',()=>{
  assert.deepEqual(Object.keys(VISUAL_STYLES),['original','pixel']);
  assert.equal(normaliseVisualStyle('pixel'),'pixel');
  assert.equal(normaliseVisualStyle('desconhecido'),'original');
  assert.equal(visualTexture('era-player-down-0','original'),'era-player-down-0');
  assert.equal(visualTexture('era-player-down-0','pixel'),'era-player-down-0__visual19pixel');
});
test('Todos os 56 quadros de arte do Cretáceo estão cobertos pelo laboratório',()=>{
  const keys=previewTextureKeys();assert.equal(keys.length,56);
  assert.equal(new Set(keys).size,keys.length);
  assert.equal(keys.filter(x=>x.startsWith('era-player-')).length,32);
  assert.equal(keys.filter(x=>!x.startsWith('era-player-')).length,24);
});
test('Sprites pixelizados são produzidos uma única vez, sem upload repetido',()=>{
  const store=new Map();let refreshed=0;
  for(const key of previewTextureKeys())store.set(key,{getSourceImage(){return {width:96,height:116};}});
  const drawOps=[];
  const context={clearRect(){},drawImage(){drawOps.push(1);},imageSmoothingEnabled:true};
  const doc={createElement(type){assert.equal(type,'canvas');return {width:0,height:0,getContext(){return context;}};}};
  const scene={textures:{exists(k){return store.has(k);},get(k){return store.get(k);},createCanvas(k){const tex={getContext(){return context;},refresh(){refreshed++;}};store.set(k,tex);return tex;}}};
  assert.equal(preparePixelPreviewTextures(scene,doc),56);
  assert.equal(refreshed,56);
  assert.equal(preparePixelPreviewTextures(scene,doc),0);
  assert.equal(drawOps.length,112);
});
test('WebGL recebe pós-processamento e Canvas retorna fallback sem falha',()=>{
  let added=0,removed=0;
  const fx={};const camera={postFX:{addPixelate(value){added++;assert.equal(value,2.5);return fx;},remove(value){assert.equal(value,fx);removed++;}}};
  const scene={game:{renderer:{gl:{}}},cameras:{main:camera}};
  assert.ok(pixelEffectSupported(scene));
  assert.equal(applyVisualCameraStyle(scene,'pixel'),'pixel-completo');
  assert.equal(applyVisualCameraStyle(scene,'original'),'original');
  assert.equal(added,1);assert.equal(removed,1);
  scene.game.renderer.gl=null;
  assert.equal(applyVisualCameraStyle(scene,'pixel'),'pixel-sprites');
});
test('O modo de comparação não substitui nem modifica o gameplay 2.0 original',()=>{
  const source=readFileSync(new URL('../src/scenes/GameScene.js',import.meta.url),'utf8');
  const menu=readFileSync(new URL('../src/scenes/MenuScene.js',import.meta.url),'utf8');
  assert.match(source,/this\.visualLab=this\.eraIndex===0/);
  assert.match(source,/this\.pilot=this\.eraIndex===0/);
  assert.match(source,/this\.setVisualPreview\(this\.visualStyle==='original'\?'pixel':'original'\)/);
  assert.match(source,/this\.input\.keyboard\.on\('keydown-V',this\.onVisualKey\)/);
  assert.match(menu,/LABORATÓRIO VISUAL/);
  assert.match(menu,/this\.scene\.start\('GameScene',\{pilot:true,eraIndex:0,visualLab:true\}\)/);
});

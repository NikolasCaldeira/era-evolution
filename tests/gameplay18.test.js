import {test} from 'node:test';
import assert from 'node:assert/strict';
import { CRETACEO_SUBERAS,subEraForKills,isSubEraTransition,progressWithinSubEra,volcanicWarningPoint,shouldLaunchVolcanicWarning } from '../src/systems/SubEraSystem.js';
import {ActiveWeaponSkillState,WEAPON_SKILLS,closestTarget,radialAngles,inActiveRadius} from '../src/systems/ActiveWeaponSkillSystem.js';
import {tacticalRole,guardingAt,canDamageTactical,rangedCanShoot,makeEnemyBolt,enemyBoltStep} from '../src/systems/TacticalEnemySystem.js';
import {WEAPON_ORDER} from '../src/systems/WeaponSystem.js';
import {readFileSync} from 'node:fs';

test('três sub-eras cobrem a arena antes do chefe, sem aumentar 100 eliminações',()=>{
  assert.equal(CRETACEO_SUBERAS.length,3);
  assert.deepEqual([0,29,30,69,70,99,100].map(k=>subEraForKills(k).number),[1,1,2,2,3,3,3]);
  for(let k=0;k<100;k++)assert.ok(k>=subEraForKills(k).start && k<=subEraForKills(k).end);
});
test('troca de sub-era somente nas eliminações 30 e 70',()=>{
  for(let k=1;k<100;k++)assert.equal(isSubEraTransition(k-1,k),k===30||k===70);
});
test('progresso da sub-era é sempre normalizado',()=>{
  for(let k=0;k<=100;k++){
    const progress=progressWithinSubEra(k);assert.ok(progress>=0&&progress<=1);
  }
  assert.equal(progressWithinSubEra(30),0);assert.equal(progressWithinSubEra(70),0);
});
test('somente terceira sub-era habilita perigo vulcânico',()=>{
  assert.equal(shouldLaunchVolcanicWarning({phase:CRETACEO_SUBERAS[1],now:9000,nextAt:7000,alive:0}),false);
  assert.equal(shouldLaunchVolcanicWarning({phase:CRETACEO_SUBERAS[2],now:9000,nextAt:7000,alive:0}),true);
  assert.equal(shouldLaunchVolcanicWarning({phase:CRETACEO_SUBERAS[2],now:9000,nextAt:7000,alive:2}),false);
});
test('vulcão não posiciona ameaça em coordenada bloqueada',()=>{
  const p=volcanicWarningPoint({x:300,y:250},4,(x,y)=>x>300&&y>250);
  assert.ok(p&&p.x>300&&p.y>250);
  assert.equal(volcanicWarningPoint({x:200,y:200},1,()=>false),null);
});
test('cinco armas possuem habilidades ativas únicas e recargas finitas',()=>{
  assert.deepEqual(Object.keys(WEAPON_SKILLS),WEAPON_ORDER);
  assert.equal(new Set(Object.values(WEAPON_SKILLS).map(s=>s.name)).size,5);
  for(const skill of Object.values(WEAPON_SKILLS))assert.ok(skill.cooldownMs>5000&&skill.cooldownMs<20000);
});
test('habilidades têm cooldown próprio e trava global contra troca abusiva',()=>{
  const s=new ActiveWeaponSkillState({globalLockMs:1500});
  assert.equal(s.use('artefato',1000),true);
  assert.equal(s.use('duplo',1490),false);
  assert.equal(s.use('duplo',2501),true);
  assert.equal(s.use('artefato',9000),false);
  assert.equal(s.use('artefato',10501),true);
  s.reset();assert.equal(s.use('artefato',11000),true);
});
test('uso de habilidade inválida e relógio inválido são rejeitados',()=>{
  const s=new ActiveWeaponSkillState();
  assert.equal(s.use('desconhecida',1000),false);
  assert.equal(s.use('artefato',Number.NaN),false);
});
test('seleção de alvo desconsidera mortos e respeita alcance',()=>{
  const origin={x:0,y:0};const creatures=[{x:10,y:0,alive:false},{x:40,y:0,alive:true},{x:120,y:0,alive:true}];
  assert.equal(closestTarget(origin,creatures,100),creatures[1]);
  assert.equal(closestTarget(origin,creatures,25),null);
});
test('tempestade de dez projéteis cobre 360 graus sem duplicações',()=>{
  const angles=radialAngles(10);
  assert.equal(angles.length,10);assert.equal(new Set(angles.map(x=>x.toFixed(6))).size,10);
  assert.ok(angles.every(a=>a>=0&&a<Math.PI*2));
  assert.throws(()=>radialAngles(0),RangeError);
});
test('habilidades de área respeitam distância exata',()=>{
  assert.equal(inActiveRadius({x:0,y:0},{x:3,y:4},5),true);
  assert.equal(inActiveRadius({x:0,y:0},{x:3,y:4},4),false);
});
test('na primeira sub-era ninguém possui papel tático especial',()=>{
  assert.deepEqual([0,1,2].map(i=>tacticalRole(i,CRETACEO_SUBERAS[0])),['perseguidor','perseguidor','perseguidor']);
});
test('a partir da segunda sub-era há guarda e atirador',()=>{
  assert.deepEqual([0,1,2].map(i=>tacticalRole(i,CRETACEO_SUBERAS[1])),['perseguidor','guardiao','atirador']);
});
test('guarda alterna proteção e vulnerabilidade; habilidades rompem a guarda',()=>{
  const now=200;
  assert.equal(guardingAt(now,0),true);
  assert.equal(canDamageTactical('guardiao',now,0),false);
  assert.equal(canDamageTactical('guardiao',now,0,{special:true}),true);
  assert.equal(canDamageTactical('guardiao',now,0,{stunned:true}),true);
  assert.equal(canDamageTactical('guardiao',1500,0),true);
  assert.equal(canDamageTactical('atirador',200,2),true);
});
test('atirador só dispara com aviso, linha livre e alvo no alcance',()=>{
  const base={role:'atirador',distance:200,clear:true,now:10000,nextShot:9000,phase:CRETACEO_SUBERAS[2]};
  assert.equal(rangedCanShoot(base),true);
  assert.equal(rangedCanShoot({...base,clear:false}),false);
  assert.equal(rangedCanShoot({...base,distance:400}),false);
  assert.equal(rangedCanShoot({...base,now:8000}),false);
  assert.equal(rangedCanShoot({...base,phase:CRETACEO_SUBERAS[0]}),false);
});
test('projéteis inimigos seguem o alvo fixado no disparo, sem teleguiamento',()=>{
  const bolt=makeEnemyBolt({from:{x:0,y:0},target:{x:100,y:0},speed:250});
  const step=enemyBoltStep(bolt,200);
  assert.equal(step.x,25);assert.equal(step.y,0);assert.equal(bolt.vy,0);
});
test('integração do modo piloto preserva a campanha por padrão',()=>{
  const game=readFileSync(new URL('../src/scenes/GameScene.js',import.meta.url),'utf8');
  assert.match(game,/this\.pilot=this\.eraIndex===0&&Boolean\(data\.pilot\|\|params\.get\('testeCiclo18'\)==='1'\)/);
  assert.match(game,/this\.input\.keyboard\.on\('keydown-F',this\.onSkillKey\)/);
  assert.match(game,/if\(this\.pilot\)this\.applyPilotStage/);
  assert.match(game,/this\.updateRangedEnemies\(delta\)/);
});

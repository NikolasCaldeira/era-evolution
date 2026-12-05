import Phaser from 'phaser';
import { SETTINGS } from '../core/Settings.js';
import { SurvivalState } from '../core/SurvivalState.js';
import { screenAnchor } from '../core/ScreenAnchor.js';
import { IsoProjection } from '../world/IsoProjection.js';
import { WorldGenerator } from '../world/WorldGenerator.js';
import { Player } from '../entities/Player.js';
import { Creature } from '../entities/Creature.js';
import { NavigationGrid } from '../world/NavigationGrid.js';
import { createCharacterArt } from '../art/CharacterArt.js';
import { WeaponState, WEAPONS, weaponRewardForKills, createSalvo, attackCooldown } from '../systems/WeaponSystem.js';
import { UpgradeState } from '../systems/UpgradeSystem.js';
import { difficultyForEra,chooseSpawnPoint } from '../systems/DifficultySystem.js';
import { magnetRadius, advanceFragment } from '../systems/MagnetSystem.js';
import { BOSS_CONFIG } from '../systems/BossSystem.js';
import { createBossArt } from '../art/BossArt.js';
import { CretaceousBoss } from '../entities/CretaceousBoss.js';
import {eraAt,snapshotRun,restoreRun,pleistoceneRewardForKills,rewardForEraKills,isFinalEra,ERAS} from '../systems/EraSystem.js';
import { PleistoceneWorld } from '../world/PleistoceneWorld.js';
import { createPleistoceneArt } from '../art/PleistoceneArt.js';
import { ICE_BOSS_CONFIG } from '../systems/IceAgeBossSystem.js';
import { createIceAgeBossArt } from '../art/IceAgeBossArt.js';
import { PleistoceneBoss } from '../entities/PleistoceneBoss.js';
import { createRelicVisual } from '../systems/RelicVisual.js';
import {prepareNextEraProgress} from '../systems/EraSystem.js';
import {CivilizationWorld} from '../world/CivilizationWorld.js';
import {createCivilizationArt,CIVILIZATION_SPECIES} from '../art/CivilizationArt.js';
import {CIVILIZATION_BOSSES} from '../systems/CivilizationBossSystem.js';
import {CivilizationBoss} from '../entities/CivilizationBoss.js';
import {ModernWorld} from '../world/ModernWorld.js';
import {SpaceWorld} from '../world/SpaceWorld.js';
import {ExtinctionWorld} from '../world/ExtinctionWorld.js';
import {createModernArt} from '../art/ModernArt.js';
import {ModernBoss} from '../entities/ModernBoss.js';
import {MODERN_BOSSES} from '../systems/ModernBossSystem.js';
import {FrostTrailState} from '../systems/FrostTrailSystem.js';
import {DASH,DashState,threatForEra,threatHits} from '../systems/ActiveCombatSystem.js';
import { advanceShot, projectileHitsCreature, splashHitsCreature, getAimPoint } from '../systems/ProjectilePhysics.js';
import {cacheTerrainGraphics} from '../systems/StaticTerrainCache.js';
import {setChangedText,setChangedColor,setChangedFontSize} from '../systems/HudCache.js';
import { subEraForKills,shouldLaunchVolcanicWarning,volcanicWarningPoint,progressWithinSubEra } from '../systems/SubEraSystem.js';
import { ActiveWeaponSkillState,WEAPON_SKILLS,closestTarget,radialAngles,inActiveRadius } from '../systems/ActiveWeaponSkillSystem.js';
import { canDamageTactical,rangedCanShoot,makeEnemyBolt,enemyBoltStep } from '../systems/TacticalEnemySystem.js';
import {normaliseVisualStyle,preparePixelPreviewTextures,applyVisualCameraStyle} from '../systems/VisualStyleSystem.js';

export class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  init(data={}){
    const params=typeof window!=='undefined'?new URLSearchParams(window.location.search):new URLSearchParams();
    const testing=Number(params.get('testeChefe')||params.get('testeEra'));
    const debugIndex=Number.isInteger(testing)&&testing>=1&&testing<=ERAS.length?testing-1:0;
    this.eraIndex=Number.isInteger(data.eraIndex)?Math.max(0,Math.min(ERAS.length-1,data.eraIndex)):debugIndex;
    this.era=eraAt(this.eraIndex);
    this.carryProgress=data.progress||null;
    // O Gameplay 2.0 é um piloto opt-in exclusivo do Cretáceo.
    this.visualLab=this.eraIndex===0&&Boolean(data.visualLab||params.get('laboratorioVisual')==='1');
    this.visualStyle=this.visualLab?normaliseVisualStyle(data.visualStyle||params.get('estilo')):'original';
    this.pilot=this.eraIndex===0&&Boolean(data.pilot||params.get('testeCiclo18')==='1');
    if(this.visualLab)this.pilot=true;
  }

  getDifficulty(){return difficultyForEra(this.kills,this.eraIndex);}

  create() {
    this.cameras.main.setBackgroundColor('#'+this.era.theme.toString(16).padStart(6,'0'));
    createCharacterArt(this);
    if(this.visualLab)preparePixelPreviewTextures(this);
    if(this.eraIndex===1){createPleistoceneArt(this);createIceAgeBossArt(this);}
    if(this.eraIndex>=2&&this.eraIndex<=4)createCivilizationArt(this,this.era.id);
    if(this.eraIndex>=5)createModernArt(this,this.era.id);
    createBossArt(this);
    this.projection = new IsoProjection(
      SETTINGS.tileWidth, SETTINGS.tileHeight,
      SETTINGS.mapRows * SETTINGS.tileWidth / 2, SETTINGS.tileHeight / 2
    );
    this.world=this.eraIndex===9?new ExtinctionWorld(this,this.projection):this.eraIndex===8?new SpaceWorld(this,this.projection):this.eraIndex>=5?new ModernWorld(this,this.projection,this.era.id):this.eraIndex>=2?new CivilizationWorld(this,this.projection,this.era.id):this.eraIndex===1?new PleistoceneWorld(this,this.projection):new WorldGenerator(this,this.projection);
    this.world.create(SETTINGS.mapColumns, SETTINGS.mapRows);
    // O terreno não muda durante a partida: converter o Graphics de milhares de
    // polígonos numa única textura reduz o trabalho repetido do renderizador.
    this.terrainCacheKey=cacheTerrainGraphics(this,`era-terreno-${this.era.id}`,SETTINGS);
    this.createAtmosphere();
    this.navigation = new NavigationGrid({
      projection:this.projection, columns:SETTINGS.mapColumns,
      rows:SETTINGS.mapRows, obstacles:this.world.obstacles
    });
    const start=this.projection.toScreen(17,14);
    this.player=new Player(this,start.x,start.y,this.era.id);
    this.survival=new SurvivalState({
      maxHealth:SETTINGS.maxHealth,
      invulnerabilityMs:SETTINGS.damageInvulnerabilityMs
    });
    this.map={projection:this.projection,columns:SETTINGS.mapColumns,rows:SETTINGS.mapRows};
    const mapW=(SETTINGS.mapColumns+SETTINGS.mapRows)*SETTINGS.tileWidth/2;
    const mapH=(SETTINGS.mapColumns+SETTINGS.mapRows)*SETTINGS.tileHeight/2;
    this.cameras.main.setBounds(0,0,mapW,mapH);
    this.cameras.main.startFollow(this.player.sprite,true,.09,.09);
    this.cameras.main.setZoom(this.getZoom(this.scale.width));

    this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,ESC,F3,F4,SPACE');
    this.input.keyboard.addCapture('SPACE');
    this.input.keyboard.addCapture('F');
    this.onWeaponKey=(event)=>{
      if(event.repeat||this.ended||this.upgrading||!this.scene.isActive())return;
      const previous=this.weapons.active;
      if(event.code==='KeyQ')this.weapons.cycle(-1);
      else if(event.code==='KeyE')this.weapons.cycle(1);
      else if(/^Digit[1-5]$/.test(event.code))this.weapons.select(this.weapons.unlocked[Number(event.code.slice(-1))-1]);
      if(previous!==this.weapons.active){
        this.lastAttack=-Infinity;this.updateHud();this.showMessage(`Arma equipada: ${this.weapons.current.label}`);
      }
    };
    this.input.keyboard.on('keydown',this.onWeaponKey);
    this.debugRoutes=false;
    this.routeGraphics=this.add.graphics().setDepth(9990);
    this.onRouteKey=()=>{
      if(this.ended)return;
      this.debugRoutes=!this.debugRoutes;
      this.routeGraphics.clear();
      this.showMessage(this.debugRoutes?'Rotas das criaturas: visíveis (F3)':'Rotas das criaturas: ocultas (F3)');
    };
    this.onPauseKey=()=>{
      if(!this.ended && !this.upgrading && !this.scene.isActive('PauseScene')) this.scene.launch('PauseScene');
    };
    this.input.keyboard.on('keydown-F3',this.onRouteKey);
    this.performanceVisible=false;
    this.performanceTime=0;
    this.performanceFrames=0;
    this.performanceLabel=this.add.text(0,0,'FPS -- | Criaturas -- | Projéteis -- | Acertos --',{
      fontFamily:'monospace',fontSize:'12px',color:'#e2e7d3',backgroundColor:'#142320',
      padding:{x:8,y:6}
    }).setOrigin(1,0).setDepth(13000).setVisible(false);
    this.onPerformanceKey=()=>{
      this.performanceVisible=!this.performanceVisible;
      this.performanceTime=0;this.performanceFrames=0;
      this.performanceLabel.setVisible(this.performanceVisible);
      this.fixToScreen(this.performanceLabel,this.scale.width-16,16);
    };
    this.input.keyboard.on('keydown-F4',this.onPerformanceKey);
    this.input.keyboard.on('keydown-ESC',this.onPauseKey);
    this.onDashKey=event=>{if(!event.repeat)this.activateDash();};
    this.input.keyboard.on('keydown-SPACE',this.onDashKey);
    this.onSkillKey=event=>{if(!event.repeat && this.pilot)this.activateWeaponSkill();};
    this.input.keyboard.on('keydown-F',this.onSkillKey);
    if(this.visualLab){
      this.onVisualKey=event=>{
        if(event.repeat||this.ended||this.upgrading||!this.scene.isActive())return;
        this.setVisualPreview(this.visualStyle==='original'?'pixel':'original');
      };
      this.input.keyboard.on('keydown-V',this.onVisualKey);
    }

    this.creatures=[];
    this.subEra=subEraForKills(0);
    this.skillState=new ActiveWeaponSkillState();
    this.enemyWarnings=[];this.enemyBolts=[];this.volcanicWarnings=[];
    this.pilotDecoration=[];this.nextVolcanoAt=this.time.now+5100;
    this.pilotStageChangeCount=0;
    this.boss=null;
    this.bossActive=false;
    this.fragments=[];
    this.projectiles=[];
    this.totalShots=0;this.totalHits=0;
    this.weaponPickups=[];
    this.weapons=new WeaponState();
    this.upgrades=new UpgradeState();
    this.weaponAura=this.add.circle(this.player.x+20,this.player.y-20,5,WEAPONS.artefato.color,.95).setDepth(this.player.y+340);
    this.kills=0;
    this.totalKills=0;
    this.difficulty=this.getDifficulty();
    this.spawnSequence=0;
    this.fragmentCount=0;
    this.level=1;
    this.power=1;
    this.lastAttack=-Infinity;
    this.spawnTimer=0;
    this.elapsedMs=0;
    this.coldUntil=0;
    this.combatSlowUntil=0;
    this.combatSlowFactor=1;
    this.combatSlowLabel='';
    this.frost=new FrostTrailState();
    this.dash=new DashState();
    this.lastDirection={x:0,y:1};
    this.playerIdleMs=0;
    this.threats=[];
    this.nextThreatAt=this.time.now+6000;
    this.upgrading=false;
    this.ended=false;
    this.eraGoalAnnounced=false;
    if(this.carryProgress){
      restoreRun(this,this.carryProgress);
      this.player.speed+=26*this.upgrades.levels.velocidade;
      this.survival.invulnerableUntil=this.time.now+1600;
    }
    this.createHud();
    this.createBossHud();
    if(this.visualLab)this.setVisualPreview(this.visualStyle,false);
    if(this.pilot)this.applyPilotStage(this.subEra,false);
    this.showMessage(this.pilot?'GAMEPLAY 2.0 · Piloto do Cretáceo\nF: habilidade especial · ESPAÇO: esquiva':`${this.era.name} · ${this.era.subtitle}`);
    if(this.eraIndex>=1)this.cameras.main.fadeIn(900,17,39,50);
    this.onResize=size=>{
      this.cameras.main.setZoom(this.getZoom(size.width));
      this.layoutHud();
      this.layoutBossHud();
      if(this.message?.active) this.fixToScreen(this.message,size.width/2,this.messageScreenY());
      if(this.performanceLabel?.active)this.fixToScreen(this.performanceLabel,size.width-16,16);
    };
    this.scale.on('resize',this.onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.keyboard.off('keydown',this.onWeaponKey);
      this.input.keyboard.off('keydown-F3',this.onRouteKey);
      this.input.keyboard.off('keydown-F4',this.onPerformanceKey);
      this.input.keyboard.off('keydown-ESC',this.onPauseKey);
      this.input.keyboard.off('keydown-SPACE',this.onDashKey);
      this.input.keyboard.off('keydown-F',this.onSkillKey);
      if(this.onVisualKey)this.input.keyboard.off('keydown-V',this.onVisualKey);
      if(this.visualPreviewFX)this.cameras.main.postFX?.remove(this.visualPreviewFX);
      this.clearPilotObjects();
      this.clearThreats();
      if(this.terrainCacheImage?.active)this.terrainCacheImage.destroy();
      if(this.terrainCacheKey&&this.textures.exists(this.terrainCacheKey))this.textures.remove(this.terrainCacheKey);
      this.scale.off('resize',this.onResize);
    });
    // ?testeChefe=N: encontro de depuração da era N, sem modificar uma partida normal.
    const params=typeof window!=='undefined'?new URLSearchParams(window.location.search):new URLSearchParams();
    const testBoss=params.get('testeChefe')===String(this.eraIndex+1);
    const testEra=params.get('testeEra')===String(this.eraIndex+1);
    if((testBoss||testEra)&&this.eraIndex>=2&&!this.carryProgress){
      for(const m of [10,20,30,40])this.weapons.collect(rewardForEraKills(0,m));
      for(const m of [10,20,30,40,50])this.weapons.collect(rewardForEraKills(1,m));
      this.weapons.select('orbe');this.power=5+this.eraIndex;this.level=11+this.eraIndex;
      this.upgrades.levels.velocidade=1;
      this.player.speed+=26;
    }
    // Atalhos de desenvolvimento exclusivos do piloto; nunca alteram a campanha principal.
    const testSubEra=Number(params.get('testeSubEra'));
    if(this.pilot && !testBoss && [2,3].includes(testSubEra)){
      this.kills=testSubEra===2?30:70;this.totalKills=this.kills;
      this.difficulty=this.getDifficulty();
      for(const milestone of [10,20,30,40]){
        if(milestone<=this.kills)this.weapons.collect(rewardForEraKills(0,milestone));
      }
      this.applyPilotStage(subEraForKills(this.kills),false);
    }
    if(testBoss){
      this.kills=SETTINGS.eraKillGoal;
      this.totalKills=Math.max(this.totalKills,SETTINGS.eraKillGoal*(this.eraIndex+1));
      this.eraGoalAnnounced=true;
      for(let milestone=10;milestone<=90;milestone+=10)this.weapons.collect(rewardForEraKills(this.eraIndex,milestone));
      this.weapons.select('orbe');this.power=Math.max(this.power,4+this.eraIndex);
      this.beginBossEncounter();
    }else this.spawnInitialCreatures();
    this.updateHud();
  }

  /** Alterna o filtro durante a mesma partida, preservando todos os estados de jogo. */
  setVisualPreview(style,announce=true){
    if(!this.visualLab)return false;
    this.visualStyle=normaliseVisualStyle(style);
    this.visualTechnique=applyVisualCameraStyle(this,this.visualStyle);
    if(this.player?.sprite?.active)this.player.sprite.setTexture(this.player.texture(this.player.facing,this.player.frame));
    for(const c of this.creatures||[])if(c.alive&&c.sprite?.active)c.sprite.setTexture(c.texture(c.toLeft,c.frame));
    if(this.visualText?.active)this.visualText.setText(`LAB VISUAL · V: ${this.visualStyle==='pixel'?'PIXELIZAÇÃO':'ORIGINAL'} · F4: FPS`);
    if(announce)this.showMessage(`LABORATÓRIO VISUAL · ${this.visualStyle==='pixel'?'PIXELIZAÇÃO EXPERIMENTAL':'ESTILO ORIGINAL'}\nV: comparar sem reiniciar a partida`);
    return true;
  }

  getZoom(width){return Math.min(1.1,Math.max(.72,width/1200));}
  messageScreenY(){return this.scale.width<960?240:16;}
  spawnInitialCreatures(){for(let i=0;i<this.difficulty.maxAlive;i++)this.spawnCreature(i);}
  /** Geração evita posições sem caminho até o jogador. */
  spawnCreature(id){
    const next=chooseSpawnPoint({navigation:this.navigation,projection:this.projection,
      player:this.player,sequence:this.spawnSequence++,minimumDistance:235});
    if(next){
      const c=new Creature(this,next.x,next.y,id,{
        era:this.era.id,speedMultiplier:this.difficulty.speedMultiplier,aggression:this.difficulty.aggression
      });
      if(this.pilot)c.enablePilotRole(this.subEra);
      this.creatures.push(c);
    }
    return Boolean(next);
  }

  createAtmosphere(){
    this.ambientMotes=[];
    for(let i=0;i<24;i++){
      const tileX=2+(i*17%29),tileY=2+(i*11%23);
      const p=this.projection.toScreen(tileX,tileY);
      const mote=this.add.circle(p.x+(i*13)%38,p.y-24,1.4+i%2,this.eraIndex===1?0xeaf8fc:this.eraIndex===8?0x8fcfe6:this.eraIndex===9?0xe4a8ac:0xd4dca0,.17+i%3*.06).setDepth(p.y+40);
      this.tweens.add({targets:mote,y:p.y-44-(i%4)*6,alpha:.08,yoyo:true,repeat:-1,duration:1400+(i*97)%1700});
      this.ambientMotes.push(mote);
    }
  }

  /** Objetos fixos devem compensar o zoom da câmera que segue o jogador. */
  fixToScreen(object,screenX,screenY){
    const pos=screenAnchor(this.scale.width,this.scale.height,this.cameras.main.zoom,screenX,screenY);
    object.setScrollFactor(0).setScale(pos.scale).setPosition(pos.x,pos.y);
  }
  createHud(){
    const h=this.hud=this.add.container(0,0).setScrollFactor(0).setDepth(10000);
    this.hudBack=this.add.rectangle(0,0,390,this.pilot?279:231,this.era.theme,.94).setOrigin(0).setStrokeStyle(1,0x719579,.68);
    h.add(this.hudBack);
    h.add(this.add.rectangle(0,0,5,this.pilot?279:231,this.era.accent).setOrigin(0));
    this.eraTitle=this.add.text(17,12,`ERA ${String(this.era.number).padStart(2,'0')}  |  ${this.era.name}`,{fontFamily:'Georgia,serif',fontSize:'17px',fontStyle:'bold',color:'#'+this.era.accent.toString(16).padStart(6,'0')});
    this.eraSubtitle=this.add.text(17,38,this.era.subtitle,{fontFamily:'Arial',fontSize:'10px',color:'#9ec5a9',letterSpacing:1});
    h.add([this.eraTitle,this.eraSubtitle]);
    h.add(this.add.text(17,60,'VIDA',{fontFamily:'Arial',fontSize:'11px',fontStyle:'bold',color:'#c3d9c2'}));
    this.healthText=this.add.text(53,57,'♥ ♥ ♥ ♥ ♥',{fontFamily:'Arial',fontSize:'21px',color:'#eb9a7b'});
    h.add(this.healthText);
    this.healthTrack=this.add.rectangle(17,89,352,8,0x355044,.95).setOrigin(0);
    this.healthFill=this.add.rectangle(17,89,352,8,0xef9d7d,1).setOrigin(0);
    h.add([this.healthTrack,this.healthFill]);
    this.stats=this.add.text(17,106,'Eliminações: 0/100   •   Fragmentos: 0/10',{fontFamily:'Arial',fontSize:'12px',color:'#f2ead1'});
    this.weaponText=this.add.text(17,125,'Nível 1  •  Artefato Verde Nv.1',{fontFamily:'Arial',fontSize:'11px',color:'#bdd5c0'});
    this.inventoryText=this.add.text(17,143,'Q/E troca arma  •  1–5 seleção rápida',{fontFamily:'Arial',fontSize:'10px',color:'#96b9ae'});
    h.add([this.stats,this.weaponText,this.inventoryText]);
    this.threatText=this.add.text(17,163,'PRESSÃO 01  •  8 criaturas  •  6,7 s',{fontFamily:'Arial',fontSize:'10px',fontStyle:'bold',color:'#e5c17c'});
    h.add(this.threatText);
    this.dodgeText=this.add.text(17,183,'ESPAÇO: esquiva · pronto',{fontFamily:'Arial',fontSize:'10px',color:'#9acfd6'});
    h.add(this.dodgeText);
    if(this.pilot){
      this.subEraText=this.add.text(17,204,'SUB-ERA I · FLORESTA PRIMORDIAL',{fontFamily:'Arial',fontSize:'10px',fontStyle:'bold',color:'#d9d9b3'});
      this.skillText=this.add.text(17,223,'F · Habilidade especial',{fontFamily:'Arial',fontSize:'10px',color:'#a8ddd6'});
      h.add([this.subEraText,this.skillText]);
      if(this.visualLab){
        this.visualText=this.add.text(17,243,'LAB VISUAL · V: ALTERNAR ESTILO · F4: FPS',{fontFamily:'Arial',fontSize:'10px',fontStyle:'bold',color:'#f4d28c'});
        h.add(this.visualText);
      }
    }
    this.eraTrack=this.add.rectangle(17,this.pilot?261:215,352,5,0x314739).setOrigin(0);
    this.eraFill=this.add.rectangle(17,this.pilot?261:215,0,5,0xe2c17a).setOrigin(0);
    h.add([this.eraTrack,this.eraFill]);
    this.layoutHud();
  }
  layoutHud(){
    if(!this.hud)return;
    const width=Math.min(390,Math.max(275,this.scale.width-32));
    const track=width-34;
    this.hudBack.setSize(width,this.pilot?279:231).setDisplaySize(width,this.pilot?279:231);
    this.healthTrack.setDisplaySize(track,8);
    this.eraTrack.setDisplaySize(track,4);
    this.hudWidth=width;
    this.fixToScreen(this.hud,16,16);
    this.updateHud();
  }
  createBossHud(){
    const h=this.bossHud=this.add.container(0,0).setScrollFactor(0).setDepth(11500).setVisible(false);
    h.add(this.add.rectangle(0,0,510,83,0x13261f,.93).setOrigin(.5,0).setStrokeStyle(2,0xd2ab75,.8));
    this.bossTitle=this.add.text(0,8,'CHEFE  •  TRICERÁTOPS ANCESTRAL',{fontFamily:'Arial',fontSize:'14px',fontStyle:'bold',color:'#f2d59b'}).setOrigin(.5,0);
    this.bossHPTrack=this.add.rectangle(-230,42,460,13,0x384a3e,.96).setOrigin(0);
    this.bossHPFill=this.add.rectangle(-230,42,460,13,0xe6a66f,1).setOrigin(0);
    this.bossHint=this.add.text(0,64,'INVESTIDA · PISADA · RAJADA',{fontFamily:'Arial',fontSize:'10px',color:'#9fcdd2'}).setOrigin(.5,0);
    h.add([this.bossTitle,this.bossHPTrack,this.bossHPFill,this.bossHint]);
    this.layoutBossHud();
  }
  layoutBossHud(){
    if(!this.bossHud)return;
    const w=this.scale.width;
    const scale=Math.min(1,w/560);
    this.fixToScreen(this.bossHud,w/2,this.scale.height-104*scale);
    this.bossHud.setScale(this.bossHud.scaleX*scale);
  }
  updateBossHud(){
    if(!this.boss?.alive){this.bossHud?.setVisible(false);return;}
    this.bossHud.setVisible(true);
    this.bossHPFill.setDisplaySize(Math.max(.01,460*this.boss.state.healthRatio),13);
    this.bossHPFill.setFillStyle(this.boss.phase===3?0xef856f:this.eraIndex===1?0x7ed6ea:this.eraIndex>=2?this.era.accent:0xe6a66f);
    const config=this.eraIndex>=5?MODERN_BOSSES[this.era.id]:this.eraIndex>=2?CIVILIZATION_BOSSES[this.era.id]:this.eraIndex===1?ICE_BOSS_CONFIG:BOSS_CONFIG;
    setChangedText(this.bossTitle,`CHEFE  •  ${config.name}  •  FASE ${this.boss.phase}`);
    setChangedText(this.bossHint,this.eraIndex===1?'INVESTIDA · PISADA · GELO · MATILHA':this.eraIndex>=2?config.hint:'INVESTIDA · PISADA · RAJADA');
  }
  updateHud(){
    if(!this.survival||!this.stats)return;
    const health=this.survival.health;
    setChangedText(this.healthText,'♥ '.repeat(health)+'♡ '.repeat(this.survival.maxHealth-health));
    this.healthFill.setDisplaySize(Math.max(.01,(this.hudWidth-34)*health/this.survival.maxHealth),8);
    this.healthFill.setFillStyle(health<=2?0xe66f6e:0xef9d7d);
    setChangedText(this.stats,`Era: ${Math.min(this.kills,SETTINGS.eraKillGoal)}/${SETTINGS.eraKillGoal}   •   Total: ${this.totalKills}   •   Fragmentos: ${this.fragmentCount}/${SETTINGS.fragmentGoal}`);
    setChangedText(this.weaponText,`Nível ${this.level}  •  ${this.weapons.current.label} Nv.${this.weapons.tier}  •  Poder ${this.power}`);
    setChangedColor(this.weaponText,'#'+this.weapons.current.color.toString(16).padStart(6,'0'));
    setChangedText(this.inventoryText,`${this.weapons.unlocked.length} armas  •  Q/E alternar  •  Ímã ${magnetRadius(this.upgrades.pickupRadius)} px`);
    setChangedText(this.threatText,this.time.now<this.coldUntil?`CONGELAMENTO • ${(Math.max(0,this.coldUntil-this.time.now)/1000).toFixed(1)} s · Movimento reduzido`:`PRESSÃO ${String(this.difficulty.stage+1).padStart(2,'0')}  •  ${this.difficulty.maxAlive} criaturas  •  ${(this.difficulty.spawnIntervalMs/1000).toFixed(1)} s`);
    if(this.time.now<this.combatSlowUntil)setChangedText(this.threatText,`${this.combatSlowLabel} • ${(Math.max(0,this.combatSlowUntil-this.time.now)/1000).toFixed(1)} s`);
    setChangedColor(this.threatText,this.time.now<this.coldUntil?'#b0ebff':this.time.now<this.combatSlowUntil?'#efca9b':'#e5c17c');
    const frostPhase=this.frost?.phase(this.time.now);
    setChangedText(this.dodgeText,frostPhase==='stun'?'GELO: PARALISADO!':frostPhase==='recuperando'?`GELO: RECUPERANDO MOVIMENTO · ${(this.frost.remaining(this.time.now)/1000).toFixed(1)} s`:
      this.dash.remaining(this.time.now)>0?`ESPAÇO: ESQUIVA · ${(this.dash.remaining(this.time.now)/1000).toFixed(1)} s de recarga`:'ESPAÇO: ESQUIVA · PRONTO');
    setChangedColor(this.dodgeText,frostPhase!=='livre'?'#b0e9fb':'#9acfd6');
    this.eraFill.setDisplaySize(Math.max(.01,(this.hudWidth-34)*Math.min(1,this.kills/SETTINGS.eraKillGoal)),4);
    const compact=this.scale.width<470;
    setChangedFontSize(this.stats,compact?10:12);
    setChangedFontSize(this.weaponText,compact?9:11);
    setChangedFontSize(this.inventoryText,compact?9:10);
    setChangedFontSize(this.threatText,compact?9:10);
    setChangedFontSize(this.dodgeText,compact?8:10);
    if(this.pilot){
      const cooldown=this.skillState.remaining(this.weapons.active,this.time.now);
      setChangedText(this.subEraText,`SUB-ERA ${this.subEra.number}/3 · ${this.subEra.title}`);
      setChangedColor(this.subEraText,'#'+this.subEra.accent.toString(16).padStart(6,'0'));
      setChangedText(this.skillText,cooldown>0?`F: ${WEAPON_SKILLS[this.weapons.active].name} · ${(cooldown/1000).toFixed(1)} s`:
        `F: ${WEAPON_SKILLS[this.weapons.active].name} · PRONTO`);
      setChangedFontSize(this.subEraText,compact?9:10);
      setChangedFontSize(this.skillText,compact?9:10);
      if(this.visualText)setChangedFontSize(this.visualText,compact?8:10);
    }
  }
  showMessage(message){
    if(this.message?.active)this.message.destroy();
    const m=this.add.text(0,0,message,{
      fontFamily:'Arial',fontSize:'13px',color:'#f0dfaa',backgroundColor:'#101b1b',
      padding:{x:14,y:9},align:'center',wordWrap:{width:Math.max(210,this.scale.width-32)}
    }).setOrigin(.5,0).setDepth(12000);
    this.message=m;
    this.fixToScreen(m,this.scale.width/2,this.messageScreenY());
    this.time.delayedCall(2600,()=>{
      if(m.active)m.destroy();
      if(this.message===m)this.message=null;
    });
  }

  update(_time,delta){
    if(!this.player||this.ended)return;
    this.elapsedMs+=delta;
    if(this.performanceVisible){
      this.performanceTime+=delta;this.performanceFrames++;
      if(this.performanceTime>=950){
        const fps=Math.round(1000*this.performanceFrames/this.performanceTime);
        this.performanceLabel.setText(`FPS ${fps} | Criaturas ${this.creatures.filter(c=>c.alive).length} | Projéteis ${this.projectiles.length} | Acertos ${this.totalHits}/${this.totalShots}`);
        this.performanceTime=0;this.performanceFrames=0;
      }
    }
    const dir={
      x:Number(this.keys.D.isDown||this.keys.RIGHT.isDown)-Number(this.keys.A.isDown||this.keys.LEFT.isDown),
      y:Number(this.keys.S.isDown||this.keys.DOWN.isDown)-Number(this.keys.W.isDown||this.keys.UP.isDown)
    };
    if(dir.x||dir.y)this.lastDirection={...dir};
    const oldX=this.player.x,oldY=this.player.y;
    if(this.time.now>=this.combatSlowUntil)this.combatSlowFactor=1;
    const moveFactor=Math.min(
      this.time.now<this.coldUntil?ICE_BOSS_CONFIG.slowMultiplier:1,
      this.frost.movementMultiplier(this.time.now),
      this.time.now<this.combatSlowUntil?this.combatSlowFactor:1
    );
    this.player.update(delta*moveFactor,dir,this.world.obstacles,this.map);
    const moved=Math.hypot(this.player.x-oldX,this.player.y-oldY)>1;
    this.playerIdleMs=moved?0:this.playerIdleMs+delta;
    this.weaponAura.setPosition(this.player.x+20,this.player.y-20).setDepth(this.player.y+340).setFillStyle(this.weapons.current.color,.95);
    this.creatures.forEach(c=>c.update(delta,this.player,this.navigation,this.creatures));
    if(this.pilot){this.updateRangedEnemies(delta);this.updateVolcanicWarnings();this.updateEnemyBolts(delta);}
    this.checkPlayerContact();
    this.updateAreaThreats(delta);
    if(this.ended)return;
    // Piscar comunica invulnerabilidade temporária sem impedir movimento ou disparos.
    this.player.sprite.setAlpha(this.survival.isInvulnerable(this.time.now)?(Math.floor(this.time.now/115)%2?.43:1):1);
    if(this.debugRoutes)this.renderRouteDebug();
    this.autoShoot();
    this.updateProjectiles(delta);
    this.collectWeaponPickups();
    this.collectFragments(delta);
    this.spawnTimer+=delta;
    if(!this.bossActive && this.spawnTimer>=this.difficulty.spawnIntervalMs){
      this.spawnTimer=0;
      if(this.creatures.filter(c=>c.alive).length<this.difficulty.maxAlive)
        this.spawnCreature(this.kills+this.spawnSequence);
    }
    this.updateHud();
    this.updateBossHud();
  }
  /** Atualiza a experiência-piloto sem tocar no terreno nem no estado das demais eras. */
  applyPilotStage(phase,announce=true){
    if(!this.pilot)return;
    this.subEra=phase;
    this.pilotStageChangeCount++;
    for(const c of this.creatures)if(c.alive&&!c.isBoss)c.enablePilotRole(phase);
    for(const obj of this.pilotDecoration)if(obj.active)obj.destroy();
    this.pilotDecoration=[];
    // Elementos ambientais visuais do mesmo mapa, sem criar obstáculos de colisão invisíveis.
    if(phase.number>1){
      const places=phase.number===2?[[7,6],[25,6],[9,21],[25,19]]:[[7,6],[25,6],[9,21],[25,19],[17,5],[16,24]];
      for(const [x,y] of places){
        const p=this.projection.toScreen(x,y);
        const deco=this.add.circle(p.x,p.y,phase.number===2?17:23,phase.accent,.15)
          .setStrokeStyle(2,phase.accent,.58).setDepth(p.y+18);
        this.pilotDecoration.push(deco);
      }
    }
    if(announce){
      this.makeImpact(this.player.x,this.player.y-20,phase.accent,43);
      this.showMessage(`SUB-ERA ${phase.number}/3 · ${phase.title}\n${phase.subtitle}`);
    }
    this.updateHud();
  }
  clearPilotThreats(){
    for(const warning of this.enemyWarnings)if(warning.line?.active)warning.line.destroy();
    for(const projectile of this.enemyBolts)if(projectile.sprite?.active)projectile.sprite.destroy();
    for(const hazard of this.volcanicWarnings)if(hazard.ring?.active)hazard.ring.destroy();
    this.enemyWarnings=[];this.enemyBolts=[];this.volcanicWarnings=[];
  }
  clearPilotObjects(){
    this.clearPilotThreats();
    for(const obj of this.pilotDecoration||[])if(obj.active)obj.destroy();
    this.pilotDecoration=[];
  }
  updateRangedEnemies(){
    if(this.bossActive||!this.subEra.hasRanged)return;
    const now=this.time.now;
    for(const c of this.creatures){
      if(!c.alive||c.tacticalRole!=='atirador'||now<(c.nextRangedAt||0)||now<(c.stunnedUntil||0))continue;
      const distance=Math.hypot(this.player.x-c.x,this.player.y-c.y);
      if(!rangedCanShoot({role:c.tacticalRole,distance,clear:this.navigation.lineClear(c.x,c.y,this.player.x,this.player.y),now,nextShot:c.nextRangedAt,phase:this.subEra}))continue;
      c.nextRangedAt=now+4200+(c.id%4)*380;
      const target={x:this.player.x,y:this.player.y-18};
      const x=c.x,y=c.y-28;
      const line=this.add.graphics().setDepth(Math.max(c.y,this.player.y)+280);
      line.lineStyle(2,0x91dffc,.65).lineBetween(x,y,target.x,target.y);
      this.enemyWarnings.push({source:c,from:{x,y},target,fireAt:now+880,line});
    }
    this.enemyWarnings=this.enemyWarnings.filter(w=>{
      if(now<w.fireAt)return true;
      if(w.line.active)w.line.destroy();
      if(w.source.alive&&!this.ended){
        const bullet=makeEnemyBolt({from:w.from,target:w.target,speed:275});
        bullet.sprite=this.add.circle(bullet.x,bullet.y,7,0x7bd9fd,.88).setStrokeStyle(2,0xd8f6ff)
          .setDepth(bullet.y+340);
        this.enemyBolts.push(bullet);
      }
      return false;
    });
  }
  updateEnemyBolts(delta){
    if(!this.enemyBolts.length)return;
    this.enemyBolts=this.enemyBolts.filter(b=>{
      const before={x:b.x,y:b.y};
      const moved=enemyBoltStep(b,delta);
      const dist=Math.hypot(moved.x-before.x,moved.y-before.y);
      b.traveled+=dist;b.x=moved.x;b.y=moved.y;
      const playerAim={x:this.player.x,y:this.player.y-18};
      const segment=Math.max(1,Math.ceil(dist/10));
      let contact=false;
      for(let i=0;i<=segment;i++){
        const t=i/segment;
        if(Math.hypot(before.x+(moved.x-before.x)*t-playerAim.x,before.y+(moved.y-before.y)*t-playerAim.y)<22){contact=true;break;}
      }
      const remove=contact||b.traveled>b.range+25||!this.navigation.isOpen(b.x,b.y+18);
      if(contact)this.damagePlayer({x:b.x,y:b.y},1);
      if(remove){b.sprite.destroy();return false;}
      b.sprite.setPosition(b.x,b.y).setDepth(b.y+340);
      return true;
    });
  }
  updateVolcanicWarnings(){
    if(!this.subEra.hazards||this.bossActive)return;
    const now=this.time.now;
    if(shouldLaunchVolcanicWarning({phase:this.subEra,now,nextAt:this.nextVolcanoAt,alive:this.volcanicWarnings.length})){
      const point=volcanicWarningPoint(this.player,this.pilotStageChangeCount+Math.floor(now/1000),
        (x,y)=>this.navigation.isOpen(x,y)&&this.navigation.lineClear(this.player.x,this.player.y,x,y));
      if(point){
        const ring=this.add.circle(point.x,point.y,44,0xff825e,.13)
          .setStrokeStyle(3,0xffbb7e,.9).setDepth(point.y+70);
        this.volcanicWarnings.push({...point,ring,fireAt:now+1550});
      }
      this.nextVolcanoAt=now+6200;
    }
    this.volcanicWarnings=this.volcanicWarnings.filter(h=>{
      if(now<h.fireAt){h.ring.setAlpha(.45+.45*(1-(h.fireAt-now)/1550));return true;}
      if(h.ring.active)h.ring.destroy();
      this.makeImpact(h.x,h.y,0xf98a66,28);
      if(Math.hypot(h.x-this.player.x,h.y-this.player.y)<39){
        this.damagePlayer(h,1);
        this.applyCombatSlow(.72,1100,'CINZAS QUENTES');
      }
      return false;
    });
  }
  activateWeaponSkill(){
    if(!this.pilot||this.ended||this.upgrading||!this.scene.isActive()||this.frost.phase(this.time.now)==='stun')return false;
    const id=this.weapons.active,now=this.time.now;
    if(!this.skillState.use(id,now))return false;
    const origin={x:this.player.x,y:this.player.y-18};
    const skill=WEAPON_SKILLS[id];
    this.showMessage(`HABILIDADE: ${skill.name}`);
    const strike=(c,damage,radius)=>{
      if(!c.alive||!inActiveRadius(origin,c,radius)||!this.navigation.lineClear(this.player.x,this.player.y,c.x,c.y))return;
      this.damageCreature(c,damage,WEAPONS[id].color,{special:true});
      if(!c.alive||c.isBoss)return;
      const d=Math.hypot(c.x-origin.x,c.y-origin.y)||1;
      const nx=c.x+(c.x-origin.x)/d*26,ny=c.y+(c.y-origin.y)/d*26;
      if(this.navigation.isOpen(nx,ny)){c.x=nx;c.y=ny;}
      c.stunnedUntil=Math.max(c.stunnedUntil||0,now+820);
    };
    if(id==='artefato'||id==='orbe'){
      this.makeImpact(origin.x,origin.y,WEAPONS[id].color,skill.radius/1.9);
      for(const c of [...this.creatures])strike(c,id==='orbe'?2:1,skill.radius);
    }else if(id==='leque'){
      for(const angle of radialAngles(10)){
        const spec=createSalvo({weaponId:'leque',tier:this.weapons.tier,power:this.power,from:origin,
          target:{x:origin.x+Math.cos(angle)*130,y:origin.y+Math.sin(angle)*130}})[1];
        spec.damage+=1;spec.special=true;
        this.spawnFriendlyProjectile(spec);
      }
      this.makeImpact(origin.x,origin.y,WEAPONS[id].color,24);
    }else{
      const target=closestTarget(origin,this.creatures,id==='lanca'?480:320);
      const end=target?{x:target.x,y:target.y-34}:{x:origin.x+this.lastDirection.x*150,y:origin.y+this.lastDirection.y*150};
      if(id==='lanca'){
        const spec=createSalvo({weaponId:'lanca',tier:this.weapons.tier,power:this.power,from:origin,target:end})[0];
        spec.range=355;spec.damage+=1;spec.maxHits=6;spec.special=true;
        this.spawnFriendlyProjectile(spec);
      }else{
        const shots=createSalvo({weaponId:'duplo',tier:this.weapons.tier,power:this.power,from:origin,target:end});
        for(const spec of shots){spec.damage+=1;spec.special=true;this.spawnFriendlyProjectile(spec);}
        for(const spec of shots){
          const angle=spec.angle+(spec.visualIndex===0?-.17:.17);
          const speed=Math.hypot(spec.vx,spec.vy);
          this.spawnFriendlyProjectile({...spec,angle,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed});
        }
      }
    }
    this.updateHud();return true;
  }
  applyFrostTrail(patch){
    if(this.ended||!this.frost.touch(patch.id,this.time.now))return;
    this.makeImpact(this.player.x,this.player.y-17,0xb6ecf3,20);
    this.showMessage('GELO: PARALISAÇÃO CURTA → LENTIDÃO → RECUPERAÇÃO');
  }
  activateDash(){
    if(this.ended||this.upgrading||!this.scene.isActive()||this.frost.phase(this.time.now)==='stun'||!this.dash.use(this.time.now))return false;
    let {x,y}=this.lastDirection;const length=Math.hypot(x,y)||1;x/=length;y/=length;
    let moved=0;
    for(let i=0;i<14;i++){
      const nx=this.player.x+x*DASH.distance/14,ny=this.player.y+y*DASH.distance/14;
      if(!this.navigation.isOpen(nx,ny)||!this.player.insideMap(nx,ny,this.map)||this.player.collides(nx,ny,this.world.obstacles))break;
      this.player.x=nx;this.player.y=ny;moved++;
    }
    this.player.sprite.setPosition(this.player.x,this.player.y);
    this.player.shadow.setPosition(this.player.x,this.player.y+12);
    this.survival.invulnerableUntil=Math.max(this.survival.invulnerableUntil,this.time.now+DASH.invulnerabilityMs);
    this.makeImpact(this.player.x,this.player.y-14,0xa8dfda,16);
    this.updateHud();
    return moved>0;
  }
  clearThreats(){
    for(const t of this.threats||[])if(t.ring?.active)t.ring.destroy();
    this.threats=[];
  }
  updateAreaThreats(_delta){
    const rules=threatForEra(this.eraIndex,this.difficulty.stage);
    if(!rules||this.bossActive||this.ended)return;
    const now=this.time.now;
    const hasArcher=this.creatures.some(c=>c.alive&&!c.isBoss&&c.id%3===2);
    if(now>=this.nextThreatAt&&(hasArcher||this.playerIdleMs>rules.idleTriggerMs)&&this.threats.length<2){
      const x=this.player.x,y=this.player.y;
      const ring=this.add.circle(x,y,rules.radius,this.era.accent,.11).setStrokeStyle(3,this.era.accent,.88).setDepth(y+25);
      this.threats.push({x,y,radius:rules.radius,fireAt:now+rules.warningMs,ring,createdAt:now});
      this.nextThreatAt=now+rules.intervalMs;
    }
    this.threats=this.threats.filter(t=>{
      if(now<t.fireAt){
        const progress=Math.max(0,Math.min(1,(now-t.createdAt)/(t.fireAt-t.createdAt)));
        t.ring.setScale(1-.27*progress).setAlpha(.5+.45*progress);
        return true;
      }
      if(t.ring?.active)t.ring.destroy();
      this.makeImpact(t.x,t.y,this.era.accent,20);
      if(threatHits(t,this.player,t.radius*.75))this.damagePlayer({x:t.x-20,y:t.y-12},1);
      return false;
    });
  }
  applyCombatSlow(multiplier,durationMs,label='MOVIMENTO REDUZIDO'){
    if(this.ended||this.survival.isInvulnerable(this.time.now))return false;
    if(!Number.isFinite(multiplier)||multiplier<=0||multiplier>=1||!Number.isFinite(durationMs)||durationMs<=0)return false;
    this.combatSlowUntil=Math.max(this.combatSlowUntil,this.time.now+durationMs);
    this.combatSlowFactor=Math.min(this.combatSlowFactor,multiplier);
    this.combatSlowLabel=label;
    return true;
  }
  applyCold(durationMs=ICE_BOSS_CONFIG.slowDurationMs){
    if(!this.ended)this.coldUntil=Math.max(this.coldUntil,this.time.now+durationMs);
  }
  spawnBossMinions(count=2){
    if(!this.bossActive||this.ended||this.eraIndex===0)return 0;
    let spawned=0;
    for(let i=0;i<count;i++){
      if(this.creatures.filter(c=>c.alive&&c.summoned).length>=3)break;
      const next=chooseSpawnPoint({navigation:this.navigation,projection:this.projection,
        player:this.player,sequence:this.spawnSequence++,minimumDistance:125});
      if(!next)continue;
      const id=this.spawnSequence*3; // Primeira espécie de cada era atua como reforço.
      const creature=new Creature(this,next.x,next.y,id,{
        era:this.era.id,speedMultiplier:this.difficulty.speedMultiplier,aggression:this.difficulty.aggression
      });
      creature.summoned=true;
      this.creatures.push(creature);spawned++;
    }
    return spawned;
  }
  checkPlayerContact(){
    if(this.survival.isInvulnerable(this.time.now))return;
    const attacker=this.creatures.find(c=>c.alive&&Math.hypot(c.x-this.player.x,c.y-this.player.y)<(c.contactRadius||SETTINGS.contactRadius));
    if(attacker)this.damagePlayer(attacker,1);
  }
  damagePlayer(attacker,damage=1){
    if(this.ended||this.survival.isInvulnerable(this.time.now))return false;
    const result=this.survival.takeHit(this.time.now,damage);
    if(!result.applied)return false;
    this.addFloatingNumber(this.player.x,this.player.y-68,`−${damage}`,'#ff9d8d');
    this.makeImpact(this.player.x,this.player.y-20,0xffab95,24);
    this.cameras.main.shake(120,.002);
    this.player.sprite.setTintFill(0xffb1a1);
    this.time.delayedCall(110,()=>{if(this.player?.sprite?.active)this.player.sprite.clearTint();});
    const dx=this.player.x-attacker.x,dy=this.player.y-attacker.y;
    const distance=Math.hypot(dx,dy)||1;
    const nx=this.player.x+dx/distance*23,ny=this.player.y+dy/distance*23;
    if(this.navigation.isOpen(nx,ny)&&this.player.insideMap(nx,ny,this.map)&&!this.player.collides(nx,ny,this.world.obstacles)){
      this.player.x=nx;this.player.y=ny;
      this.player.sprite.setPosition(nx,ny);
      this.player.shadow.setPosition(nx,ny+12);
    }
    this.updateHud();
    if(result.defeated)this.endRun();
    return true;
  }
  endRun(){
    if(this.ended)return;
    this.ended=true;
    this.player.sprite.setAlpha(1);
    this.scene.pause();
    this.scene.launch('GameOverScene',{
      kills:this.kills,totalKills:this.totalKills,era:this.era.name,level:this.level,seconds:Math.floor(this.elapsedMs/1000)
    });
  }
  addFloatingNumber(x,y,text,color){
    const label=this.add.text(x,y,text,{
      fontFamily:'Arial',fontSize:'20px',fontStyle:'bold',color,
      stroke:'#172920',strokeThickness:4
    }).setOrigin(.5).setDepth(y+1050);
    this.tweens.add({targets:label,y:y-36,alpha:0,duration:570,ease:'Sine.easeOut',onComplete:()=>label.destroy()});
  }
  makeImpact(x,y,color=0xb8f7d7,radius=12){
    const flash=this.add.circle(x,y,radius,color,.65).setDepth(y+900);
    const ring=this.add.circle(x,y,radius+5,color,0).setStrokeStyle(2,color,.9).setDepth(y+901);
    this.tweens.add({targets:flash,scale:2.2,alpha:0,duration:200,onComplete:()=>flash.destroy()});
    this.tweens.add({targets:ring,scale:2.1,alpha:0,duration:250,onComplete:()=>ring.destroy()});
  }
  renderRouteDebug(){
    this.routeGraphics.clear();
    if(!this.debugRoutes)return;
    const g=this.routeGraphics;g.lineStyle(2,0xffdc78,.78);
    this.creatures.filter(c=>c.alive).forEach(c=>{
      const points=c.path.slice(c.pathIndex);
      if(!points.length)return;
      g.beginPath();g.moveTo(c.x,c.y);
      points.forEach(point=>g.lineTo(point.x,point.y));g.strokePath();
      points.forEach(p=>{g.fillStyle(0xffdf8d,.85);g.fillCircle(p.x,p.y,4);});
    });
  }
  autoShoot(){
    const now=this.time.now;
    if(now-this.lastAttack<attackCooldown(this.weapons.active,this.weapons.tier,this.upgrades.levels.cadencia))return;
    const w=this.weapons.current;
    const range=w.range*this.upgrades.rangeMultiplier*(1+.12*(this.weapons.tier-1));
    // O alcance da arma é avaliado até à silhueta da criatura (não só aos pés).
    // Escolher o alvo mais próximo sem gerar arrays e ordenar a cada disparo.
    let target=null,nearest=Infinity;
    for(const candidate of this.creatures){
      if(!candidate.alive)continue;
      const aim=getAimPoint(candidate);
      const distance=Math.hypot(aim.x-this.player.x,aim.y-(this.player.y-18));
      if(distance<range+(candidate.isBoss?18:0)&&distance<nearest){target=candidate;nearest=distance;}
    }
    if(!target)return;
    this.lastAttack=now;
    const shots=createSalvo({weaponId:this.weapons.active,tier:this.weapons.tier,power:this.power,
      from:{x:this.player.x,y:this.player.y-18},target:getAimPoint(target)});
    for(const spec of shots)this.spawnFriendlyProjectile(spec);
  }
  spawnFriendlyProjectile(spec){
    const speed=Math.hypot(spec.vx,spec.vy)||1;
    const effectiveRange=spec.range*this.upgrades.rangeMultiplier;
    spec.life=effectiveRange/speed*1000;
    spec.remainingDistance=effectiveRange;
    let bolt;
    if(spec.type==='lanca')bolt=this.add.rectangle(spec.x,spec.y,29,8,spec.color).setStrokeStyle(2,0xfff7c2).setRotation(spec.angle);
    else if(spec.type==='orbe')bolt=this.add.circle(spec.x,spec.y,11,spec.color).setStrokeStyle(2,0xffedbd);
    else if(spec.type==='duplo')bolt=this.add.circle(spec.x,spec.y,6,spec.color).setStrokeStyle(2,0xd9f8ff);
    else bolt=this.add.star(spec.x,spec.y,4,3,spec.type==='leque'?10:9,spec.color).setStrokeStyle(1.5,0xf8f1ff);
    bolt.setDepth(spec.y+350);
    const glow=this.add.circle(spec.x,spec.y,spec.type==='orbe'?21:16,spec.color,.23).setDepth(spec.y+349);
    this.projectiles.push({...spec,bolt,glow,hitsRemaining:spec.maxHits,hitCreatures:new Set()});
    this.totalShots++;
  }
  updateProjectiles(delta){
    // Simular toda a duração do frame com pequenas etapas, em vez de mover
    // apenas 40 ms e descontar 55+ ms de vida quando o FPS cai.
    const frameMs=Math.min(Math.max(0,delta),120);
    this.projectiles=this.projectiles.filter(p=>{
      let remaining=frameMs,remove=false;
      while(remaining>0 && !remove){
        const stepMs=Math.min(remaining,24,p.life);
        if(stepMs<=0){remove=true;break;}
        remaining-=stepMs;
        const previous={x:p.x,y:p.y};
        const movement=advanceShot(p,stepMs);
        p.x=movement.x;p.y=movement.y;
        p.life=Math.max(0,p.life-stepMs);
        p.remainingDistance=Math.max(0,p.remainingDistance-movement.distance);
        // Colisão contínua com a silhueta, para não atravessar monstros entre frames.
        const target=this.creatures.find(c=>c.alive&&!p.hitCreatures.has(c)&&projectileHitsCreature(previous,p,p.hitRadius,c));
        if(target){
          if(p.splashRadius){
            this.makeImpact(p.x,p.y,p.color,p.splashRadius*.55);
            for(const creature of this.creatures){
              if(creature.alive&&splashHitsCreature(p,creature,p.splashRadius)){
                this.damageCreature(creature,p.damage,p.color,{special:Boolean(p.special)});p.hitCreatures.add(creature);
              }
            }
          }else{
            this.damageCreature(target,p.damage,p.color,{special:Boolean(p.special)});p.hitCreatures.add(target);
            this.makeImpact(p.x,p.y,p.color,p.type==='lanca'?18:11);
          }
          p.hitsRemaining--;
          if(p.hitsRemaining<=0)remove=true;
        }
        if(p.life<=0||p.remainingDistance<=0)remove=true;
      }
      if(remove){p.bolt.destroy();p.glow.destroy();return false;}
      p.bolt.setPosition(p.x,p.y).setDepth(p.y+350);
      if(p.type!=='lanca')p.bolt.rotation+=Math.min(frameMs,120)/1000*7;
      p.glow.setPosition(p.x,p.y).setDepth(p.y+349);
      return true;
    });
  }
  damageCreature(target,damage,color,{special=false}={}){
    if(!target.alive)return false;
    if(this.pilot&&!target.isBoss&&!canDamageTactical(target.tacticalRole,this.time.now,target.id,{special,stunned:this.time.now<(target.stunnedUntil||0)})){
      this.addFloatingNumber(target.x,target.y-62,'BLOQUEIO','#ffe1a6');
      this.makeImpact(target.x,target.y-39,0xf2c67f,13);
      return false;
    }
    if(special&&!target.isBoss)target.stunnedUntil=Math.max(target.stunnedUntil||0,this.time.now+420);
    this.totalHits++;
    target.damage(damage);
    if(target.isBoss){
      this.addFloatingNumber(target.x,target.y-115,String(damage),'#'+color.toString(16).padStart(6,'0'));
      this.updateBossHud();
      if(!target.alive)this.completeEra();
      return;
    }
    this.addFloatingNumber(target.x,target.y-58,String(damage),'#'+color.toString(16).padStart(6,'0'));
    if(!target.alive){
      if(target.summoned)return; // Apoio do chefe não gera recompensas nem adianta a era.
      this.kills++;this.totalKills++;
      if(this.pilot){
        const phase=subEraForKills(this.kills);
        if(phase.id!==this.subEra.id)this.applyPilotStage(phase,true);
      }
      const nextDifficulty=this.getDifficulty();
      if(nextDifficulty.stage!==this.difficulty.stage){
        this.difficulty=nextDifficulty;
        // As criaturas já presentes também se adaptam à nova pressão.
        for(const c of this.creatures){
          if(!c.alive)continue;
          c.speed=c.baseSpeed*nextDifficulty.speedMultiplier;
          c.aggression=nextDifficulty.aggression;
        }
        this.makeImpact(this.player.x,this.player.y-14,0xe9b875,35);
      }
      this.dropFragment(target.x,target.y);
      const reward=rewardForEraKills(this.eraIndex,this.kills);
      if(reward)this.spawnWeaponPickup(reward);
      if(this.kills>=SETTINGS.eraKillGoal&&!this.eraGoalAnnounced){
        this.eraGoalAnnounced=true;
        this.beginBossEncounter();
      }
    }
  }
  beginBossEncounter(){
    if(this.bossActive||this.ended)return;
    this.bossActive=true;
    this.clearThreats();
    if(this.pilot)this.clearPilotThreats();
    this.spawnTimer=0;
    // Encontro isolado: os monstros comuns deixam a arena sem pontuar abates.
    for(const c of this.creatures)if(c.alive)c.destroy();
    this.creatures=[];
    for(const p of this.projectiles){p.bolt.destroy();p.glow.destroy();}
    this.projectiles=[];
    const p=chooseSpawnPoint({navigation:this.navigation,projection:this.projection,
      player:this.player,sequence:this.spawnSequence+31,minimumDistance:255});
    const point=p||this.navigation.nearestOpenPoint(this.player.x+270,this.player.y-130);
    if(!point){
      // Evita encontro impossível se o mapa não tiver posição acessível.
      this.bossActive=false;this.showMessage('Não foi possível posicionar o chefe.');return;
    }
    this.boss=this.eraIndex>=5?new ModernBoss(this,point.x,point.y,this.era.id):this.eraIndex>=2?new CivilizationBoss(this,point.x,point.y,this.era.id):this.eraIndex===1?new PleistoceneBoss(this,point.x,point.y):new CretaceousBoss(this,point.x,point.y);
    this.creatures.push(this.boss);
    this.showMessage(`100 ELIMINAÇÕES! ${this.eraIndex>=5?MODERN_BOSSES[this.era.id].name:this.eraIndex>=2?CIVILIZATION_BOSSES[this.era.id].name:this.eraIndex===1?ICE_BOSS_CONFIG.name:BOSS_CONFIG.name} DESPERTOU!`);
    this.makeImpact(point.x,point.y-35,this.eraIndex===1?0xa4e2f6:this.era.accent,100);
    this.cameras.main.shake(240,.003);
    this.updateBossHud();
  }
  completeEra(){
    if(this.ended)return;
    this.ended=true;
    this.bossActive=false;
    this.bossHud.setVisible(false);
    this.scene.pause();
    const progress=snapshotRun(this);
    this.scene.launch(isFinalEra(this.eraIndex)?'FinalVictoryScene':'EraCompleteScene',{
      eraIndex:this.eraIndex,kills:this.kills,totalKills:this.totalKills,level:this.level,
      seconds:Math.floor(this.elapsedMs/1000),
      progress:this.eraIndex>=1?prepareNextEraProgress(progress,this.survival.maxHealth,this.eraIndex+2):progress
    });
  }
  spawnWeaponPickup(reward){
    // Aparecer numa área navegável e com caminho direto até o protagonista.
    const candidates=[];
    for(const radius of [110,145,90,55])for(let step=0;step<16;step++){
      const num=Number(String(reward.milestone).replace(/\D/g,''));
      const angle=step*Math.PI/8+(num%30)/30;
      const x=this.player.x+Math.cos(angle)*radius,y=this.player.y+Math.sin(angle)*radius;
      if(this.navigation.isOpen(x,y)&&this.navigation.lineClear(this.player.x,this.player.y,x,y))candidates.push({x,y});
    }
    const numericMilestone=Number(String(reward.milestone).replace(/\D/g,''));
    const p=candidates[numericMilestone%candidates.length]||{x:this.player.x,y:this.player.y};
    const color=WEAPONS[reward.id].color;
    const visual=createRelicVisual(this,p.x,p.y,color,`${reward.kind==='nova'?'NOVA ARMA':'EVOLUÇÃO'}\n${WEAPONS[reward.id].label} Nv.${reward.tier}`);
    this.weaponPickups.push({x:p.x,y:p.y,reward,visual});
    this.showMessage(`Relíquia encontrada! Apanhe ${WEAPONS[reward.id].label}.`);
  }
  collectWeaponPickups(){
    this.weaponPickups=this.weaponPickups.filter(item=>{
      if(Math.hypot(item.x-this.player.x,item.y-this.player.y)>42)return true;
      if(this.weapons.collect(item.reward)){
        this.lastAttack=-Infinity;
        this.makeImpact(item.x,item.y,WEAPONS[item.reward.id].color,31);
        this.showMessage(`${WEAPONS[item.reward.id].label} Nv.${this.weapons.tier} equipada! Q/E troca a arma.`);
      }
      item.visual.destroy();
      return false;
    });
  }
  applyUpgrade(id){
    if(!this.upgrades.apply(id))return false;
    if(id==='velocidade')this.player.speed+=26;
    if(id==='cura'){
      const healed=this.survival.heal(2);
      if(healed)this.addFloatingNumber(this.player.x,this.player.y-76,`+${healed}`,'#92f2b2');
      this.creatures.forEach(c=>{
        if(!c.alive)return;
        const dx=c.x-this.player.x,dy=c.y-this.player.y,d=Math.hypot(dx,dy)||1;
        const nx=c.x+dx/d*65,ny=c.y+dy/d*65;
        if(this.navigation.isOpen(nx,ny)&&this.navigation.lineClear(c.x,c.y,nx,ny)){
          c.x=nx;c.y=ny;c.sprite.setPosition(nx,ny);c.shadow.setPosition(nx,ny+10);
        }
      });
    }
    this.power=this.upgrades.damagePower;
    this.level++;
    this.updateHud();
    return true;
  }
  dropFragment(x,y){
    const sprite=this.add.star(x,y-8,4,5,11,0xf1d58f).setStrokeStyle(1,0xffedb2).setDepth(y+250);
    const glow=this.add.circle(x,y-8,15,0xf4d894,.15).setDepth(y+249);
    this.fragments.push({x,y,sprite,glow,age:0});
  }
  collectFragments(delta=16){
    if(this.upgrading)return;
    const radius=magnetRadius(this.upgrades.pickupRadius);
    this.fragments=this.fragments.filter(f=>{
      if(this.upgrading)return true;
      if(!f.sprite.active)return false;
      f.age+=Math.min(delta,40);
      const pull=advanceFragment(f,this.player,delta,radius);
      f.x=pull.x;f.y=pull.y;
      const bob=Math.sin(f.age/165)*4;
      f.sprite.setPosition(f.x,f.y-8+bob).setDepth(f.y+250).setRotation(f.age/1100);
      f.glow.setPosition(f.x,f.y-8+bob).setDepth(f.y+249);
      f.glow.setAlpha(pull.attracted?.28:.14);
      if(pull.collected){
        f.sprite.destroy();f.glow.destroy();this.fragmentCount++;
        if(this.fragmentCount>=SETTINGS.fragmentGoal)this.openUpgrade();
        return false;
      }
      return true;
    });
  }
  openUpgrade(){
    if(this.upgrading||this.ended)return;
    this.upgrading=true;
    this.fragmentCount=0;
    this.scene.pause();
    this.scene.launch('UpgradeScene',{level:this.level,choices:this.upgrades.choices({health:this.survival.health,maxHealth:this.survival.maxHealth})});
  }
}

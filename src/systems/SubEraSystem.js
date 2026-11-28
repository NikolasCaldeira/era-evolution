/** Regras de progressão do piloto Gameplay 2.0. Não altera a campanha estável. */
export const CRETACEO_SUBERAS=Object.freeze([
  Object.freeze({id:'floresta',number:1,start:0,end:29,title:'FLORESTA PRIMORDIAL',subtitle:'Aprende a deslocar-te e a usar o arsenal.',accent:0xadd6a2,hasRanged:false,hasGuard:false,hazards:false}),
  Object.freeze({id:'ninhos',number:2,start:30,end:69,title:'TERRITÓRIO DOS CAÇADORES',subtitle:'Predadores à distância e guardas de carapaça.',accent:0xf2cb83,hasRanged:true,hasGuard:true,hazards:false}),
  Object.freeze({id:'vulcao',number:3,start:70,end:99,title:'ECLIPSE VULCÂNICO',subtitle:'Evita a lava e aproveita as janelas de ataque.',accent:0xf39b7f,hasRanged:true,hasGuard:true,hazards:true})
]);
export function subEraForKills(kills=0){
  const count=Math.max(0,Math.floor(Number.isFinite(kills)?kills:0));
  return CRETACEO_SUBERAS[count>=70?2:count>=30?1:0];
}
export function isSubEraTransition(previousKills,nextKills){
  return subEraForKills(previousKills).id!==subEraForKills(nextKills).id;
}
export function progressWithinSubEra(kills){
  const phase=subEraForKills(kills);
  return Math.max(0,Math.min(1,(Math.min(100,kills)-phase.start)/(Math.min(100,phase.end+1)-phase.start)));
}
export function shouldLaunchVolcanicWarning({phase,now,nextAt,alive,maximum=2}){
  return Boolean(phase?.hazards && Number.isFinite(now) && now>=nextAt && alive<maximum);
}
/** Escolhe uma área próxima mas não exatamente debaixo do jogador. */
export function volcanicWarningPoint(player,sequence,open){
  for(let i=0;i<12;i++){
    const angle=(sequence*2.27+i*.58);
    const distance=57+(i%4)*29;
    const x=player.x+Math.cos(angle)*distance,y=player.y+Math.sin(angle)*distance;
    if(open(x,y))return {x,y};
  }
  return null;
}

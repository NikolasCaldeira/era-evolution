/** Adversários do piloto: pressão com resposta possível, sem invulnerabilidade permanente. */
export const TACTICAL_ROLES=Object.freeze(['perseguidor','guardiao','atirador']);
export function tacticalRole(id,phase){
  if(!phase||phase.number<2)return 'perseguidor';
  return TACTICAL_ROLES[Math.abs(Math.floor(id))%3];
}
/** Uma carapaça bloqueia tiros comuns em janela anunciada; nunca bloqueia habilidade ativa. */
export function guardingAt(now,id=0){
  const duration=3000;
  const at=((now+Math.abs(id)*197)%duration+duration)%duration;
  return at<960;
}
export function canDamageTactical(role,now,id,{special=false,stunned=false}={}){
  return special||stunned||role!=='guardiao'||!guardingAt(now,id);
}
export function rangedCanShoot({role,distance,clear,now,nextShot,phase}){
  return role==='atirador'&&phase?.hasRanged&&distance>=70&&distance<=310&&clear&&now>=nextShot;
}
export function enemyBoltStep(projectile,delta){
  const seconds=Math.max(0,Math.min(delta,100))/1000;
  return {x:projectile.x+projectile.vx*seconds,y:projectile.y+projectile.vy*seconds};
}
export function makeEnemyBolt({from,target,speed=255}){
  const dx=target.x-from.x,dy=target.y-from.y,d=Math.hypot(dx,dy)||1;
  return {x:from.x,y:from.y,vx:dx/d*speed,vy:dy/d*speed,range:Math.max(80,d+24),traveled:0};
}

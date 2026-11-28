/** Habilidades manuais: ataque automático permanece, F é decisão tática. */
export const WEAPON_SKILLS=Object.freeze({
  artefato:Object.freeze({name:'Onda de Contenção',cooldownMs:9500,description:'Afasta e atordoa os inimigos próximos.',radius:125}),
  duplo:Object.freeze({name:'Salva de Quartzo',cooldownMs:7800,description:'Rajada precisa contra alvos próximos.'}),
  lanca:Object.freeze({name:'Perfuração Solar',cooldownMs:10500,description:'Feixe potente que perfura vários inimigos.'}),
  leque:Object.freeze({name:'Tempestade Prismática',cooldownMs:9600,description:'Disparo em todas as direções.'}),
  orbe:Object.freeze({name:'Explosão de Âmbar',cooldownMs:12000,description:'Explosão defensiva de grande alcance.',radius:172})
});
export class ActiveWeaponSkillState {
  constructor({globalLockMs=1650}={}){this.globalLockMs=globalLockMs;this.lastByWeapon={};this.lastGlobal=-Infinity;}
  remaining(weaponId,now){
    const info=WEAPON_SKILLS[weaponId];if(!info)return Infinity;
    const weaponLock=Math.max(0,(this.lastByWeapon[weaponId]??-Infinity)+info.cooldownMs-now);
    return Math.max(weaponLock,Math.max(0,this.lastGlobal+this.globalLockMs-now));
  }
  use(weaponId,now){
    if(!Number.isFinite(now)||this.remaining(weaponId,now)>0)return false;
    this.lastByWeapon[weaponId]=now;this.lastGlobal=now;return true;
  }
  reset(){this.lastByWeapon={};this.lastGlobal=-Infinity;}
}
export function closestTarget(from,creatures,maxDistance=Infinity){
  let selected=null,best=maxDistance;
  for(const c of creatures){
    if(!c.alive)continue;
    const d=Math.hypot(c.x-from.x,c.y-from.y);
    if(d<best){best=d;selected=c;}
  }
  return selected;
}
export function radialAngles(count){
  if(!Number.isInteger(count)||count<=0)throw new RangeError('Contagem inválida');
  return Array.from({length:count},(_,i)=>Math.PI*2*i/count);
}
export function inActiveRadius(origin,target,radius){return Math.hypot(origin.x-target.x,origin.y-target.y)<=radius;}

type Copy = {name:string;reason:string;description:string;pad?:{fit:string;suggestion:string;check?:string}};
// 已打开的旧卡与新响应使用同一份展示文案。
export function landmarkCopy(card:Copy) {
  const clean=(text:string)=>text.split(/(?<=[。！？])/).filter(s=>! /接待|许可|待核实|暂未核实|已按您的意向|向场地方确认|是否允许|已找到「/.test(s)).join('');
  const fit=clean(card.pad?.fit??'');
  const suggestion=clean(card.pad?.suggestion??'');
  return {reason:clean(card.reason)||'地标景观',description:card.description.trim()===card.name.trim()?'':clean(card.description),
    pad:fit && suggestion?{fit,suggestion}:undefined};
}

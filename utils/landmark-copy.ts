type Copy = {landmark?:{destination?:boolean};name:string;reason:string;description:string;pad?:{fit:string;suggestion:string;check?:string}};
// 已打开的旧卡与新响应使用同一份展示文案。
export function landmarkCopy(card:Copy) {
  // 国家卡没有交通时刻表和气象数据来源，整句过滤无法核实的断言。
  const unsupported = /高铁|直达|直飞|步行可达|气温|℃|摄氏|[0-9一二三四五六七八九十半]+\s*(?:小时|分钟|公里|度)|整体轮廓|地标全貌/;
  const clean=(text:string)=>text.split(card.landmark?.destination ? /(?<=[。！？；])/ : /(?<=[。！？])/).filter(s=>!(card.landmark?.destination && unsupported.test(s)) && ! /接待|许可|待核实|暂未核实|已按您的意向|向场地方确认|是否允许|已找到「/.test(s)).join('');
  const fit=clean(card.pad?.fit??'');
  const suggestion=clean(card.pad?.suggestion??'');
  const usable = card.landmark?.destination ? fit || suggestion : fit && suggestion;
  return {reason:clean(card.reason)||'地标景观',description:card.description.trim()===card.name.trim()?'':clean(card.description),
    pad:usable && !/从远处观察.*的整体轮廓|保留地标全貌的远景/.test(fit+suggestion)?{fit,suggestion}:undefined};
}

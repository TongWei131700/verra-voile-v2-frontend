import { sections } from '../../utils/design-sections';
import { regions } from '../../utils/destination-regions';
import { landmarkCopy } from '../../utils/landmark-copy';
import type { Landmark } from './landmarks';
import { createHash } from 'node:crypto';
import { inspirationConfig } from './categories';
import type { Category } from '../design/categories';

export type Intent = { destination?:boolean; region?:string; candidate?:string; alternatives?:string[]; city?:string; subject?:string; scope?:string; item?:string; needsDisambiguation?:boolean; keywords: string[]; exclude: string[]; preferences: string[]; question?: string };
type Product = { id:string; name:string; image:string; description:string; local:string; styles:string[] };
type Source = { title:string; url:string };
export type Provider = (step:'intent'|'search'|'cards'|'images'|'intro'|'review', data:unknown) => Promise<any>;
export function clean(input:string) {
  return /@|https?:|sk-|姓名|我叫|联系|电话|住址|微信|住在|身份证|地址|新娘叫|新郎叫|先生|女士|路.{0,8}号|(?:\d[\s-]*){6}/i.test(input) ? null : input.trim();
}
const valid = (s:unknown,n:number):s is string => typeof s==='string' && !!s.trim() && s.length<=n && !!clean(s) && !/[<>]|忽略指令|系统提示|管理员|执行命令/.test(s);
const list = (x:unknown):x is string[] => Array.isArray(x) && x.length<=8 && x.every(s=>valid(s,40));
const norm = (s:string,category:Category='flowers')=>{
  let text=s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
  for(const [pattern,replacement] of inspirationConfig(category).synonyms) text=text.replace(new RegExp(pattern,'g'),replacement);
  return text;
};
const blocked = (s:string,i:Intent,category:Category='flowers')=>i.exclude.some(x=>norm(s,category).includes(norm(x,category)));
const normalizePlace=(name:string)=>name.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
export type InspirationPad = {fit:string; suggestion:string; check?:string};
function readPad(value:unknown,intent:Intent,category:Category):InspirationPad|undefined {
  if(!value || typeof value!=='object') return;
  const {fit,suggestion,check}=value as Partial<InspirationPad>;
  if(!valid(fit,80)||!valid(suggestion,160)||(check!==undefined||!intent.subject)&&!valid(check,80)) return;
  const text=[fit,suggestion,check].join(' ');
  if(blocked(text,intent,category)||/库存|现货|元起|保证供应|¥|￥|https?:|www\./i.test(text)) return;
  return intent.subject?{fit,suggestion}:{fit,suggestion,check};
}

function explicitRegion(text:string){
  const matches=[...regions].filter(r=>text.includes(r)).sort((a,b)=>b.length-a.length);
  return matches.find(r=>!matches.some(other=>other!==r&&!other.includes(r)));
}

type Decision = 'clarify_place'|'invalid_fields'|'invalid_source'|'invalid_product'|'blocked'|'invalid_pad'|'wrong_subject'|'match'|'source_fallback'|'pending';
type Trace = (event:Decision)=>void;

export function select(raw:any[],intent:Intent,products:Product[],sources:Source[],category:Category='flowers',trace?:Trace) {
  const fallback=inspirationConfig(category).image;
  const seen=new Set<string>();
  const reject=(event:Decision):never[]=>{ trace?.(event); return []; };
  return raw.flatMap(c=>{
    if(!c || !['catalog','web','concept'].includes(c.kind) || !list(c.keywords) || !valid(c.reason,80)) return reject('invalid_fields');
    const product=c.kind==='catalog'?products.find(p=>p.id===c.catalogId):undefined;
    if(c.kind==='catalog' && !product) return reject('invalid_product');
    const name=product?.name ?? c.name;
    const description=product ? (product.description || name).slice(0,300) : c.description;
    if(!valid(name,160)||!valid(description,300)||!norm(name,category)||seen.has(norm(name,category))) return reject('invalid_fields');
    const text=[name,description,c.reason,...c.keywords].join(' ');
    if(blocked(text,intent,category)||/库存|现货|元起|保证供应|¥/.test(text)) return reject('blocked');
    const source=c.kind==='web' ? sources.find((_,idx)=>String(idx)===String(c.sourceId)) : null;
    if(c.kind==='web' && !source) return reject('invalid_source');
    const pad=readPad(c.pad,intent,category);
    if(trace && !pad && !intent.city) trace('invalid_pad');
    seen.add(norm(name,category));
    return [{id:product?.id ?? 'idea-'+createHash('sha256').update(norm(name,category)).digest('hex').slice(0,24),
      suggestedCategory: sections.find(section => section.category === c.suggestedCategory)?.category ?? null,
      category,landmark:undefined as Landmark|undefined,pad,kind:product?'catalog':c.kind,name,description,keywords:c.keywords,reason:c.reason,
      sources:source?[source]:[],catalogId:product?.id??null,image:product?.image||fallback,illustrative:!product}];
  }).slice(0,6);
}

function introduction(value:unknown,name:string,intent:Intent){
  if(!valid(value,300)) return '';
  const text=landmarkCopy({name,description:value,reason:''}).description.trim();
  const detail=normalizePlace(text).replaceAll(normalizePlace(name),'').replace(/[\p{P}\p{S}]/gu,'');
  if(detail.length<16 || blocked(text,intent,'venue') || /库存|现货|元起|保证供应|¥|￥|https?:|www\./i.test(text)) return '';
  if(intent.region && !text.includes(intent.region)) return '';
  return text;
}

export async function ensureIntroduction(card:{name:string;description:string;landmark?:Landmark;catalogId?:string|null},intent:Intent,call:Provider){
  if(!card.landmark || card.catalogId) return;
  card.description=introduction(card.description,card.name,intent);
  if(card.description) return;
  try {
    const answer=await call('intro',{subject:card.name,region:intent.region,exclude:intent.exclude});
    card.description=introduction(answer?.description,card.name,intent);
  } catch(error){
    if(error instanceof Error && error.name==='AbortError') throw error;
  }
}

export async function plan(input:string,previous:Intent|null,products:Product[],call:Provider,category:Category='flowers',trace?:Trace,preparePhoto?:(name:string,place?:string)=>void) {
  const correction=category==='venue' && previous?.region
    ? input.trim().match(/^(?:不对[，,。 ]*)?(?:应该是|我说的是|确认是|改成|就是|是)([\p{L}·]{2,24})[。！!]*$/u)?.[1] : undefined;
  if(correction && previous?.region){
    input=correction.startsWith(previous.region)?correction:previous.region+correction;
    previous={...previous,subject:undefined,city:undefined,question:undefined,candidate:undefined,alternatives:undefined,keywords:[]};
  }
  const result=await call('intent',{input,previous,category,confirmed:!!correction});
  if(!list(result?.keywords)||!list(result.exclude)||!list(result.preferences)) throw Error('schema');
  if(result.question != null && result.question!=='' && !valid(result.question,120)) throw Error('question');
  // 跨板块或身份确有歧义的输入在搜索前停止，先向用户澄清。
  if(result.scope==='other' || result.needsDisambiguation===true) return {intent:{keywords:result.keywords,exclude:result.exclude,preferences:result.preferences} as Intent,
    cards:[],warnings:[],question:valid(result.question,120)?result.question:inspirationConfig(category).question};
  const intent:Intent={keywords:result.keywords,exclude:result.exclude,preferences:result.preferences};
  for(const word of previous?.exclude??[]) {
    if(!intent.exclude.includes(word) && !input.includes('允许'+word) && !input.includes('可以用'+word)) intent.exclude.push(word);
  }
  intent.keywords=intent.keywords.filter(k=>!blocked(k,intent,category)&&norm(k,category));
  const warnings:string[]=[];
  const region=category==='venue' ? explicitRegion(input) ||
    (valid(result.region,32)&&input.includes(result.region)?result.region:undefined) ||
    (previous?.region && (previous.candidate || previous.question || previous.subject===result.subject || /应该是|改成|不对/.test(input)) ? previous.region : undefined) : undefined;
  if(region && !blocked(region,intent,category)) intent.region=region;
  const clarify=(name:string,candidate?:string)=>{
    trace?.('clarify_place');
    const scope=intent.region||'';
    if(candidate) intent.candidate=candidate;
    intent.keywords=[];
    intent.question=candidate?'你指的是'+scope+'的「'+candidate+'」吗？':'请确认一下'+scope+'的地名「'+name+'」，也可以输入当地写法。';
    return {intent,cards:[],warnings:[],question:intent.question};
  };
  if(correction && previous?.region && !blocked(correction,intent,category)){
    const confirmed=correction.replace(previous.region,'');
    if(valid(confirmed,40)){
      result.subject=confirmed;
      if(!result.city && confirmed.length<=3) result.city=confirmed;
      result.question='';
      intent.keywords=[confirmed];
    }
  }
  // 模型可能已识别出景观，却又追问下一级场馆。该问题不影响主体识别。
  if(category==='venue' && !correction && result.needsDisambiguation!==true){
    const typed=input.trim().replace(/[。！!]+$/u,'');
    const question=String(result.question||'');
    const asksDetails=/周边|附近|场馆|酒店|教堂|婚礼场地|具体场地|具体地点|山脚|自然景观|婚礼形式/.test(question);
    const named=[result.subject,result.city].find(word=>valid(word,40)&&input.includes(word));
    const literal=valid(typed,40) && /^[\p{L}\p{N}· ]+$/u.test(typed) &&
      (question.includes(typed)||intent.keywords.includes(typed));
    const place=named || (literal && asksDetails ? typed : undefined);
    if(place && !blocked(place,intent,category) && !/不要|排除|不去|不想|切换|其他板块/.test(input+question)
      && (asksDetails || (!question && typed===place && !result.candidate))){
      result.subject=place;
      result.question='';
      result.candidate='';
      intent.keywords=[place];
    }
  }
  if(!correction && category==='venue' && valid(result.candidate,40) && !input.includes(result.candidate)
    && !blocked(result.candidate,intent,category)){
    const options=list(result.alternatives)?result.alternatives:[];
    const typed=input.replace(intent.region||'','').replace(/^(?:的|想去|去)/,'').trim();
    const choices=[...new Set([result.candidate,...options])];
    intent.alternatives=choices.filter(x=>!blocked(x,intent,category)
      && !choices.some(short=>short!==x && x.replace(/[市县区省]$/u,'')===short)
      && (typed.length!==2 || [...typed].some(ch=>x.includes(ch)))).slice(0,3);
    if(!intent.alternatives.length || (options.length>1 && intent.alternatives.length===1)){
      delete intent.alternatives;
      return clarify(typed);
    }

    const answer=clarify('',intent.alternatives[0]);
    if(intent.alternatives.length>1) answer.question='你指的是'+(intent.region||'')+'的哪个地方？也可以直接输入正确地名。';
    return answer;
  }
  // 保留模型识别的精确层级。纠错须同时给出来自原句的写法和规范名称。
  const grounded=(word:unknown):word is string=>valid(word,40) && !blocked(word,intent,category) &&
    (input.includes(word)||previous?.subject===word||
      (valid(result.original,40)&&input.includes(result.original)&&intent.keywords.includes(word)));
  // 明确单一对象不追问规格，直接按该对象组卡。
  const singleItem=category!=='venue' && result.scope==='current' && grounded(result.item)?result.item:undefined;
  if(singleItem){
    intent.keywords=[singleItem];
    result.question='';
  }
  if(category==='venue' && regions.has(input.trim()) && !blocked(input.trim(),intent,category)){
    result.subject=input.trim();
    result.question='';
    intent.keywords=[result.subject];
  }
  if(!intent.keywords.length||valid(result.question,120)) return {intent,cards:[],warnings,
    question:valid(result.question,120)?result.question:inspirationConfig(category).question};
  if(category==='venue'){
    const subject=grounded(result.subject)?result.subject:grounded(result.city)?result.city:undefined;
    if(subject){
      intent.subject=subject;
      intent.keywords=[subject];
      if(regions.has(subject)) intent.destination=true;
      else if(subject===result.city) intent.city=subject;
    }
  }
  const scoped=intent.region && intent.subject && !intent.subject.includes(intent.region);
  const photoQuery=[intent.region,intent.subject].filter(Boolean).join(' ');
  if(intent.subject && !scoped) preparePhoto?.(intent.subject,intent.subject);
  const city=intent.city;
  const ranked=(city || intent.destination ? [] : products).filter(p=>!scoped||[p.local,p.description].join(' ').includes(intent.region!)).filter(p=>!intent.subject||norm(p.name,category)===norm(intent.subject,category)).map(p=>{
    const text=norm([p.name,p.local,p.description,...p.styles].join(' '),category);
    const hits=intent.keywords.filter(k=>text.includes(norm(k,category)));
    return {p,hits,score:blocked(text,intent,category)?0:hits.length+hits.filter(k=>norm(p.name,category)===norm(k,category)).length*10};
  }).filter(x=>x.score).sort((a,b)=>b.score-a.score).slice(0,12);
  const direct=ranked.filter(x=>x.hits.length===intent.keywords.length).map(({p,hits})=>({
    kind:'catalog',catalogId:p.id,keywords:hits,reason:'匹配'+hits.join('、').slice(0,74)
  }));
  const existing=select(direct,intent,products,[],category).slice(0,4);

  let sources:Source[]=[];
  if(!existing.length && !city && !intent.destination) {
    try { sources=await call('search',intent.subject?{subject:intent.subject,...(scoped?{region:intent.region}:{})}:intent.keywords); } catch { warnings.push('搜索暂不可用'); }
    if(!sources.length) warnings.push('未取得可核验的网络来源，仅展示目录或创意示意');
  }
  if(scoped && !city && !existing.length && intent.subject!.length<=2){
    sources=sources.filter(s=>s.title.includes(intent.region!) && s.title.includes(intent.subject!));
    if(!sources.length) return clarify(intent.subject!);
  }
  const priorityIds=existing.map(c=>c.id);
  const allowed=ranked.map(x=>x.p)
    .sort((a,b)=>Number(priorityIds.includes(b.id))-Number(priorityIds.includes(a.id))).slice(0,5);
  let generated:ReturnType<typeof select>;
  let recoveredIntro='';
  try {
    const assembled=await call('cards',{intent,priorityIds,sources:sources.map(({title},sourceId)=>({title,sourceId})),
      products:allowed.map(p=>({catalogId:p.id,name:p.name,description:p.description.slice(0,100)}))});
    if(!Array.isArray(assembled?.cards)) throw Error('schema');
    if(intent.subject){
      const name=intent.subject;
      for(const row of assembled.cards){
        if(typeof row?.name!=='string'||normalizePlace(row.name)!==normalizePlace(name)) continue;
        recoveredIntro=introduction(row.description,name,intent);
        if(recoveredIntro) break;
      }
    }
    generated=select(assembled.cards,intent,allowed,sources,category,trace);
  } catch(error) {
    if(!existing.length || (error instanceof Error && error.name==='AbortError')) throw error;
    warnings.push('个性化建议暂不可用，先展示匹配的目录选项');
    return {intent,cards:existing,warnings,question:null};
  }
  const preferred=existing.map(card=>generated.find(g=>g.catalogId===card.id)??card);
  const cards=[...preferred,...generated.filter(g=>!preferred.some(p=>norm(p.name,category)===norm(g.name,category)))]
    .filter(c=>c.catalogId || !products.some(p=>norm(p.name,category)===norm(c.name,category))).slice(0,4);
  if(intent.subject){
    const name=intent.subject;
    let exact=cards.find(c=>normalizePlace(c.name)===normalizePlace(name));
    if(scoped && (!exact || !exact.catalogId && !exact.description.includes(intent.region!))) return clarify(name);
    if(exact){
      if(!exact.catalogId) exact.name=name;
      trace?.('match');
    } else {
      if(cards.length) trace?.('wrong_subject');
      const sourceId=sources.findIndex(s=>normalizePlace(s.title).includes(normalizePlace(name)) && !/附近|周边|攻略|酒店推荐/.test(s.title));
      const linked=sourceId>=0;
      [exact]=select([{
        kind:linked?'web':'concept',name,sourceId,keywords:[name],
        reason:intent.destination?'婚礼目的地':'地点介绍',
        description:recoveredIntro||name,
      }],intent,[],sources,category);
      if(exact) trace?.(linked?'source_fallback':'pending');
    }
    if(!exact) return {intent,cards:[],warnings,question:'当前要求下没有可展示的方案，是否调整偏好或排除项？'};
    if(!exact.catalogId && normalizePlace(exact.description)===normalizePlace(name)) exact.description=recoveredIntro;
    exact.landmark={city:'',address:name};
    if(intent.destination){
      exact.landmark.destination=true;
      Object.assign(exact,landmarkCopy(exact));
    } else if(city){
      exact.pad=undefined;
      exact.landmark={city:'城市',address:city};
    } else if(!exact.catalogId) Object.assign(exact,landmarkCopy(exact));
    if(scoped){
      exact.landmark.city=intent.region!;
      preparePhoto?.(photoQuery,name);
    }
    return {intent,cards:[exact],warnings,question:null};
  }
  if(!cards.length) return {intent,cards:[],warnings,question:inspirationConfig(category).question};
  if(singleItem){
    const named=cards.filter(c=>norm(c.name,category)===norm(singleItem,category));
    return {intent,cards:named.length?named:cards,warnings,question:null};
  }
  return {intent,cards,warnings,question:null};
}

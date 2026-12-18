import { configurationFields, venueFields } from '../../utils/ota-admin-fields.ts';

const str = { type: 'string' }, int = { type: 'integer' }, bool = { type: 'boolean' };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required });
const array = items => ({ type: 'array', items });
const nullable = schema => ({ anyOf: [schema, { type: 'null' }] });
const ref = name => ({ $ref: '#/components/schemas/' + name });
const json = (schema, example) => ({ 'application/json': { schema, example } });
const response = (description, schema, example) => ({ description, content: json(schema, example) });
const body = (schema, example) => ({ required: true, content: json(schema, example) });
const cookie = name => ({ type: 'apiKey', in: 'cookie', name });
const descriptions = {
  400:'参数、请求大小或格式错误',401:'密码错误或登录已失效',403:'来源、身份或权限不符',
  404:'路由或资源不存在，或请求媒体类型不受支持',409:'数据版本或部署任务冲突',
  413:'请求体过大',415:'需要 application/json',422:'业务字段校验失败',429:'请求过于频繁',
  502:'外部服务或状态读取失败',503:'未配置或暂时不可用',
};
const errors = (...codes) => Object.fromEntries(codes.map(code => [code, response(descriptions[code], ref('Error'))]));
function document(title, servers, securitySchemes) {
  return { openapi:'3.1.0', info:{ title, version:'1.0.0' }, servers: servers.map(url => ({url})),
    paths:{}, components:{ securitySchemes, schemas:{ Error: obj({ error:str }), OK:obj({ ok:{const:true} }) } } };
}
function field(f) {
  const description = f.label;
  if (f.kind === 'list') return { ...array(field(f.item)), minItems:1, maxItems:150, description };
  if (f.kind === 'group') {
    const props = Object.fromEntries(Object.entries(f.fields).map(([k,v])=>[k, field(v)]));
    return { ...obj(props, Object.keys(props).filter(k=>!f.fields[k].optional)), description };
  }
  if (f.kind === 'integer') return { ...int, minimum:1, maximum:2147483647, description };
  if (f.optional) return { type:['string','null'],maxLength:6000,description };
  const text = { ...str, description, minLength:1, maxLength:6000 };
  if (f.kind === 'url') text.pattern = '^https://';
  if (f.kind === 'image') text.description += '。站内图片路径或欧婚纪 HTTPS /uploads/crawled/ 地址';
  return text;
}
const key = { ...str, maxLength:120, pattern:'^[a-z0-9]+(-[a-z0-9]+)*$' };
const revision = { ...str,pattern:'^[0-9]{1,19}$' };
const config = field(configurationFields), venue = field(venueFields);
config.items.properties.id.pattern = '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$';
venue.properties.countryCode.pattern = '^[A-Z]{2}$';
const history = { ...array(obj({id:str,at:{...str,format:'date-time'}})),maxItems:10 };
const variants = [{key:{const:'configuration'},data:ref('Configuration')},
  {key:{...key,not:{const:'configuration'}},data:ref('Venue')}];
const sample = [{id:'venue',name:'场地',options:[{id:1,title:'花园',question:'是否安排花园仪式？',imageUrl:'/ota/configuration/1.jpg'}]}];
const doc = {key:'configuration',revision:'21',data:sample,history:[{id:'21',at:'2026-12-15T03:00:00Z'}]};
const login = {action:'login',password:'<管理员密码>'};
export const admin = document('欧婚纪 · OTA 数据管理（开发分支）',['/','/verravoile'],{admin:cookie('verra_ota_admin')});
Object.assign(admin.components.schemas,{
  Configuration:config, Venue:venue,
  Document:{oneOf:variants.map(v=>obj({...v,revision,history}))},
  Save:{oneOf:variants.map(v=>obj({action:{const:'save'},...v,revision}))},
  Login:obj({action:{const:'login'},password:str}), Logout:obj({action:{const:'logout'}}),
});
admin.paths['/api/admin/ota']={
  get:{operationId:'readOtaAdmin',summary:'读取场地清单或文档',description:'不传 key 返回已发布的场地清单。传 configuration 读取配置，传场地 slug 读取详情。revision 是字符串，初始为 0，history 按新到旧最多十条。',
    security:[{admin:[]}],parameters:[{name:'key',in:'query',schema:key,example:'configuration'}],
    responses:{200:response('清单或完整文档',{oneOf:[array(obj({slug:key,name:str})),ref('Document')]},doc),...errors(400,401,404,503)}},
  post:{operationId:'writeOtaAdmin',summary:'登录、退出或保存完整文档',
    description:'login 和 logout 返回 ok。save 必须携带管理员 Cookie、原 revision 和完整 data，成功返回新文档。409 时重新读取并人工合并。保存会替换整组数据，不能只提交差异。',
    security:[{},{admin:[]}],parameters:[{in:'header',name:'Origin',required:true,schema:str,example:'http://localhost:3000'}],
    requestBody:{required:true,content:{'application/json':{schema:{oneOf:['Login','Logout','Save'].map(ref)},examples:{
      login:{value:login},logout:{value:{action:'logout'}},save:{value:{action:'save',key:'configuration',revision:'20',data:sample}}}}}},
    responses:{200:response('会话操作结果或保存后的文档',{oneOf:[ref('OK'),ref('Document')]},doc),...errors(400,401,403,404,409,413,415,422,429,503)}}
};

export const release = document('欧婚纪 · 发布管理器 b641969',['/verravoile-release','/'],{
  operator:cookie('verra_operator'),csrf:{type:'apiKey',in:'header',name:'X-CSRF-Token'},
  actions:{type:'http',scheme:'bearer',bearerFormat:'GitHub Actions OIDC'}});
const result = obj({running:bool,message:str,ok:bool,sha:str,digest:str},['running','message']);
const identity = obj({login:nullable(str),admin:bool});
const summary = obj({number:int,branch:str,title:str,url:str,files:int,additions:int,deletions:int,head:str,
  merged:bool,merge_sha:nullable(str),reviewers:array(str),approved:bool,blocked:bool});
const state = obj({stable:nullable(str),candidate:nullable(str),percent:int,since:{type:'number'},
  releases:array(obj({id:str,branch:nullable(str)},['id'])),history:array({type:'object'}),
  metrics:obj({requests:int,errors:int,minimum:int})});
const status = obj({project:str,url:str,state:nullable(state),job:nullable(obj({action:str,running:bool,message:str,
  ok:bool,state:nullable({type:'object'})},['action','running','message']))});
const action = {oneOf:[
  obj({action:{const:'stage'},value:{...str,pattern:'^[1-9][0-9]{0,9}$'}}),
  obj({action:{const:'rollback'},value:{...str,pattern:'^[0-9a-f]{12}$'}}),
  obj({action:{enum:['publish','advance','pause','promote']},value:{const:''}},['action'])]};
Object.assign(release.components.schemas,{Identity:identity,Review:summary,Status:status,Job:result,Action:action});
function endpoint(method,path,id,title,description,out,sample,options={}) {
  const {input,example,security,parameters=[],code=200,failures}=options;
  const post=method==='post';
  if(post) parameters.push({in:'header',name:'Origin',required:true,schema:str});
  release.paths['/api/'+path]={[method]:{operationId:id,summary:title,description,
    security:security??[post?{operator:[],csrf:[]}:{operator:[]}],parameters,
    ...(input?{requestBody:body(input,example)}:{}),
    responses:{[code]:response(code===202?'已受理，需轮询':'成功',out,sample),...errors(...(failures??[403,502]))}}};
}
endpoint('get','access','access','读取当前身份','无会话也返回 200。只有 admin 为 true 才可操作。',ref('Identity'),{login:null,admin:false},{security:[{},{operator:[]}]});
endpoint('post','login','login','令牌登录','令牌模式下可用。remember 仅接受布尔 true 开启七天会话，其余按八小时处理。托管模式拒绝非管理员。',ref('Identity'),{login:'example',admin:true},
 {security:[{csrf:[]}],input:obj({token:{...str,pattern:'^[A-Za-z0-9_]{20,300}$'},remember:bool},['token']),example:{token:'EXAMPLE_NOT_A_REAL_TOKEN',remember:true},failures:[400,403,404,502]});
endpoint('post','logout','logout','退出登录','移除会话并清除 Cookie。',ref('OK'),{ok:true},{security:[{csrf:[]}],input:{type:'object'},example:{},failures:[400,403,404]});
endpoint('get','branches','branches','可选分支','pr 为关联的 PR 编号。已合并后删除的源分支仍可能在清单中。',array(obj({name:str,pr:nullable(int)})),[{name:'main',pr:null}]);
endpoint('get','review/{number}','review','读取 PR 审批','number 为正整数。核对 head、merged、approved 和 blocked，执行前服务端再次检查。',ref('Review'),
 {number:15,branch:'example',title:'示例',url:'https://example.org/pull/15',files:2,additions:10,deletions:1,head:'a'.repeat(40),merged:false,merge_sha:null,reviewers:[],approved:false,blocked:false},
 {parameters:[{name:'number',in:'path',required:true,schema:{...int,minimum:1,maximum:9999999999}}],failures:[403,404,502]});
endpoint('get','status','status','读取生产状态','任务运行时 state 可为空。轮询 job.running，结束后检查 job.ok 和 message。',ref('Status'),
 {project:'示例',url:'https://example.org',state:null,job:{action:'stage',running:true,message:'正在执行'}});
endpoint('post','action','action','提交发布操作','stage 的 value 传 PR 编号字符串。rollback 传十二位小写十六进制版本号。publish 开始放量，advance 提升比例，pause 暂停，promote 全量。后四者省略 value 或传空字符串。避免重复提交。',ref('OK'),{ok:true},
 {input:ref('Action'),example:{action:'stage',value:'15'},code:202,failures:[400,403,404,502]});
const digest = {...str,pattern:'^sha256:[0-9a-f]{64}$'};
const archive = {...obj({imageDigest:digest,imageId:digest,archiveId:{...str,pattern:'^[1-9][0-9]{0,19}$'},
 archiveSha:{...str,pattern:'^[0-9a-f]{64}$'},archiveToken:{...str,pattern:'^[A-Za-z0-9_.-]{20,4096}$'}}),additionalProperties:false};
for(const image of [false,true]){
 const name=image?'deploy-image':'deploy';
 const title=image?'Docker 镜像':'源码';
 const path=release.paths['/api/actions/'+name]={};
 for(const method of ['get','post']){
  const start=method==='post',code=start?202:200;
  path[method]={operationId:method+(image?'Image':'Source')+'Deployment',summary:(start?'启动':'查询')+title+'部署',
   description:'仅限配置匹配的 GitHub Actions 工作流。'+(start?(image?'严格匹配五个字段，最多 4800 字节。':'必须使用空请求体。'):'使用对应工作流身份查询。任务结束核对 ok，镜像成功时核对 sha 和 digest。'),
   security:[{actions:[]}],...(image&&start?{requestBody:body(archive)}:{}),
   responses:{[code]:response('部署任务',ref('Job'),{running:true,message:'正在执行'}),...errors(...(start?[400,403,404,409]:[403,404]))}};
 }
}

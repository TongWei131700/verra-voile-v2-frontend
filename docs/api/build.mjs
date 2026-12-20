import { readFile, writeFile } from 'node:fs/promises';
import { buildSchema, graphql, parse, isEnumType, isInputObjectType, isObjectType } from 'graphql';
import { admin, release } from './rest.mjs';
import { operations } from '../../graphql/operations/index.ts';

const read = path => readFile(new URL(path, import.meta.url),'utf8');
const schema = buildSchema(await read('../../graphql/schema.graphql'));
const slug = 'chateau-de-la-pascalette';
const venue = JSON.parse(await read('../../db/data/ota-pascalette.json'));
const photo = {url:'/home/styles/castle.jpg',alt:'城堡',width:500,height:614};
const country = {code:'FR',name:'法国'};
const option = {id:1,title:'花园',question:'是否安排花园仪式？',imageUrl:'/ota/configuration/1.jpg'};
const modules = [{id:'venue',name:'场地',options:[option]}];
const draft = {venueId:'1',notes:'希望在花园举行仪式',updatedAt:'2026-12-15T03:00:00.000Z'};
const examples = {
  homeStyleCards:['首页风格卡片','按 position 排序。targetStyleSlug 为关联的目标风格标识。图片地址已包含部署前缀。',{},[{id:'1',title:'城堡',englishTitle:'Castle',position:1,targetStyleSlug:'castle',image:photo}]],
  listingStyles:['风格与国家筛选','defaultStyleSlug 决定主推项。各风格的 countries 仅含该风格的已发布场地所在国家。',{}, {defaultStyleSlug:'castle',styles:[{id:'1',slug:'castle',name:'城堡',description:'古堡婚礼',compactDescription:'古堡',summary:'历史建筑 · 古堡婚礼',iconKey:'castle',heroImage:photo,countries:[country]}]}],
  listingVenues:['筛选与分页','styleSlug 必填。countryCode 为两位大写字母。search 去首尾空白转小写后最多 100 字符。first 默认 8，范围 1–50。下一页将 endCursor 原样传给 after，改变筛选或排序须清空游标。未知风格返回 BAD_USER_INPUT。',{input:{styleSlug:'castle',countryCode:'FR',first:8,sort:'FEATURED'}},{nodes:[{id:'1',slug,name:venue.name,originalName:venue.originalName,country,coverImage:photo}],totalCount:1,pageInfo:{hasNextPage:false,endCursor:null}}],
  otaVenue:['场地详情','使用场地 slug，不是风格 slug。限 1–120 位小写字母、数字及分段连字符。不存在、未发布或缺少必需媒体时返回 null。',{slug},{...venue,id:'1',country,cover:photo,portrait:photo,gallery:[photo]}],
  otaConfiguration:['咨询选项','返回模块和选项。以选项 id 保存选择，标题仅用于展示。',{},modules],
  otaOrderSummary:['设计表汇总','按配置顺序整理选项，忽略重复或已下架的 ID，跳过空模块。无效场地返回 null。此操作不创建支付订单。',{venueSlug:slug,optionIds:[1]},{venueName:venue.name,modules}],
  designDraft:['读取匿名草稿','venueId 为场地 ID。无对应会话或没有已保存内容时返回 null。',{venueId:'1'},draft],
  saveDesignDraft:['保存匿名草稿','必须同源，保留响应 Cookie。按当前会话与场地覆盖保存。venueId 为不以零开头的 1–18 位十进制数，notes 最多 2000 个 Unicode 码点且不能包含空字符。',{input:{venueId:'1',notes:draft.notes}},draft],
};
const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pretty = o => JSON.stringify(o,null,2);
const pre = v => '<pre>'+esc(typeof v==='string'?v:pretty(v))+'</pre>';
const detail = (title,body) => '<details><summary>'+esc(title)+'</summary>'+body+'</details>';
const table = rows => '<table>'+rows.map(([a,b])=>'<tr><th>'+esc(a)+'</th><td>'+esc(b)+'</td></tr>').join('')+'</table>';
const groups=[];
function group(id,title,body){const items=[];groups.push({id,title,body,items});return (id,tag,title,body)=>items.push({id,tag,title,body});}
const quick=group('start','接入指南','<p>内部联调手册 · 文档版本 1.0.0 · 2026-12-15。请求与响应均为示例。页面离线运行，不向生产服务发送请求。</p>');
quick('quick','01','选择服务',table([
 ['主站 · 已上线','POST /api/graphql。生产地址 https://www.europewedding.cn/verravoile/api/graphql 。本地开发从 http://localhost:3000 开始。'],
 ['OTA 后台 · 开发分支','GET / POST /api/admin/ota。带前缀时为 /verravoile/api/admin/ota。未随 0011 发布。'],
 ['发布管理 · 独立服务','https://www.europewedding.cn/verravoile-release 为线上前缀。本地为 http://127.0.0.1:3050 。发布管理器版本 b641969。']
])+'<h4>只读查询 · 可直接在终端试用</h4>'+pre("curl -sS https://www.europewedding.cn/verravoile/api/graphql -H 'Content-Type: application/json' --data '"+JSON.stringify({query:'{ listingStyles { defaultStyleSlug } }'})+"'")+pre({data:{listingStyles:{defaultStyleSlug:'castle'}}}));
quick('flow','02','页面与调用顺序',table([
 ['首页 /','GET /api/home 聚合七组主题与推荐。主图和查看更多进入 /listing，标题和风格卡进入 /design。'],
 ['/listing?category=<板块>','原站板块分类目录，不调用 GraphQL；类别入口进入 /design?category=<板块>&style=<风格>。七个板块列表页统一采用深色市场模式（#0a0a0a 背景、固定顶栏、分组标签、搜索与浅色筛选抽屉），静态分类分组各自独立展开收起并在收起时平滑锚定分组标题。场地列表的“场地”分组（原站目的地）经 GET /api/design/destinations?page=&pageSize=&q=&venueType= 分页读取原站场地，页面支持搜索与场地类型多选筛选（不提供国家筛选，接口仍兼容 country 参数与 facets.countries），响应含 facets 筛选项与数量与虚拟滚动；其余六个板块（婚礼团队、花艺、礼服、摄影、酒水、旅拍）的数据分组经 GET /api/design/listing/<category>?page=&pageSize=&q=&<分组key>= 分页读取原站目录，支持关键词搜索与按各板块静态分类分组多选组合筛选（分类与筛选不含“国家”维度，未知 country 参数忽略），响应含 facets 筛选项与数量（按数量降序，不含国家分组），参数非法返回 400、未知或 venue 板块返回 404、上游失败返回 502，页面在数据分组下提供浅色筛选抽屉（不展示国家分组）与已选数量角标。点击卡片打开与设计页一致的详情抽屉（沿用设计页浅色色调，酒水与礼服图集按 contain 展示），详情读取 GET /api/design/catalog/<category>/<slug>，底部“开始设计”进入 /design?category=<category> 并自动将该卡片带入设计框并持久保存。各板块顶部横幅打开对应板块的灵感输入面板（标题、提示文案、输入框占位与六张推荐卡片按板块配置），面板与推荐卡片一起展开收起；首页不展示动图，推荐卡片由两侧横向飞入后合拢叠加成堆并最终上移，堆叠下方在卡片动画结束后淡入展示提示文案（场地为“您最想去哪儿办梦中婚礼”），底部输入框占位文字与提示文案一致，点击推荐卡片或输入想法后解析出的灵感在面板中以与设计页编排区一致的图文选项卡展示（图片使用该板块默认主图），确认“加入编排”后将选中的灵感写入对应板块设计计划并进入设计框。'],
 ['/ota/[slug] → /order','otaVenue 和 otaConfiguration → 浏览器保存选项 ID → otaOrderSummary。'],
 ['匿名草稿','saveDesignDraft → designDraft。与浏览器保存的 OTA 选项相互独立。']
])+'<p>服务端渲染可直接执行同一 GraphQL 操作，浏览器网络面板未必出现对应 POST。响应字段由 selection set 决定。</p>');
const graph=group('graphql','主站 GraphQL','<p>POST，Content-Type 为 application/json。JSON 包含必填 query、可选 variables 对象与 operationName。多个操作必须明确选择一个。下列请求可复制为完整 JSON。响应由本地样例数据执行项目操作生成，不代表实时库存。</p>');
graph('graphql-errors','HTTP','会话、约束与错误处理',table([
 ['认证','公开目录可匿名查询。草稿使用 verra_design，HttpOnly、SameSite=Lax，HTTPS 下 Secure，最长 30 天。写请求 Origin 必须匹配 APP_ORIGIN 或服务推导的源。'],
 ['400 / 413 / 415','请求结构无效 / 请求体超过 16 KiB / 非 JSON 或缺少请求体。'],
 ['429 · RATE_LIMITED','每个进程以 60 秒为窗口，每个来源最多 120 次，最多记录 5000 个不同来源。延后重试。'],
 ['复杂度','最多 1000 个词法单元，选择预算 160，深度上限 8。'],
 ['200 + errors','检查 errors 数组及 data。解析和校验错误可能没有 extensions.code。错误包含 path 时可据此定位失败字段。'],
 ['BAD_USER_INPUT','修正分页、筛选、草稿内容或查询复杂度。'],
 ['FORBIDDEN / NOT_FOUND','核对写入来源 / 确认写入草稿的场地仍可用。'],
 ['SERVICE_UNAVAILABLE','服务暂不可用。读操作可稍后重试，写操作先核实当前状态。']
])+pre({errors:[{message:'Invalid cursor',extensions:{code:'BAD_USER_INPUT'}}]}));
const seen=new Set();
for(const query of operations){
 const op=parse(query).definitions[0], key=op.selectionSet.selections[0].name.value;
 const [title,desc,variables,value]=examples[key];
 const request={operationName:op.name.value,query,variables};
 const result=await graphql({schema,source:query,variableValues:variables,rootValue:{[key]:value}});
 if(result.errors)throw Error(pretty(result.errors));
 seen.add(key);
 graph(key,op.operation,key+' · '+title,'<p>'+esc(desc)+'</p>'+pre(query)+detail('请求体 · JSON',pre(request))+detail('成功响应 · HTTP 200',pre(result)));
}
for(const root of [schema.getQueryType(),schema.getMutationType()])for(const key of Object.keys(root.getFields()))if(!seen.has(key))throw Error('缺少接口示例 '+key);
const types=group('types','GraphQL 字段字典','<p>! 表示不可为 null，方括号表示列表。ID 在客户端作为字符串处理。DateTime 为 ISO 8601 时间。VenueSort 的 FEATURED、NAME_ASC、NAME_DESC 分别代表精选、中文名升序、中文名降序。</p>');
for(const type of Object.values(schema.getTypeMap())){
 if(type.name.startsWith('__')||['Query','Mutation'].includes(type.name))continue;
 if(isEnumType(type))types(type.name,'enum',type.name,pre(type.getValues().map(v=>v.name)));
 if(isObjectType(type)||isInputObjectType(type))types(type.name,isInputObjectType(type)?'input':'type',type.name,table(Object.values(type.getFields()).map(f=>[f.name,String(f.type)+(f.defaultValue===undefined?'':' = '+f.defaultValue)+' '+(f.description||'')])));
}
const files={};
for(const [name,api,info] of [
 ['ota-admin',admin,'管理员会话 verra_ota_admin 有效 8 小时，HttpOnly、SameSite=Strict。POST 需同源 Origin 和 JSON，最多 512 KiB。进程内 60 秒累计 10 次密码错误后暂时限制登录。先读完整文档，修改副本后连同原版本保存。列表 1–150 项，整数 1–2147483647，文本最多 6000 个 UTF-16 单元。模块 ID 和选项 ID 分别全局唯一。国家代码须已入库。示例只有一项，切勿直接覆盖生产配置。'],
 ['release',release,'托管模式使用 verra_operator 会话。普通 POST 提交 JSON 对象，1–2048 字节，需同源 Origin 及页面 meta[name=csrf] 的 X-CSRF-Token。未勾选记住设备时会话最多 8 小时，勾选后最多 7 天，重启或退出失效。202 表示受理，不能视作上线。Actions 的 GET 和 POST 独立使用工作流 OIDC 身份，不使用面板 Cookie。']
]){
 files[name+'.openapi.json']=pretty(api)+'\n';
 const section=group(name,api.info.title,'<p>'+info+'</p><p>错误统一返回 JSON 对象，例如 <code>{"error":"请求来源无效"}</code>。示例凭据不可用。</p>');
 if(name==='release')section('oauth','可选','GitHub OAuth 浏览器跳转','<p>仅配置 GitHub App 时使用 GET /auth/github 发起授权，GET /auth/github/callback 接收 code 和 state。303 返回管理页，login 参数表示 success、expired、denied、cancelled、unconfigured 或 unavailable。当前令牌模式未启用此方式。</p>');
 for(const [path,methods] of Object.entries(api.paths))for(const [method,x] of Object.entries(methods)){
  const input=x.requestBody?.content['application/json'];
  const success=Object.entries(x.responses).find(([k])=>k.startsWith('2'))[1].content['application/json'];
  section(x.operationId,method,x.summary,pre(path)+'<p>'+esc(x.description)+'</p>'+
   table([['认证',x.security.map(o=>Object.keys(o).join(' + ')||'匿名').join(' 或 ')],...(x.parameters||[]).map(p=>[p.in+' · '+p.name,(p.required?'必填':'可选')+' '+JSON.stringify(p.schema)]),...Object.entries(x.responses).map(([k,v])=>[k,v.description])])+
   (input?detail('请求体与示例',pre(input)):'')+detail('成功响应示例',pre(success.example))+detail('响应结构',pre(success.schema)));
 }
 section(name+'-models','OpenAPI','数据模型与认证定义',Object.entries(api.components.schemas).map(([k,v])=>detail(k,pre(v))).join('')+detail('securitySchemes',pre(api.components.securitySchemes)));
}
const template=await read('template.html');
files['index.html']=template.replace('<!--nav-->',groups.map(g=>'<a href="#'+g.id+'">'+g.title+'</a>').join('')).replace('<!--content-->',groups.map(g=>'<section id="'+g.id+'"><h2>'+g.title+'</h2>'+g.body+g.items.map(i=>'<article id="'+i.id+'"><h3><b>'+i.tag.toUpperCase()+'</b><a href="#'+i.id+'">'+esc(i.title)+'</a></h3>'+i.body+'</article>').join('')+'</section>').join(''));
for(const [name,content] of Object.entries(files)){
 if(process.argv.includes('--check')){
  if(await read(name)!==content)throw Error(name+' 未同步，请运行 npm run api:generate');
 }else await writeFile(new URL(name,import.meta.url),content);
}
console.log('已核对 '+seen.size+' 项 GraphQL 操作和 '+[admin,release].flatMap(a=>Object.values(a.paths)).reduce((n,p)=>n+Object.keys(p).length,0)+' 项 HTTP 操作');

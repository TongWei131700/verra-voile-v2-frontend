export type Landmark = {
  destination?:boolean;
  city:string; address:string; credit?:string; photoSource?:string; license?:string;
};

export function isPhotoUrl(value:unknown):value is string {
  if(typeof value!=='string'||value.length>4096||!URL.canParse(value)) return false;
  const url=new URL(value);
  return url.protocol==='https:' && !url.username && !url.password && !url.port &&
    /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname);
}

// 只接受千问工具实际返回的候选，忽略回答正文和模型构造的 URL。
export function imageResults(output:unknown[],place?:string) {
  const images=new Map<string,{image:string;credit:string;photoSource:string}>();
  for(const raw of output){
    const item=raw as {type?:string;output?:unknown};
    if(item?.type!=='web_search_image_call'||!item.output) continue;
    let rows=item.output;
    if(typeof rows==='string'){
      try {rows=JSON.parse(rows);} catch {continue;}
    }
    if(!Array.isArray(rows)) continue;
    for(const row of rows){
      if(place && !matchesPlace(String(row?.title??''),place)) continue;
      if(!isPhotoUrl(row?.url)||/地图|素材模板|矢量|插画|logo|海报|壁纸下载/i.test(row.title??'')) continue;
      images.set(row.url,{image:row.url,photoSource:row.url,credit:'图片来源 · '+new URL(row.url).hostname});
    }
  }
  return [...images.values()].slice(0,6);
}

// 百度仅作为可选检索工具。下载地址来自当次搜索结果，不绑定图库站点。
export async function baiduPhotos(keyword:string,signal:AbortSignal,request:typeof fetch=fetch){
  const url=new URL('https://image.baidu.com/search/acjson');
  url.search=new URLSearchParams({tn:'resultjson_com',ipn:'rj',word:keyword,pn:'0',rn:'20',ie:'utf-8'}).toString();
  const res=await request(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(5000)]),redirect:'error',cache:'no-store'});
  if(!res.ok) throw Error('image_search_http');
  const result=await res.json();
  if(result.antiFlag) throw Error('image_search_denied');
  if(!Array.isArray(result.data)) throw Error('image_search_format');
  const candidates:ReturnType<typeof imageResults>=[];
  for(const row of result.data){
    if(!row||row.width<640||row.height<320||row.width<row.height||row.isCopyright===1||row.isCommodity===1||
      /地图|海报|插画|手绘|素材|招聘|楼盘|二维码|模板|AI生成/i.test(row.fromPageTitleEnc??'')) continue;
    const original=row.replaceUrl?.[0];
    const source=original?.FromURL?.replace(/^http:/,'https:');
    const image=[original?.ObjURL,row.middleURL,row.thumbURL].find(isPhotoUrl);
    if(!image) continue;
    const photoSource=isPhotoUrl(source)?source:image;
    candidates.push({image,photoSource,credit:'图片来源 · '+new URL(photoSource).hostname});
  }
  return candidates.slice(0,6);
}


// 页面下载速度不能作为地点相关性的依据。无可识别地点的来源留给示意图兜底。
export function matchesPlace(title:string,subject:string){
  const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s·・]/gu,'');
  return !!subject && normalize(title).includes(normalize(subject))
    && !/论文|试题|课件|文档|电子书|招聘|模板|资料下载|pdf|ppt/i.test(title);
}

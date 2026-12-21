// 使用运行时中文地区名称，避免为任何地点维护别名表。
export const regions=new Set<string>();
const labels=new Intl.DisplayNames('zh-CN',{type:'region',fallback:'none'});
for(let n=0;n<676;n++){
  const label=labels.of(String.fromCharCode(65+Math.floor(n/26),65+n%26));
  if(label && label.length>=2) regions.add(label);
}

import { actionRows, sceneImages, viewNames } from '../../../utils/venue-scene';
import type { VenueScene } from './use-venue-scene';
import type { useDrag } from './use-drag';

export function ScenePreview({scene,more}:{scene:VenueScene;more:()=>void}) {
  const {view,paths,setView,compare,busy,canUndo} = scene;
  return <div className="min-w-0">
    <div data-scene aria-busy={busy} className="relative isolate aspect-[3/2] w-full overflow-hidden rounded-xl bg-slate-100">
      <img className="size-full object-cover" src={paths[view]} draggable={false} alt={'深海秘境 · '+viewNames[view]+(compare?'标准图':'效果图')} />
      {[-1,1].map(dir=><button key={dir} aria-label={dir<0?'上一视角':'下一视角'}
        onClick={()=>setView((view+dir+3)%3)}
        className={'absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-2xl text-white '+(dir<0?'left-2':'right-2')}>
        <span className="-mt-1" aria-hidden="true">{dir<0?'‹':'›'}</span>
      </button>)}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/65 to-transparent px-3 pb-2 pt-6 text-xs text-white lg:text-sm">
        <span aria-live="polite">深海秘境 · {viewNames[view]}　{view+1}/3</span>
        <button className="rounded-full bg-black/35 px-2 py-1" onClick={scene.collapse}>收起预览</button>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between text-xs text-teal-800 lg:text-sm [&_button]:min-h-10 [&_button:disabled]:text-slate-400">
      <span className="text-[11px] text-slate-500 lg:text-sm">AI 概念示意 · {compare?'标准图':scene.current.id && view!==2?'万相改图':'预制样例'}</span>
      <button disabled={!canUndo || busy} aria-pressed={compare} onClick={()=>scene.setCompare(!compare)}>{compare?'返回效果':'对比标准图'}</button>
      <button disabled={!canUndo && !busy} onClick={()=>busy?scene.cancel():scene.back(false)}>{busy?'取消更新':'撤销'}</button>
      <button disabled={!canUndo && !busy} onClick={()=>scene.back(true)}>恢复</button>
    </div>
    <div data-plan-row className="grid grid-cols-4 gap-2.5 lg:gap-3">
      {viewNames.map((name,index)=><button key={name} aria-pressed={view===index} onClick={()=>setView(index)}
        className="overflow-hidden rounded-xl border-2 border-transparent bg-white text-xs font-semibold shadow-sm aria-pressed:border-teal-700 lg:text-sm">
        <img src={paths[index]} alt="" className="aspect-[3/2] w-full object-cover" draggable={false}/>
        <span className="block py-2">{name}</span>
      </button>)}
      <button aria-label="加入更多" onClick={more}
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#91b9bc] text-xs text-[#477677] lg:gap-2 lg:bg-[#f7fbfa] lg:text-sm lg:hover:bg-teal-50">
        <span className="text-2xl">＋</span>加入更多
      </button>
    </div>
    <p role="status" className="mt-2 text-xs leading-5 text-slate-500 lg:text-sm">
      {scene.status || (scene.live ? '输入「通道花艺换成香槟色」试试万相 · 预览未保存' : '选择灵感或输入花路、天幕颜色 · 预览未保存')}
    </p>
  </div>;
}

export function SceneIdeas({scene,count,drag,close}:{scene:VenueScene;count:number;drag:ReturnType<typeof useDrag>;close?:()=>void}) {
  if (!scene.active || !scene.ready) {
    const tip = !count ? '先选一个主选项' : count>1 && !scene.target ? '请在全部设计要素中选择一处场地' :
      scene.missing ? '标准图加载失败' : scene.active ? '正在准备标准图' : '当前场地暂无标准图或可用布置灵感';
    return <div data-ideas className="mb-3 flex min-h-11 items-center gap-2 text-sm text-slate-500">
      <span>{tip}</span>{scene.missing && <button className="text-teal-800" onClick={scene.retry}>重试</button>}
    </div>;
  }
  return <>{actionRows.map((actions,row)=><div data-ideas key={row} className="mb-3 lg:mb-2 lg:pb-1">
    <div className="grid grid-cols-2 gap-3">
      {actions.map((name,i)=>{
        const selected = !!(scene.current.preset & (row+1)) === (i===0) && (row===1 || !scene.current.id);
        const image = sceneImages(i===0 ? row+1 : 0)[row+1];
        return <button key={name} aria-label={name} aria-pressed={selected} title={'更新全厅正面和'+viewNames[row+1]}
          {...(!close && drag.bind({action:true,value:name,image}))}
          onClick={event=>{
            if (!close && event.detail && drag.suppressClick.current) return;
            close?.();
            void scene.apply(name);
          }}
          className="flex h-11 min-w-0 touch-pan-x select-none items-center gap-2 rounded-xl bg-white px-3 lg:ring-1 lg:ring-inset lg:ring-slate-200 lg:hover:bg-teal-50 aria-pressed:ring-1 aria-pressed:ring-inset aria-pressed:ring-teal-700">
          <img alt="" src={image} className="size-7 shrink-0 rounded-full object-cover" draggable={false}/>
          <span className="truncate">{name}</span>
          <span aria-hidden="true" className="ml-auto text-teal-800">{selected?'✓':'→'}</span>
        </button>;
      })}
    </div>
  </div>)}</>;
}

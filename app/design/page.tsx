import { publishedScene, framePath } from '../../server/scenes/registry';
import { isCategory } from '../../server/design/catalog';
import DesignScene from './components/design-scene';
import { publicAsset } from '../../utils/public-asset';
import { sections } from '../../utils/design-sections';

type Query = { category?: string; venue?: string; from?: string; orderQuery?: string };
type Props = { searchParams: Promise<Query> };

function returnLink({ from, orderQuery, category, venue }: Query) {
  if (from === 'plans') return publicAsset('/?tab=plans');
  if (from === 'order') {
    const query = typeof orderQuery === 'string' && orderQuery ? new URLSearchParams(orderQuery).toString() : 'source=design';
    return publicAsset(`/order?${query}`);
  }
  if (!from && typeof venue === 'string' && venue) {
    return publicAsset(`/listing?category=${category && isCategory(category) ? category : 'venue'}`);
  }
  const section = sections.find(item => item.category === category);
  return section && section.category !== 'venue' ? publicAsset(`/#${section.id}`) : publicAsset('/');
}

function designScene({ category = 'venue', venue }: Query) {
  return publishedScene(category === 'venue' && typeof venue === 'string' ? venue : '').catch(() => null);
}

export async function generateMetadata({ searchParams }: Props) {
  const scene = await designScene(await searchParams);
  return { title: (scene ? scene.config.name + ' · ' : '') + '3D 婚礼设计 | 欧婚纪',
    description: scene?.config.description };
}

// 独立文档隔离画布样式和漫游事件。
export default async function DesignRoute(props: Props) {
  const query = await props.searchParams;
  const scene = await designScene(query);
  if (!scene) return <main className="grid min-h-dvh place-items-center bg-[#061326] text-white">
    <div className="space-y-4 text-center"><h1>{scene === null ? '三维场景暂时无法加载，请稍后重试' : '暂未发布三维场景'}</h1>
      <a href={returnLink(query)} className="underline">返回浏览</a></div></main>;
  const category = query.category ?? 'venue';
  const slug = query.venue;
  const item = isCategory(category) && typeof slug === 'string' && /^[\p{L}\d_-]{1,160}$/u.test(slug)
    ? { category, slug } : undefined;
  return (
    <main className="fixed inset-0 overflow-hidden bg-[#061326]">
      <DesignScene key={[item?.category,item?.slug,scene.id].join(':')}
        title={scene.config.name + ' · 3D 婚礼设计'} src={framePath(scene.id)} item={item}
        returnHref={returnLink(query)}
        returnLabel={query.from === 'plans' || query.from === 'order' ? '返回我的方案' :
          !query.from && item ? '返回列表' : '返回首页'} />
    </main>
  );
}

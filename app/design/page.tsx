import { isCategory } from '../../server/design/catalog';
import DesignScene from './components/design-scene';
import { publicAsset } from '../../utils/public-asset';
import { sections } from '../../utils/design-sections';

type Query = { category?: string; venue?: string; from?: string; orderQuery?: string };
type Props = { searchParams: Promise<Query> };

function returnLink({ from, orderQuery, category }: Query) {
  if (from === 'plans') return publicAsset('/?tab=plans');
  if (from === 'order') {
    const query = typeof orderQuery === 'string' && orderQuery ? new URLSearchParams(orderQuery).toString() : 'source=design';
    return publicAsset(`/order?${query}`);
  }
  const section = sections.find(item => item.category === category);
  return section && section.category !== 'venue' ? publicAsset(`/#${section.id}`) : publicAsset('/');
}

// 只允许已登记的场地选择静态文档，其他分类和历史链接继续使用默认场景。
function designScene({ category, venue }: Query) {
  if ((category === undefined || category === 'venue') && venue === 'chateau-de-la-pascalette') {
    return {
      title: '拉斯卡莱特城堡 · 3D 婚礼设计',
      description: '漫游拉斯卡莱特城堡的户外婚礼庭院，从花路与宾客席查看仪式花拱，调整花色和光线。',
      src: publicAsset('/design/3d/pascalette.html'),
    };
  }
  return {
    title: '深海秘境 · 3D 婚礼设计',
    description: '漫游深海秘境婚礼场地，查看场地详情，试放喜欢的布置。',
    src: publicAsset('/design/3d/deep-sea.html'),
  };
}

export async function generateMetadata({ searchParams }: Props) {
  const { title, description } = designScene(await searchParams);
  return { title: title + ' | 欧婚纪', description };
}

// 独立文档隔离画布样式和漫游事件。
export default async function DesignRoute(props: Props) {
  const query = await props.searchParams;
  const scene = designScene(query);
  const category = query.category ?? 'venue';
  const slug = query.venue;
  const item = isCategory(category) && typeof slug === 'string' && /^[\p{L}\d_-]{1,160}$/u.test(slug)
    ? { category, slug } : undefined;
  return (
    <main className="fixed inset-0 overflow-hidden bg-[#061326]">
      <DesignScene key={item ? item.category + ':' + item.slug : scene.src}
        title={scene.title} src={scene.src} item={item}
        returnHref={returnLink(query)}
        returnLabel={query.from === 'plans' || query.from === 'order' ? '返回我的方案' : '返回首页'} />
    </main>
  );
}

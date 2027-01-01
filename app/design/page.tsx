import { publicAsset } from '../../utils/public-asset';
import { sections } from '../../utils/design-sections';

type Query = { category?: string; from?: string; orderQuery?: string };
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

export const metadata = {
  title: '深海秘境 · 3D 婚礼设计 | 欧婚纪',
  description: '漫游深海秘境婚礼场地，查看场地详情，试放喜欢的布置。',
};

// 旧分类、风格和方案链接共用这个入口。独立文档隔离画布样式和漫游事件。
export default async function DesignRoute(props: Props) {
  const query = await props.searchParams;
  return (
    <main className="fixed inset-0 overflow-hidden bg-[#061326]">
      <iframe title="深海秘境 · 3D 婚礼设计" src={publicAsset('/design/3d/deep-sea.html')}
        data-return-href={returnLink(query)}
        data-return-label={query.from === 'plans' || query.from === 'order' ? '返回我的方案' : '返回首页'}
        className="block size-full border-0 [color-scheme:dark]" />
    </main>
  );
}

export const weddingStyles = [
  {
    name: '城堡',
    theme: 'castle',
    description: '在古堡的石廊与烛光中交换誓言，让婚礼带一点古典仪式感。',
    venues: [
      { slug: 'venue-1', name: '地点1', description: '带石拱门和露台的古堡庭院，适合户外仪式。' },
      { slug: 'venue-2', name: '地点2', description: '有高挑穹顶和长桌的古堡宴会厅，适合烛光晚宴。' },
    ],
  },
  {
    name: '草原',
    theme: 'meadow',
    description: '以绿地和远山为背景，在微风里举办一场轻松自在的户外婚礼。',
    venues: [
      { slug: 'venue-1', name: '地点1', description: '面向远山的开阔草地，适合午后的户外仪式。' },
      { slug: 'venue-2', name: '地点2', description: '有树荫和木栈道的草场，适合轻松的露天晚宴。' },
    ],
  },
  {
    name: '海滩',
    theme: 'beach',
    description: '踩着细沙，听着海浪，在日落时分说出那句我愿意。',
    venues: [
      { slug: 'venue-1', name: '地点1', description: '朝向落日的沙滩，适合在傍晚交换誓言。' },
      { slug: 'venue-2', name: '地点2', description: '紧邻海岸的露台，适合吹着海风与宾客共进晚餐。' },
    ],
  },
] as const;

export type WeddingStyle = (typeof weddingStyles)[number];

export function weddingStylesHref(theme: string, venue?: string) {
  const params = new URLSearchParams({ theme });
  if (venue !== undefined) {
    params.set('venue', venue);
  }
  return `/styles?${params}`;
}

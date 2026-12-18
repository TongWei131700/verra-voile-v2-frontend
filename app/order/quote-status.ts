import { readModule, sources } from './design-summary';

type Offer = [name: string, price: string, scope: string, terms: string, introduction: string];

const offers: Record<string, Offer> = {
  venue: ['云畔庄园', '28,000', '仪式场地租用、基础桌椅及清场', '按单场仪式计价，餐饮和花艺另计。', '云畔庄园主打花园婚礼，场地管家会陪新人踏勘仪式区，规划宾客动线，并提前确认雨天的室内备选场地。'],
  'wedding-team': ['拾光婚礼策划', '12,800', '婚礼策划、流程设计及现场统筹', '按一场婚礼计价，不含场地和物料费用。', '拾光婚礼策划擅长小型婚礼，从新人的相识故事出发设计仪式，并由专人协调彩排与当天的各个环节。'],
  flowers: ['花序工作室', '6,800', '新娘手捧花、仪式花艺及现场布置', '含一束手捧花和一处仪式花景，进口花材另计。', '花序工作室偏爱自然舒展的花型，结合当季花材、婚纱色调和场地光线，为手捧花和仪式花景搭配统一的色彩。'],
  dresses: ['月白婚纱', '4,800', '主婚纱租赁、试纱及尺寸调整', '含一件主纱，租期三天，押金另计。', '月白婚纱专注轻盈剪裁与手工蕾丝。礼服顾问会根据仪式场地和行走需求，协助挑选裙摆与头纱。'],
  photography: ['光屿影像', '8,800', '婚礼当日跟拍及照片精修', '含单机位跟拍八小时，交付精修照片六十张。', '光屿影像以纪实摄影为主，擅长利用自然光，捕捉仪式前后的细小表情和亲友间的互动。'],
  wine: ['长桌宴会', '16,000', '婚宴餐食及基础酒水服务', '按四十位宾客估算，增加人数或升级酒单另计。', '长桌宴会专注户外婚宴，主厨依季节拟定菜单，服务团队可为有特殊饮食需求的宾客调整菜品。'],
  'travel-photo': ['远岸旅拍', '9,800', '旅拍路线设计、外景拍摄及精修', '含一天拍摄和三十张精修照片，交通住宿另计。', '远岸旅拍擅长城市街巷与自然风光拍摄，会结合日照和步行距离规划路线，给新人留出自由探索的时间。'],
};

export const quoteEvent = 'verra:quote-change';

const alternatives: Record<string, Offer> = {
  venue: ['湖岸花园', '23,800', '湖畔草坪、迎宾区及仪式座椅', '含半天使用权，晚宴另计。', '湖岸花园以临水露台和户外仪式为特色，现场团队可根据日落时间安排入场和合影。'],
  'wedding-team': ['序言婚礼', '9,600', '婚礼流程设计和双人现场执行', '含一次彩排，布景另计。', '序言婚礼擅长家宴式婚礼，注重亲友参与和仪式节奏。'],
  flowers: ['庭间花房', '5,200', '手捧花、胸花和六组桌花', '按当季鲜花搭配，花器需归还。', '庭间花房用季节花材和果枝制作低矮桌花，为宾客留出交流的视线。'],
  dresses: ['初纱礼服', '3,600', '轻婚纱和头纱租赁', '租期两天，含清洁费。', '初纱礼服专注简约剪裁，为户外仪式提供便于走动的轻婚纱。'],
  photography: ['映日摄影', '6,600', '单机位拍摄六小时', '交付四十张精修照片。', '映日摄影擅长自然光人像和胶片色调，重视新人和家人的互动。'],
  wine: ['白瓷餐叙', '13,600', '自助晚宴及无酒精饮品', '按四十人估算，酒类另计。', '白瓷餐叙主打小型自助宴，提供分区餐台与现场补餐服务。'],
  'travel-photo': ['沿途影社', '6,900', '半日双景点旅拍', '含二十张精修照片，门票另计。', '沿途影社以城市漫步为拍摄方式，擅长在街巷和咖啡馆捕捉自然瞬间。'],
};

const extraVenues: Offer[] = [
  ['星庭古堡', '32,000', '古堡大厅、迎宾露台及基础灯光', '含六小时使用权，餐饮另计。', '星庭古堡以拱窗大厅和石阶露台为特色，可安排室内仪式与户外合影。'],
  ['白石庭院', '19,800', '庭院租用、宾客座椅及签到台', '含四小时使用权，花艺另计。', '白石庭院适合小型婚礼，石墙围合的院落可布置为仪式区或长桌晚宴区。'],
];

export function offersFor(category: string) {
  if (category === 'venue') return [offers.venue, alternatives.venue, ...extraVenues];
  return [offers[category] ?? offers.venue, alternatives[category] ?? alternatives.venue];
}

const readKey = (merchant: string) => 'verra.quote.seen.v1.' + merchant;

export function unreadMerchants(markRead = false) {
  const unread = new Set<string>();
  for (const source of sources()) {
    try {
      if (!readModule(source)) continue;
      for (const offer of offersFor(source.category ?? 'venue')) {
        const key = readKey(offer[0]);
        const version = JSON.stringify(offer.slice(0, 3));
        if (localStorage.getItem(key) === version) continue;
        if (markRead) localStorage.setItem(key, version);
        else unread.add(offer[0]);
      }
    } catch { continue; }
  }
  return unread.size;
}

export const order = {
  number: 'ORD-20260808-001',
  status: '已确认',
  date: '2026-08-08',
  sections: [
    {
      id: 'venue',
      title: '场地',
      caption: 'Venue',
      icon: '/order/venue.svg',
      rows: [
        { label: '场地名称', value: '栖庭 · 玻璃花房', target: '2.1:16' },
        { label: '使用日期', value: '2026年09月19日', target: '2.1:25' },
        { label: '使用时段', value: '14:00–18:00', target: '2.1:18' },
      ],
      feeLabel: '场地费用',
      fee: 5800,
      feeTarget: '2.7:69',
    },
    {
      id: 'photography',
      title: '摄影师',
      caption: 'Photographer',
      icon: '/order/photography.svg',
      rows: [
        { label: '摄影师', value: '林予', target: '2.4:45' },
        { label: '拍摄套餐', value: [
          { text: '活动纪实', target: '2.4:41' },
          { text: '单机位', target: '2.4:46' },
        ] },
        { label: '服务时长', value: '4 小时', target: '2.5:48' },
      ],
      feeLabel: '摄影费用',
      fee: 2600,
      feeTarget: '1.2:5',
    },
  ],
} as const;

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'CNY',
  currencyDisplay: 'narrowSymbol',
});

export function formatOrderAmount(amount: number) {
  return currency.format(amount);
}

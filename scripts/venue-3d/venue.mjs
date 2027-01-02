// Each venue has its own build output and local selection. Keep the original file for Saint-Laurent.
const profiles = new Map([
  ['saint-laurent', {
    id:'saint-laurent', scope:'chateau-saint-laurent', name:'圣洛朗城堡',
    exterior:'庭院与露台', interior:'临窗厅', prefix:'',
    // The elevated balcony and the wide phone lens extend beyond the walkable area.
    shotBounds:{exterior:[-13,13,-.6,32],interior:[-2.8,2.8,-3.9,5]},
    output:'.generated/venue-3d', file:'local-spaces.json'
  }],
  ['plume', {
    id:'plume', scope:'domaine-la-plume', name:'拉普吕姆庄园',
    exterior:'梧桐露台仪式', interior:'拱窗婚宴厅', prefix:'plume-',
    output:'.generated/venue-3d/plume', file:'local-spaces-domaine-la-plume.json'
  }],
  ['pascalette', {
    id:'pascalette', scope:'chateau-de-la-pascalette', name:'拉斯卡莱特城堡',
    exterior:'棕榈露台', interior:'石拱宴会厅', prefix:'pascalette-',
    output:'.generated/venue-3d/pascalette', file:'local-spaces-chateau-de-la-pascalette.json'
  }]
])
export const venue=profiles.get(process.env.VENUE??'saint-laurent')
if(!venue)throw Error('Unknown venue')

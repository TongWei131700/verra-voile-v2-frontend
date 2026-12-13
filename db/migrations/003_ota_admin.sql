CREATE TABLE ota_configuration (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  modules jsonb NOT NULL CHECK (jsonb_typeof(modules) = 'array' AND jsonb_array_length(modules) > 0)
);

CREATE TABLE ota_admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_key text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  previous_data jsonb NOT NULL,
  data jsonb NOT NULL
);
CREATE INDEX ota_admin_audit_document_idx ON ota_admin_audit (document_key, id DESC);

INSERT INTO ota_configuration (modules) VALUES ($configuration$
[
  {
    "id": "1.1",
    "name": "门店资质",
    "options": [
      {
        "id": 1,
        "title": "本地自营门店",
        "question": "是否有本地自营门店？开店多久了？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 2,
        "title": "营业执照与资质",
        "question": "能否提供营业执照？公司资质如何？",
        "imageUrl": "/ota/configuration/2.jpg"
      }
    ]
  },
  {
    "id": "1.2",
    "name": "团队配置",
    "options": [
      {
        "id": 3,
        "title": "服务人员配置",
        "question": "团队配置有哪些？（婚礼策划师、管家、花艺师、搭建师、化妆师、摄影、摄像、牧师、主持人）",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 4,
        "title": "团队归属与人员指定",
        "question": "团队是自营还是外包？能否指定人员？不满意能否更换？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 5,
        "title": "团队配置报价",
        "question": "团队配置对应的价格？",
        "imageUrl": "/ota/configuration/1.jpg"
      }
    ]
  },
  {
    "id": "1.3",
    "name": "费用透明",
    "options": [
      {
        "id": 6,
        "title": "额外费用",
        "question": "有无隐形消费？是否有任何其他可能的额外费用？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 7,
        "title": "活动与优惠",
        "question": "有没有活动价格？现在有什么优惠？",
        "imageUrl": "/ota/configuration/3.jpg"
      }
    ]
  },
  {
    "id": "1.4",
    "name": "沟通流程",
    "options": [
      {
        "id": 8,
        "title": "婚礼流程与音乐",
        "question": "能否提前沟通婚礼细节、流程、BGM？能否提供婚礼流程表？",
        "imageUrl": "/ota/configuration/4.jpg"
      }
    ]
  },
  {
    "id": "1.5",
    "name": "食住交通",
    "options": [
      {
        "id": 9,
        "title": "酒店住宿",
        "question": "是否含酒店住宿？几天几晚？住宿环境？旺季是否需补差价？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 10,
        "title": "婚房布置",
        "question": "是否包含婚房布置？具体布置什么？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 11,
        "title": "接机与试纱接送",
        "question": "是否提供接机服务？几次？试婚纱是否支持接送？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 12,
        "title": "新人用车",
        "question": "是否包含新人外出用车？什么车？几人座？过路费、燃油费、停车费、司机是否需单独付费？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 13,
        "title": "新人拍摄日餐食",
        "question": "是否包含新人拍摄日餐食？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 14,
        "title": "工作人员食宿与交通",
        "question": "是否需要管工作人员住宿及餐食？是否包含工作人员车马费、设备材料运输费、门票费？",
        "imageUrl": "/ota/configuration/2.jpg"
      }
    ]
  },
  {
    "id": "2.1",
    "name": "婚礼场地",
    "options": [
      {
        "id": 15,
        "title": "场地独家使用",
        "question": "场地是否独家自营？同一天会不会有其他新人？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 16,
        "title": "备选场地与环境",
        "question": "有哪些场地选择？场地位于山脚还是山上？周边环境如何？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 17,
        "title": "场地门票与交通费",
        "question": "是否要自付场地费用、门票、景区内缆车、电瓶车等？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 18,
        "title": "场地时长与超时费",
        "question": "场地可使用多久？超时怎么收费？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 19,
        "title": "场地私密性",
        "question": "场地周围有没有游客或其他人员干扰？多远距离内无干扰？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 20,
        "title": "全景视频",
        "question": "是否有场地360°全景视频可供查看？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 21,
        "title": "其他自费项目",
        "question": "其他自费项目有哪些？（自付还是包括工作人员一起？）",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 22,
        "title": "仪式行程与彩排",
        "question": "具体行程？几点举行？彩排环节？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 23,
        "title": "宾客人数与观礼费",
        "question": "是否可以带客人？有没有观礼费？宾客人数有限制吗？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 24,
        "title": "蛋糕香槟与特殊道具",
        "question": "蛋糕、香槟、道具需要自行准备吗？若增加羊驼等特殊道具需多少费用？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 25,
        "title": "备用场地与改期",
        "question": "万一下雨或大风，有没有备用室内场地？改期是否需额外费用？（一定要写进合同）",
        "imageUrl": "/ota/configuration/1.jpg"
      }
    ]
  },
  {
    "id": "2.2",
    "name": "婚礼布置与氛围",
    "options": [
      {
        "id": 26,
        "title": "布置定制与设计图",
        "question": "是固定搭建还是可定制？能否带图定制？会出设计图吗？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 27,
        "title": "鲜花比例",
        "question": "布置用的是真花还是仿真花？鲜花占比多少？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 28,
        "title": "布置与设备清单",
        "question": "包含哪些布置？（大背景、路引花、地花、桌椅、迎宾牌、异形镜、誓言卡、手捧花、胸花、手腕花、音响话筒）",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 29,
        "title": "花瓣雨与泡泡机",
        "question": "是否有花瓣雨、泡泡机、香槟？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 30,
        "title": "视频直播",
        "question": "是否支持新人自己进行视频直播？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 31,
        "title": "自带拍摄道具",
        "question": "是否可以加入自己喜欢的拍摄道具？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 32,
        "title": "现场布置参考",
        "question": "布置效果有没有现场图片可以提前看？",
        "imageUrl": "/ota/configuration/4.jpg"
      }
    ]
  },
  {
    "id": "2.3",
    "name": "服装化妆造型",
    "options": [
      {
        "id": 33,
        "title": "服装与妆造套数",
        "question": "男女士分别几套服装、几套妆造？（一般含主纱+轻纱+便服3套，便装自己带更合身）",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 34,
        "title": "服装分区与加价",
        "question": "服装是否有区域限制？想穿好看款式是否需加钱？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 35,
        "title": "试妆试纱",
        "question": "提前试妆、试婚纱是否额外收费？在哪试？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 36,
        "title": "晨袍拍摄",
        "question": "酒店环境是否支持晨袍拍摄？晨袍是否需自带？是否额外收费？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 37,
        "title": "家人服饰与化妆",
        "question": "是否提供家人服饰及化妆？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 38,
        "title": "化妆品与配饰费",
        "question": "化妆品、饰品、手捧花等配饰道具是否需额外付费？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 39,
        "title": "礼服清洁费与押金",
        "question": "礼服是否需要支付清洁费或押金？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 40,
        "title": "敬茶环节",
        "question": "是否支持敬茶？",
        "imageUrl": "/ota/configuration/4.jpg"
      }
    ]
  },
  {
    "id": "2.4",
    "name": "核心服务团队（摄影、摄像、化妆、主持）",
    "options": [
      {
        "id": 41,
        "title": "服务时长与场景数",
        "question": "整体服务时长？一天能拍几个场景？超时如何收费？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 42,
        "title": "主持沟通与彩排",
        "question": "是否有彩排？能否提前与主持人沟通仪式环节？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 43,
        "title": "牧师指定与费用",
        "question": "是否可以指定牧师？牧师是否需加钱？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 44,
        "title": "化妆师跟妆",
        "question": "化妆师是否全流程跟妆？工作时长？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 45,
        "title": "摄影师归属与指定",
        "question": "摄影师是自营还是合作？可否指定？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 46,
        "title": "拍摄机位与航拍",
        "question": "机位有多少个？（几摄影几摄像？摄像机是否为专业6K？）是否有航拍？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 47,
        "title": "夜景与日照金山",
        "question": "拍摄夜景或日照金山是否加价？",
        "imageUrl": "/ota/configuration/3.jpg"
      }
    ]
  },
  {
    "id": "2.5",
    "name": "拍摄细节",
    "options": [
      {
        "id": 48,
        "title": "拍摄与化妆时长",
        "question": "一般拍摄时长和化妆时长分别是多久？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 49,
        "title": "一对一服务",
        "question": "是否一对一服务？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 50,
        "title": "原片预览与现场补拍",
        "question": "拍完能不能马上看原片？不满意可以当场提出补拍吗？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 51,
        "title": "花絮短片",
        "question": "是否有拍摄花絮短片赠送？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 52,
        "title": "拍摄日接送与午餐",
        "question": "拍摄当天是否包接送？午饭是否包含？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 53,
        "title": "重拍与改期",
        "question": "拍完不满意可否重拍？若临时计划有变，要改期怎么办？",
        "imageUrl": "/ota/configuration/1.jpg"
      }
    ]
  },
  {
    "id": "2.6",
    "name": "交付内容",
    "options": [
      {
        "id": 54,
        "title": "精修照片数量",
        "question": "精修照片数量是多少张？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 55,
        "title": "婚礼成片时长",
        "question": "婚礼成片时长预计多久？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 56,
        "title": "套餐底片与精修",
        "question": "套餐内包含的底片数量？所有底片及精修是否全部赠送？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 57,
        "title": "电子请柬",
        "question": "是否提供电子请柬制作服务？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 58,
        "title": "婚礼拍摄花絮",
        "question": "是否会制作并提供婚礼拍摄花絮？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 59,
        "title": "交付时间、方式与格式",
        "question": "底片和视频素材预计何时交付？交付方式（U盘、邮箱、网盘）？格式是什么？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 60,
        "title": "相册相框与邮费",
        "question": "套餐是否包含相册、相框等成品？是否包邮？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 61,
        "title": "精修修改次数",
        "question": "若对精修效果不满意，是否能修改至满意？修改次数是否有限制？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 62,
        "title": "加修照片费用",
        "question": "若额外增加精修照片，每张收费多少？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 63,
        "title": "增购底片费用",
        "question": "若有增加底片数量的需求，收费标准是怎样的？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 64,
        "title": "选片时间与加急",
        "question": "拍摄完成后多久可以选片？能否加急？额外收费吗？",
        "imageUrl": "/ota/configuration/4.jpg"
      }
    ]
  },
  {
    "id": "2.7",
    "name": "付款与合同",
    "options": [
      {
        "id": 65,
        "title": "定金与尾款",
        "question": "付款方式？定金和尾款比例？尾款什么时候支付？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 66,
        "title": "对公、第三方与分期",
        "question": "是否对公支付？能否第三方付款？能否分期？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 67,
        "title": "纸质合同与条款调整",
        "question": "是否有纸质合同？合同内容是否可以调整？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 68,
        "title": "线上签约与公章",
        "question": "合同是否线上签？是否加盖公章？",
        "imageUrl": "/ota/configuration/4.jpg"
      },
      {
        "id": 69,
        "title": "合同报价与材料费",
        "question": "合同方案和报价是否清楚？会不会在材料上随意加价？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 70,
        "title": "合同与定金顺序",
        "question": "先交定金还是先看合同？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 71,
        "title": "违约、退款与改期",
        "question": "双方违约赔付金额？交了定金后能否退款或改期？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 72,
        "title": "备用方案与保险",
        "question": "合同是否有规避风险的 Plan B？是否有保险？",
        "imageUrl": "/ota/configuration/4.jpg"
      }
    ]
  },
  {
    "id": "2.8",
    "name": "时间节点与售后",
    "options": [
      {
        "id": 73,
        "title": "拍摄有效期",
        "question": "交了定金后，拍摄有效期是多久？",
        "imageUrl": "/ota/configuration/1.jpg"
      },
      {
        "id": 74,
        "title": "恶劣天气改期",
        "question": "遇到恶劣天气等不可抗力，能否免费改期？",
        "imageUrl": "/ota/configuration/2.jpg"
      },
      {
        "id": 75,
        "title": "精修交付时间",
        "question": "精修照片预计多久交付？",
        "imageUrl": "/ota/configuration/3.jpg"
      },
      {
        "id": 76,
        "title": "售后处理",
        "question": "后期不满意怎么办？",
        "imageUrl": "/ota/configuration/4.jpg"
      }
    ]
  }
]
$configuration$::jsonb);

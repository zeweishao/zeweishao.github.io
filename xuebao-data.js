/*
 * 雪宝游记 · 内容数据（浏览器和 api/xuebao.js 共用）
 * tier: 1 普通 / 2 少见 / 3 稀有。art: 明信片图片是否已生成（定时任务生成后改为 true）。
 * meet: 这个地方更容易遇到的鸣潮角色（id 对应 CHARS）。
 */
(function (root) {
  const DESTS = [
    { id: "hz-snow", tier: 1, place: "杭州·断桥残雪", gift: "一小瓶断桥的雪", giftNote: "放在瓶子里就不会化了。",
      story: "雪雪，我回了一趟杭州。断桥上的雪薄薄一层，我一步一步踩过去，回头一看，脚印歪歪扭扭的，像在写你的名字。我装了一小瓶雪带给你，放进瓶子里它就不会化了，就像我想你这件事。" },
    { id: "hz-tea", tier: 1, place: "杭州·龙井村", gift: "一小包手炒龙井", giftNote: "阿婆说要用八十度的水泡。",
      story: "今天在龙井村跟着阿婆学炒茶，锅好烫，我的手心红红的，一直在吹。阿婆说我炒得太急了，茶叶要慢慢来。我想了想，好的东西大概都要慢慢来，比如等你醒来。" },
    { id: "sz-pingjiang", tier: 1, place: "苏州·平江路", gift: "一把雪花团扇", giftNote: "扇面上绣的是雪花，不是梅花。",
      story: "平江路的小河很窄，乌篷船晃呀晃。隔壁茶馆在唱评弹，我听懂了一半，另一半是软软的调子。船夫问我一个人来的吗，我说不是，有人在很远的地方等我回去讲给她听。" },
    { id: "sh-wukang", tier: 1, place: "上海·武康路", gift: "一片梧桐叶书签", giftNote: "压得平平的，夹在书里刚好。", meet: "lockelock",
      story: "武康路的梧桐叶落了一地，我追着一片叶子走了一整个下午，它总在我快要抓到的时候又飞走。最后它落在了我的帽子上，好像在说：给你，带回去给她吧。" },
    { id: "nj-plane", tier: 1, place: "南京·中山陵", gift: "一颗雨花石", giftNote: "泡在水里会更好看。",
      story: "中山陵的梧桐大道一路金黄，我骑车冲下坡的时候，风把马尾吹得乱七八糟。在路边捡到一颗雨花石，花纹像一小片晚霞，我觉得你会喜欢。" },
    { id: "bj-hutong", tier: 1, place: "北京·胡同", gift: "一串糖葫芦挂件", giftNote: "不能吃，但是永远不会化。",
      story: "我坐在胡同的四合院门口吃糖葫芦，头顶突然呜呜地响，吓得我差点把糖葫芦掉了。大爷笑着说那是鸽哨。原来鸽子飞过的时候会唱歌，下次我录给你听。" },
    { id: "xa-wall", tier: 1, place: "西安·城墙", gift: "一个兵马俑冰箱贴", giftNote: "表情很严肃，但其实很可爱。",
      story: "我在西安城墙上骑车绕了一整圈，腿都酸了。晚上去回民街，吃了一个肉夹馍、半碗凉皮，还有一串烤得滋滋响的东西。城墙上的灯一盏盏亮起来，像在给我数回家的路。" },
    { id: "cd-panda", tier: 1, place: "成都·熊猫基地", gift: "一只熊猫毛绒发卡", giftNote: "戴上它就是熊猫的朋友了。",
      story: "雪雪，我被熊猫欺负了！我只是把零食袋子拿出来，它就慢吞吞地伸手抢走了，还看着我嚼。我气鼓鼓的，可它实在太圆了，最后我只好原谅它。" },
    { id: "cq-rail", tier: 1, place: "重庆·李子坝", gift: "一张轻轨车票", giftNote: "车票的终点写着：回家。",
      story: "我站在李子坝看轻轨从楼里穿过去，轰的一下，好像整栋楼在吃面条。晚上的洪崖洞亮得像童话里的城堡，我在桥上站了好久，想着要是你也在旁边就好了。" },
    { id: "cs-tea", tier: 1, place: "长沙·坡子街", gift: "一只奶茶杯盖", giftNote: "杯子太大带不回来，只带回了盖子。",
      story: "长沙的奶茶要排好长的队，我排了一个小时，前面的人说这很正常。终于拿到的时候，我第一口就想到了你，你一定会把珍珠留到最后吃。" },
    { id: "xm-cat", tier: 1, place: "厦门·鼓浪屿", gift: "一张猫咪邮戳明信片", giftNote: "邮戳是一只猫爪印。",
      story: "鼓浪屿的小巷像迷宫，一只橘猫说要给我带路，结果带着我绕错了三次。最后它在一家邮局门口趴下不走了，我就顺便在那里给你寄了这张明信片。" },
    { id: "qd-sea", tier: 1, place: "青岛·八大关", gift: "一枚海玻璃", giftNote: "被海浪磨了很多年，摸起来是圆的。", meet: "shorekeeper",
      story: "八大关的红屋顶配着蓝蓝的海，像一幅画。我掰了一块面包想喂海鸥，结果一群海鸥冲过来，把我整个面包都抢走了。在沙滩上捡到一枚海玻璃，绿绿的，像你笑起来的时候。" },
    { id: "dl-erhai", tier: 1, place: "大理·洱海", gift: "一顶扎染小帽", giftNote: "这顶系了绳子，不会再被吹跑。",
      story: "我骑车沿着洱海转圈，风好大，帽子被吹进了湖边的草丛里。一位阿姨帮我捡了回来，还送了我一顶扎染的新帽子，蓝蓝的，说这顶有绳子，不会再跑了。" },
    { id: "lj-drum", tier: 1, place: "丽江·古城", gift: "一只小手鼓", giftNote: "拍一下会咚咚响。",
      story: "丽江古城的太阳暖洋洋的，我坐在石板路边听人打手鼓，咚，咚咚，差点就睡着了。醒来的时候老板说我刚才在跟着节奏点头，我说那是在想你。" },
    { id: "jdz-cup", tier: 1, place: "景德镇·陶溪川", gift: "一只歪歪的杯子", giftNote: "是我自己捏的，留给你喝奶茶。", meet: "youhu",
      story: "我在景德镇捏了一只杯子，捏着捏着就歪了。老师说歪的也很好看，烧出来就是独一无二的。我给它上了你喜欢的颜色，以后你就用它喝奶茶吧。" },
    { id: "wy-sun", tier: 1, place: "婺源·篁岭", gift: "一小簸箕晒秋", giftNote: "辣椒、菊花和玉米，各放了一点点。", meet: "suisui",
      story: "篁岭的人把秋天晒在屋顶上：红红的辣椒、黄黄的菊花、金金的玉米，一层一层铺满了山。我也借了一个小簸箕，把一点点秋天装进去带给你。" },
    { id: "hs-cloud", tier: 1, place: "黄山·云海", gift: "一张云海日出照", giftNote: "太阳出来的那一秒拍的。",
      story: "我凌晨三点就开始爬山，冻得缩成一团。可是太阳从云海里冒出来的那一刻，整片云都变成了金色。我赶紧拍下来，觉得这一趟值了，因为可以给你看。" },
    { id: "gl-raft", tier: 1, place: "桂林·漓江", gift: "一只竹筏小模型", giftNote: "可以放在桌上，假装在漓江上。",
      story: "我坐着竹筏在漓江上漂，船夫让我掏出二十块钱对着山比一比，真的一模一样！江水绿得透亮，倒影里有两座山，我想要是有两个我们就好了。" },
    { id: "zjj-glass", tier: 1, place: "张家界·天门山", gift: "一枚勇气徽章", giftNote: "走完玻璃栈道才能拿到。",
      story: "天门山的玻璃栈道往下看是悬崖，我的腿一直在抖。后来我想，就当是在走向你吧，一步一步就走完了。工作人员给了我一枚勇气徽章，我觉得应该送给你。" },
    { id: "qz-flower", tier: 1, place: "泉州·蟳埔村", gift: "一朵簪花", giftNote: "可以别在头发上。",
      story: "蟳埔村的阿嬷们给我簪了一头的花，一朵一朵围成一个圆，我照镜子的时候都认不出自己了。她们说簪花是把美好戴在头上。我留了一朵最好看的给你。" },
    { id: "st-beef", tier: 1, place: "潮汕·汕头", gift: "一只牛肉丸挂件", giftNote: "捏一下会弹回来。",
      story: "在汕头一个晚上吃了三顿牛肉火锅，每一种部位都有名字，我一个都记不住，只记得每一口都好香。牛肉丸弹弹的，我给你带了一只不会坏的挂件版。" },
    { id: "gz-dimsum", tier: 1, place: "广州·早茶", gift: "一只小蒸笼", giftNote: "里面放了一张画的虾饺。",
      story: "广州的早茶从早上吃到中午，虾饺一口一个，凤爪啃得满手都是。旁边桌的婆婆说我吃相好可爱，还分了我一个流沙包。我也想这样陪你慢慢吃一顿早饭。" },
    { id: "sd-milk", tier: 1, place: "顺德", gift: "一只双皮奶小碗", giftNote: "碗底画着一颗小爱心。",
      story: "顺德的双皮奶又滑又甜，我吃了一碗、两碗、三碗，最后撑得走不动了，坐在路边看了好一会儿天空。如果你在，你一定会抢我的最后一口。" },
    { id: "hrb-ice", tier: 1, place: "哈尔滨·中央大街", gift: "一根中奖的冰棍棒", giftNote: "上面写着：再来一根。", meet: "feixue",
      story: "哈尔滨零下三十度，我在中央大街上吃马迭尔冰棍，牙齿都冻得打架了。吃完一看，冰棍棒上写着“再来一根”！我没舍得兑，带回来给你，等你来了我们一起吃。" },
    { id: "ly-lamp", tier: 1, place: "洛阳·应天门", gift: "一盏小宫灯", giftNote: "灯里装的是一颗小星星。", meet: "jinhsi",
      story: "我在洛阳换了一身汉服，提着一盏小宫灯在应天门下面走。城楼亮着金色的灯，像回到了很久很久以前。如果那时候也有你，我一定会提着灯去找你。" },
    { id: "tj-xiangsheng", tier: 1, place: "天津·五大道", gift: "一把小折扇", giftNote: "打开是空白的，等你写字。",
      story: "我在天津听了一场相声，笑得太大声，前排大爷回头夸我会捧场。散场后在五大道上散步，一栋栋小洋楼在路灯下面安安静静的，我一边走一边把段子背下来，回去讲给你听。" },
    { id: "wh-sakura", tier: 1, place: "武汉·东湖", gift: "一片樱花书签", giftNote: "是掉进热干面的那一片。",
      story: "东湖的樱花开得像粉色的云，风一吹，一片花瓣正好掉进我的热干面里。我没舍得吃掉它，洗干净做成了书签。春天的味道，有一点芝麻酱的香。" },
    { id: "gz-libo", tier: 1, place: "贵州·荔波小七孔", gift: "一瓶荔波蓝", giftNote: "瓶子里装的是那种蓝色。",
      story: "荔波的水绿得像假的，我一直以为是滤镜，伸手摸了一下，凉凉的，是真的。我装了一小瓶这种颜色带回来，蓝绿蓝绿的，你看到一定会说哇。" },
    { id: "dh-sand", tier: 2, place: "敦煌·鸣沙山", gift: "一小瓶鸣沙", giftNote: "摇一摇会沙沙响。",
      story: "我骑着骆驼走进沙漠，骆驼走得慢慢悠悠的。晚上躺在沙丘上数星星，数到一百就数乱了。沙子会唱歌，风一吹就嗡嗡地响。我装了一瓶沙子，你摇一摇，就能听到敦煌的星空。" },
    { id: "xj-kanas", tier: 2, place: "新疆·喀纳斯", gift: "一颗松果", giftNote: "是那只小松鼠没拿走的。",
      story: "喀纳斯的白桦林是金色的，一只小松鼠在树上跳来跳去，我追着它跑了好远。它掉了一颗松果，回头看了看我，好像在说送你了。我就替你收下啦。" },
    { id: "nm-grass", tier: 2, place: "内蒙古·呼伦贝尔", gift: "一只小马鞍挂件", giftNote: "马儿的名字叫小雪。", meet: "lupa",
      story: "在呼伦贝尔骑马，马儿跑起来的时候，草原一下子变得好大好大。跑着跑着我的一只鞋飞了出去，大家帮我在草里找了半天。那匹马的名字叫小雪，和你一样温柔。" },
    { id: "xz-namco", tier: 2, place: "西藏·纳木错", gift: "一条五彩经幡", giftNote: "上面写着一个关于你的愿望。",
      story: "纳木错的湖水蓝得发光，雪山就在湖的那一边。我跟着转湖的人慢慢走，在湖边挂了一条经幡，许了一个关于你的愿望。风会把它念给天上听。" },
    { id: "yn-terrace", tier: 2, place: "云南·元阳梯田", gift: "一面小镜子", giftNote: "照一照，里面有日出。",
      story: "元阳梯田在日出的时候，一层一层像镜子一样反着光，天空落进了每一块田里。我站在山坡上看了好久，觉得世界真的好大，可是我最想看的还是你。" },
    { id: "hn-sea", tier: 2, place: "海南·三亚", gift: "一枚贝壳", giftNote: "放在耳边可以听到海。", meet: "cantarella",
      story: "我在三亚第一次潜水，海底有好多珊瑚，一条小丑鱼游过来，在我的面镜上啄了一下，好像亲了我一口！上岸以后捡到一枚粉色的贝壳，你放在耳边听，里面有海。" },
    { id: "cbs-onsen", tier: 2, place: "长白山·天池", gift: "一颗温泉蛋", giftNote: "是用温泉煮熟的。",
      story: "长白山上好冷，我泡在温泉里，头发露在外面，结了一层白白的冰。温泉边上可以煮鸡蛋，我煮了两颗，一颗自己吃了，一颗留给你。" },
    { id: "fj-xiapu", tier: 2, place: "福建·霞浦", gift: "一只小渔船", giftNote: "木头做的，能浮在水上。",
      story: "霞浦的滩涂被分成一格一格的，太阳斜过来的时候，每一格都亮晶晶的，像一块块拼图。渔船慢慢开出去，我坐在岸边一直看，想把这种光也打包带回去。" },
    { id: "mh-aurora", tier: 3, place: "漠河·北极村", gift: "一封最北的信", giftNote: "盖着北极邮戳。",
      story: "雪雪，我在中国最北的地方看到了极光！绿色的光在天上一下一下地飘，像有人在天上写字。我在北极村的邮局给你写了一封信，盖了最北的邮戳。这是我离你最远的一次，也是最想你的一次。" },
    { id: "qh-salt", tier: 3, place: "青海·茶卡盐湖", gift: "一小瓶盐湖的天空", giftNote: "瓶子里有一朵云。",
      story: "茶卡盐湖像一面巨大的镜子，天空掉在了地上，我走在上面，像踩着云。我装了一小瓶湖水，透过瓶子看天，里面有一朵很小很小的云，送给你。" },
    { id: "sc-yading", tier: 3, place: "四川·稻城亚丁", gift: "一颗雪山形状的糖", giftNote: "舍不得吃也没关系。",
      story: "我爬到了牛奶海边上，雪山就在头顶，湖水是那种温柔的蓝色。我喘着气坐下来，觉得自己离天空好近。山脚下的小店卖雪山形状的糖，我买了一颗最像的。" }
  ];

  // 偶遇的鸣潮角色。line 用 {place} 代入地点。
  // 旅伴名单在 xuebao-chars.js（鸣潮 + 高能手办团，脚本生成）
  const CHARS = (typeof module === "object" && module.exports) ? require("./xuebao-chars.js") : (root.XUEBAO_CHARS || []);

  const LINES = {
    tap: ["今天也很想你哦。", "戳我干嘛呀～", "雪雪醒啦？", "我在这里，一直都在。", "嘿嘿。", "要不要听我讲路上的事？", "今天有没有好好吃饭？", "我刚刚在想你。"],
    pet: ["好舒服……再摸一下。", "头发被你摸乱啦。", "嘿嘿，喜欢。"],
    sleepy: ["呼……五分钟……", "梦见你了……", "Zzz……"],
    tea: ["这杯好甜，分你一口。", "珍珠留到最后吃。"],
    book: ["这本书里也有一个很想念别人的人。", "嘘，正看到好看的地方。"],
    away: ["我出门啦，", "去看看世界，回来讲给你听。"],
    back: ["我回来啦！快来看我带了什么！", "背包好重，都是给你的。"],
    wait: ["东西都给你带回来了，就等你啦。", "我在门口等你。"]
  };

  // 天气：按纽约时间分时段刷新。夜里（19:00–6:00）是星夜；白天三个时段按日期+时段在晴、樱花、下雨里抽，两个人看到的一样。
  const WEATHERS = {
    sunny: { name: "晴", line: "今天天气好好，阳光晒进来了。" },
    blossom: { name: "花开", line: "窗外的花开了，风一吹就飘进来。" },
    rainy: { name: "下雨", line: "外面在下雨，在屋里点着灯最舒服。" },
    snowy: { name: "下雪", line: "下雪啦！花园里白白的，好想堆个雪人。" },
    night: { name: "星夜", line: "天黑啦，星星都出来了。" }
  };
  function weatherAt(t = Date.now()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", hourCycle: "h23" })
      .formatToParts(new Date(t)).map((p) => [p.type, p.value]));
    const h = Number(parts.hour) % 24;
    if (h < 6 || h >= 19) return { id: "night", slot: "night", ...WEATHERS.night };
    const slot = h < 10 ? "morning" : h < 14 ? "noon" : "afternoon";
    let x = 2166136261; for (const c of `${parts.year}${parts.month}${parts.day}${slot}`) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; }
    const r = (x % 1000) / 1000;
    // 冬天（11 月到 2 月）会下雪
    const winter = [11, 12, 1, 2].includes(Number(parts.month));
    const id = winter ? (r < 0.42 ? "sunny" : r < 0.52 ? "blossom" : r < 0.7 ? "rainy" : "snowy") : r < 0.5 ? "sunny" : r < 0.75 ? "blossom" : "rainy";
    return { id, slot, ...WEATHERS[id] };
  }

  // ---------- 樱花许愿：每次往许愿池投一枚硬币（¥5），抽一张愿望签，签挂到许愿树上；签运好时还带一件樱花礼物 ----------
  // luck：签运。p 是抽到的概率，gift 是这一签带礼物的概率（礼物抽完以后就只给签）
  const WISH_LUCK = [
    { id: "daikichi", name: "大吉", p: 0.14, gift: 1, color: "#d2394f" },
    { id: "chukichi", name: "中吉", p: 0.3, gift: 0.5, color: "#e0704d" },
    { id: "shokichi", name: "小吉", p: 0.38, gift: 0.25, color: "#c98a2e" },
    { id: "kichi", name: "吉", p: 0.18, gift: 0.12, color: "#8b7a5a" }
  ];
  const WISH_CARDS = [
    { id: "peace", title: "平安", line: "愿每次出发都顺利，愿每一条回家的路上都亮着灯。" },
    { id: "meet", title: "重逢", line: "樱花开的时候，想和你在同一棵树下见面。" },
    { id: "dream", title: "好梦", line: "今晚把烦恼交给风，留一瓣花给梦里的你。" },
    { id: "spring", title: "来年", line: "愿明年春天，我们也记得给彼此留一个愿望。" },
    { id: "courage", title: "勇气", line: "愿你喜欢的事，都有勇气再试一次。" },
    { id: "home", title: "归途", line: "不论去了多远，记得小屋永远有你的位置。" },
    { id: "health", title: "安康", line: "愿你按时吃饭，好好睡觉，不舒服的时候有人在身边。" },
    { id: "sunny", title: "晴天", line: "愿你想出门的每一天，都刚好是晴天。" },
    { id: "slow", title: "慢慢来", line: "不着急，好的东西都在路上，慢慢走就好。" },
    { id: "loved", title: "偏爱", line: "愿你永远是被偏爱的那一个，不用懂事，也会被好好喜欢。" },
    { id: "sweet", title: "甜甜", line: "愿今天的奶茶刚好三分糖，愿今天的你刚好开心。" },
    { id: "star", title: "星光", line: "愿你抬头的时候，总有一颗星星在替我看着你。" },
    { id: "wish", title: "如愿", line: "你偷偷许过的那些愿望，愿它们一个一个都实现。" },
    { id: "together", title: "团圆", line: "愿想见的人都能见到，愿每个节日都不用隔着屏幕。" },
    { id: "free", title: "自在", line: "愿你做自己喜欢的样子，不用讨好谁。" },
    { id: "luck", title: "好运", line: "今天的好运已经装进口袋，记得摸一摸。" },
    { id: "miss", title: "想你", line: "风吹过来的时候，就当是我在想你。" },
    { id: "brave", title: "不怕", line: "愿你走夜路不怕黑，因为我在电话那头。" },
    { id: "bloom", title: "花开", line: "愿你像这棵树一样，每年春天都开得好好的。" },
    { id: "promise", title: "约定", line: "说好了要一起去看的地方，一个都不能少。" }
  ];
  // 泽泽一开始替雪雪挂好的几块绘马（不花钱，第一次走到树下就能读）
  const WISH_SEED = [
    { card: "peace", luck: "daikichi", by: "泽" }, { card: "meet", luck: "chukichi", by: "泽" },
    { card: "loved", luck: "daikichi", by: "泽" }, { card: "promise", luck: "shokichi", by: "泽" }
  ];
  const WISH_GIFTS = [
    { id: "blossom", icon: "🌸", name: "压花书签", note: "两枚花瓣压在透明纸里，一枚给你，一枚留给我。" },
    { id: "bell", icon: "🎐", name: "樱雨风铃", note: "风一吹，就像花瓣落在檐下。" },
    { id: "ticket", icon: "🎟️", name: "春日车票", note: "终点写着「下次一起去的地方」。" },
    { id: "charm", icon: "🧧", name: "平安御守", note: "红绳折了三回，刚好系在背包上。" },
    { id: "lantern", icon: "🏮", name: "微光纸灯", note: "灯罩上印着一枝才开的樱花。" },
    { id: "note", icon: "💌", name: "樱树下的信", note: "等下次见面，我们再一起拆开。" },
    { id: "dango", icon: "🍡", name: "三色团子", note: "粉、白、绿，像樱花季的三种颜色。" },
    { id: "hairpin", icon: "🌺", name: "樱花发夹", note: "别在灰绿色的头发上，一定很好看。" },
    { id: "umbrella", icon: "🌂", name: "樱花纸伞", note: "下雨的时候撑开，伞面上会落一场小小的花雨。" },
    { id: "snowglobe", icon: "🔮", name: "樱花水晶球", note: "摇一摇，里面就下起粉色的雪。" },
    { id: "kite", icon: "🪁", name: "春风纸鸢", note: "线的另一头，一直在我手里。" },
    { id: "ring", icon: "💍", name: "草编戒指", note: "先用这个占个位置，以后换真的。" }
  ];
  // ---------- 睡莲池钓鱼：鱼饵 ¥5 一竿，每天 20 竿；钓上来的鱼按价卖进存钱罐（不算在每周 520 里） ----------
  // 稀有度：权重、完美区间占进度条多高（越稀有越窄）、鱼在条上跑多快。
  // 各档内等概率抽鱼。
  const FISH_TIERS = [
    { id: 1, name: "普通", w: 0.38, zone: 0.36, speed: 0.45, color: "#9aa5b1" },
    { id: 2, name: "少见", w: 0.33, zone: 0.31, speed: 0.60, color: "#5b9bd5" },
    { id: 3, name: "稀有", w: 0.21, zone: 0.27, speed: 0.76, color: "#a66ad6" },
    { id: 4, name: "传说", w: 0.08, zone: 0.23, speed: 0.92, color: "#e0a325" }
  ];
  const COMPANION_FISH_PRICE = 6.66;
  const FISH = [
    { id: "shrimp", tier: 1, name: "小虾米", price: 1, cm: [3, 6], c: ["#f4b8a0", "#e98a6f"], note: "一只透明的小虾，钳子还在挥。池塘里最多的小居民，常常被当成鱼饵的“同行”。" },
    { id: "minnow", tier: 1, name: "麦穗鱼", price: 3, cm: [6, 10], c: ["#c9c6b4", "#8d8a76"], note: "身上一排小黑点，像撒了把芝麻。成群结队地在浅水里打转，胆子很小。" },
    { id: "crucian", tier: 1, name: "小鲫鱼", price: 3, cm: [8, 14], c: ["#c7c3a8", "#9b9670"], note: "圆滚滚的小家伙，最爱在睡莲叶底下打盹。" },
    { id: "whitebait", tier: 1, name: "白条", price: 4, cm: [10, 16], c: ["#e6ecf0", "#a9b6bf"], note: "一道银光，游得飞快。一眨眼就从这头窜到了那头。" },
    { id: "loach", tier: 1, name: "泥鳅", price: 4, cm: [10, 18], c: ["#b39a70", "#7a6646"], note: "滑溜溜的，差点从手里溜走。下雨前会在水里翻来翻去。" },
    { id: "carp", tier: 1, name: "鲫鱼", price: 5, cm: [14, 22], c: ["#c4b78f", "#8f8260"], note: "个头不小，沉甸甸的。池塘里的老住户，见过好几场雪。" },
    { id: "tilapia", tier: 1, name: "罗非鱼", price: 5, cm: [15, 24], c: ["#8fa0a8", "#5d6d75"], note: "鳍上有一圈细细的花纹，脾气倔，咬钩就不松口。" },
    { id: "grass", tier: 1, name: "草鱼", price: 6, cm: [20, 35], c: ["#a3b07c", "#6d7a4c"], note: "力气好大，钓上来手都酸了。最爱啃池边的水草。" },
    { id: "koi", tier: 2, name: "红白锦鲤", price: 7, cm: [20, 34], c: ["#ffffff", "#e8503a"], note: "红白两色，像一朵游动的山茶。据说钓到它这一天会有好事。" },
    { id: "goldfish", tier: 2, name: "小金鱼", price: 6, cm: [6, 12], c: ["#f6a53a", "#e06b1f"], note: "尾巴像一条飘起来的纱裙，游起来一扭一扭的。" },
    { id: "catfish", tier: 2, name: "黄颡鱼", price: 7, cm: [14, 22], c: ["#d8b44a", "#7a5a22"], note: "会“嘎嘎”地叫，像在抗议。胡子比脾气还长。" },
    { id: "mandarin", tier: 2, name: "鳜鱼", price: 8, cm: [18, 30], c: ["#c9b36a", "#5f4e2a"], note: "桃花流水鳜鱼肥。背上的刺很扎手，要小心拿。" },
    { id: "trout", tier: 2, name: "虹鳟", price: 7, cm: [18, 30], c: ["#c8cfd6", "#e1788a"], note: "身侧一道彩虹色的光，太阳底下会闪。" },
    { id: "perch", tier: 2, name: "鲈鱼", price: 7, cm: [20, 32], c: ["#b9c2a6", "#56604a"], note: "背上的刺立起来，很神气。是池塘里的小霸王。" },
    { id: "crayking", tier: 2, name: "小龙虾王", price: 7, cm: [12, 18], c: ["#e0533c", "#9c2a1e"], note: "钳子比脑袋还大，头顶好像还戴着一顶小王冠，很不服气。" },
    { id: "sakurakoi", tier: 3, name: "樱吹雪锦鲤", price: 9, cm: [24, 38], c: ["#fde3ea", "#f08ca8"], note: "只在樱花落进池子的那几天出现。一甩尾，就卷起一阵花瓣雪——看见它的人，会想起最喜欢的那个人。" },
    { id: "peacock", tier: 3, name: "孔雀翎鱼", price: 8, cm: [8, 14], c: ["#5fb4e6", "#2f9a7a"], note: "一开屏，尾巴上就睁开几十只“眼睛”。爱漂亮，每次被钓上来都要先摆个造型。" },
    { id: "moonlantern", tier: 3, name: "月影灯笼鱼", price: 9, cm: [10, 16], c: ["#2c2f6e", "#f6d77a"], note: "额前提着一盏小灯笼，夜里在池底给迷路的小鱼照路。鳍是一弯一弯的新月。" },
    { id: "starkoi", tier: 3, name: "星河锦鲤", price: 9, cm: [30, 48], c: ["#2c3a6e", "#f6e27a"], note: "身上落满了星星，尾巴拖着一条小银河。传说它游过的地方，第二天都是晴天。" },
    { id: "shorebutterfly", tier: 3, name: "守岸蝶尾鱼", companion: "守岸人", price: COMPANION_FISH_PRICE, cm: [16, 26], c: ["#e5e6fb", "#7770b6"], note: "爱停在睡莲叶的影子里。她每摆一下蝶尾，蓝白色的鳍上就亮起几颗金星，像在替晚归的小鱼指路。" },
    { id: "camelliatail", tier: 3, name: "红椿花尾鱼", companion: "椿", price: COMPANION_FISH_PRICE, cm: [14, 24], c: ["#ffe5df", "#c94450"], note: "一靠近就会溜走，等你转过头，她又从浮萍间探出脸来。游快了，花瓣似的尾鳍就在水里一层层打开。" },
    { id: "jadecloudkoi", tier: 3, name: "流云玉鳞鲤", companion: "今汐", price: COMPANION_FISH_PRICE, cm: [25, 40], c: ["#e6f6ef", "#73a99f"], note: "常在天刚亮时沿着池边慢慢游。白鳍拖着一丝淡金，拐弯时像两片云舒展开来。" },
    { id: "changliflare", tier: 3, name: "离火翎鱼", companion: "长离", price: COMPANION_FISH_PRICE, cm: [18, 29], c: ["#ffd4aa", "#d36943"], note: "最爱在石子排成的小方格里绕弯。尾鳍分成几缕火羽，游过水面会留下一道转瞬即逝的橘光。" },
    { id: "cartethyiatide", tier: 3, name: "冠潮帆鱼", companion: "卡提希娅", price: COMPANION_FISH_PRICE, cm: [19, 31], c: ["#e4f5f8", "#4a6ba9"], note: "会迎着水面的小浪游过去。蓝色背鳍一扬，就像池子里升起了一张小帆。" },
    { id: "cantarellaveil", tier: 3, name: "幽兰纱尾鱼", companion: "坎特蕾拉", price: COMPANION_FISH_PRICE, cm: [17, 28], c: ["#e7d5f5", "#69508d"], note: "喜欢绕着池底最圆的那块石头游。紫色尾鳍会一层层散开，像一朵在水里悄悄开的花。" },
    { id: "phoebesun", tier: 3, name: "金铃日轮鱼", companion: "菲比", price: COMPANION_FISH_PRICE, cm: [12, 21], c: ["#fff1ba", "#506fba"], note: "晴天会浮到浅水里晒太阳。圆圆的金尾巴拍一下，倒映在水里的光就碎成了小圈。" },
    { id: "luparacer", tier: 3, name: "赤哨疾尾鱼", companion: "露帕", price: COMPANION_FISH_PRICE, cm: [19, 30], c: ["#ed7391", "#73324e"], note: "谁在池边划水，她就追着那道水纹跑。两尖的赤尾窜出去时，像一面被风扯直的小旗。" },
    { id: "rocciaribbon", tier: 3, name: "幻戏彩绸鱼", companion: "洛可可", price: COMPANION_FISH_PRICE, cm: [13, 22], c: ["#ec9acd", "#6361a0"], note: "会躲在两片睡莲叶之间，只露出一截彩色尾巴。以为找到她的时候，她已经从另一边游出来了。" },
    { id: "frolovalull", tier: 3, name: "绯音回游鱼", companion: "弗洛洛", price: COMPANION_FISH_PRICE, cm: [16, 27], c: ["#bdcddd", "#a9465e"], note: "爱在傍晚绕着池边慢悠悠地打圈。她一回身，两条绯红尾鳍就在水里画出一高一低的弧线。" },
    { id: "dragon", tier: 4, name: "金鳞龙鲤", price: 10, cm: [60, 90], c: ["#f6c84a", "#c8531e"], note: "跃过龙门的那一条，已经长出了龙角和龙须，周身绕着祥云。能钓到它，是老天特别偏心你。" },
    { id: "phoenix", tier: 4, name: "凤羽仙鱼", price: 10, cm: [50, 80], c: ["#ff7a45", "#f6c84a"], note: "带着凤凰的血统，尾羽像燃着一团温柔的火。据说它一出水，池边的花会一起开。" },
    { id: "duckgod", tier: 4, name: "鸭神", price: 10, cm: [20, 30], c: ["#ffd84a", "#f39b2a"], note: "传说是绘梨衣的小黄鸭成了仙，头顶光环、背上长着小翅膀，会“嘎”地一声保佑你。" }
  ];
  const FISH_BAIT = 5, FISH_DAILY = 20;
  const api = { DESTS, CHARS, WISH_CARDS, WISH_GIFTS, WISH_LUCK, WISH_SEED, WISH_COST: 5, FISH, FISH_TIERS, FISH_BAIT, FISH_DAILY, OUTFITS: ["miko", "xmas", "ice"], OUTFIT_START: ["miko"], OUTFIT_DROPS: ["ice"], LINES, WEATHERS, weatherAt, TRIP_HOURS: 5, MAX_READY: 3, WEEK_CAP: 520, FRAG_TARGET: 99 };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.XUEBAO_DATA = api;
})(typeof window !== "undefined" ? window : globalThis);

import type { EngineeringCategory } from '../types/vocabulary';

export interface EverydayTurn {
  partner: string;
  partnerZh: string;
  goal: string;
  sample: string;
  sampleZh: string;
  alternative: string;
  tip: string;
  transfer: string;
}

export interface EverydayScenario {
  id: string;
  category: EngineeringCategory;
  title: string;
  situation: string;
  role: string;
  turns: EverydayTurn[];
}

type TurnRow = [partner: string, partnerZh: string, goal: string, sample: string, sampleZh: string, alternative: string, tip: string, transfer: string];
function scene(id: string, category: EngineeringCategory, title: string, situation: string, role: string, rows: TurnRow[]): EverydayScenario {
  return { id, category, title, situation, role, turns: rows.map(([partner, partnerZh, goal, sample, sampleZh, alternative, tip, transfer]) => ({ partner, partnerZh, goal, sample, sampleZh, alternative, tip, transfer })) };
}

export const EVERYDAY_SCENARIOS: EverydayScenario[] = [
  scene('restaurant', 'daily-food', '在餐厅点餐', '你来到一家餐厅，准备点餐、说明口味并结账。', '服务员', [
    ['Hi! Are you ready to order?', '您好！准备好点餐了吗？', '点一份鸡肉、一杯水，礼貌地提出要求。', "I'd like the chicken and a glass of water, please.", '我想要鸡肉和一杯水，谢谢。', "Could I have the chicken and some water, please?", "I'd like… 比 I want… 更柔和。", '把 chicken 改为 pasta，把 water 改为 tea，重新说一遍。'],
    ['Would you like the regular sauce or the spicy one?', '您要普通酱汁还是辣酱？', '选普通酱汁，并请对方把酱汁另放。', "The regular one, please. Could I have the sauce on the side?", '普通的，谢谢。能把酱汁另放吗？', "I'll have the regular sauce, on the side if possible.", 'on the side 指配料或酱汁单独放，不是坐在旁边。', '换成 salad dressing（沙拉酱），试着请店员另外装。'],
    ['How was everything? Can I get you anything else?', '一切还满意吗？还需要别的吗？', '表示餐点很好，不再加点，并请结账。', "Everything was great, thanks. Could we get the check, please?", '一切都很好，谢谢。能给我们账单吗？', "No, thank you. Could we have the bill?", '美式常说 check；bill 也能听懂。', '改成和朋友分别结账，用 separate checks。'],
  ]),
  scene('exchange', 'daily-shopping', '购买与退换衣服', '你想试穿一件衣服，并了解换码与退款方式。', '店员', [
    ['Can I help you find anything?', '您在找什么吗？', '说明想试一件深色夹克，问有没有中码。', "I'm looking for a dark jacket. Do you have this in a medium?", '我在找深色夹克。这件有中码吗？', "Do you have a medium in this jacket?", 'in a medium / in black 分别表示尺码和颜色。', '换成白衬衫、小码，重新问一次。'],
    ['How did it fit?', '穿起来合身吗？', '说明太紧，询问能否试大一码。', "It's a little too tight. Could I try the next size up?", '有点太紧了，我能试大一码吗？', "It doesn't quite fit. Do you have a larger size?", 'fit 强调合身；next size up 表示大一码。', '改成裤子太松，请求小一码。'],
    ['Would you prefer an exchange or a refund?', '您希望换货还是退款？', '选择退款，并询问是否能原路退回银行卡。', "I'd prefer a refund. Can it go back on my card?", '我更想要退款，能退回我的银行卡吗？', 'A refund, please. Could you refund it to the original card?', "prefer A to B；单独选择时 I'd prefer… 即可。", '换成希望换一件同样款式的黑色商品。'],
  ]),
  scene('transit', 'daily-transport', '地铁换乘与问路', '你在陌生城市寻找去博物馆的地铁线路。', '车站工作人员', [
    ['Where are you heading?', '您要去哪儿？', '说明要去博物馆，请教哪条线路能到。', "I'm heading to the museum. Which line should I take?", '我要去博物馆，该坐哪条线？', 'Which subway line goes to the museum, please?', 'heading to 是自然的口语，表示正在去往某处。', '把 museum 换成 airport，再问一次。'],
    ['Take the blue line and change at Central Station.', '坐蓝线，在中央车站换乘。', '确认在中央车站换乘绿线，并问站台。', 'So I transfer to the green line at Central Station, right? Which platform is it?', '所以我在中央车站换乘绿线，对吗？是哪个站台？', 'Do I change to the green line at Central? Where is the platform?', 'So…right? 可用于确认自己听懂的信息。', '换成红线、City Hall Station。'],
    ['You can use a contactless card or buy a ticket at the machine.', '您可刷非接触式卡，也可在机器购票。', '询问去博物馆的票价，确认是否需要再次付费。', 'How much is the fare to the museum? Do I pay again when I transfer?', '去博物馆票价多少？换乘时要再付费吗？', 'Is the transfer included in the fare?', 'fare 是交通票价；fee 是手续费或服务费。', '改成问机场的往返票价。'],
  ]),
  scene('hotel', 'daily-services', '酒店入住与房间问题', '你抵达酒店，确认预订并处理房间的小问题。', '酒店前台', [
    ['Good evening. Do you have a reservation?', '晚上好，您有预订吗？', '说明预订了两晚，名字是 Wei，请对方查一下。', "Yes, I have a reservation for two nights under the name Wei.", '是的，我以 Wei 的名字预订了两晚。', "I booked a room for two nights. The reservation is under Wei.", 'under the name… 用于说明预订姓名。', '换成三晚，预订人改成自己设定的名字。'],
    ['Your room is ready. Is there anything you need?', '房间已准备好，还有需要吗？', '询问无线网络密码及早餐时间。', "Could you tell me the Wi-Fi password and what time breakfast starts?", '能告诉我无线密码和早餐几点开始吗？', "What's the Wi-Fi password, and when is breakfast served?", 'Could you tell me… 后用陈述语序 what time breakfast starts。', '改成问退房时间与寄存行李。'],
    ["I'm sorry to hear that. What's the issue with your room?", '很抱歉，您的房间有什么问题？', '说明洗手池排水不畅，请对方安排检查。', "The bathroom sink isn't draining properly. Could someone take a look at it?", '浴室洗手池排水不畅，能请人来检查一下吗？', 'There seems to be a problem with the sink. Could you send someone to check it?', 'take a look at… 是请求查看问题的自然表达。', '改成淋浴没热水。'],
  ]),
  scene('appointment', 'daily-time', '预约与改时间', '你要预约一个服务时段，现有时间不合适，需要调整。', '预约接待员', [
    ['How can I help you today?', '今天有什么能帮您的？', '说明想预约下周三下午的时间。', "I'd like to make an appointment for next Wednesday afternoon.", '我想预约下周三下午。', 'Do you have any openings next Wednesday afternoon?', 'make an appointment；opening 在这里指空余时段。', '改成周五上午。'],
    ['We have an opening at three, but nothing before that.', '我们三点有空，之前没有空位。', '三点不方便，问四点半是否可以。', "Three doesn't work for me. Is four thirty available?", '三点我不方便，四点半有空位吗？', "Would four thirty work instead?", 'Does … work for you? 是确认时间是否合适。', '改成周六十点。'],
    ["Four thirty is fine. Shall I send you a confirmation?", '四点半可以。我给您发确认信息吗？', '请对方短信确认，并询问需要提前多少分钟到。', 'Yes, please send me a text. How early should I arrive?', '好的，请给我发短信。我该提前多久到？', 'A text would be great. Should I arrive a few minutes early?', 'How early…? 询问提前多久；what time…? 询问具体时刻。', '改成发邮件，并确认是否可以改期。'],
  ]),
  scene('friends', 'daily-social', '朋友邀约与婉拒', '朋友邀请你聚会，你既想保持礼貌，又需要调整安排。', '朋友', [
    ['A few of us are meeting for dinner on Friday. Want to join?', '周五我们几个人聚餐，想一起来吗？', '表达愿意，并问哪里见面、几点集合。', "I'd love to! Where and what time are we meeting?", '我很乐意！我们在哪里、几点见面？', 'Sounds great! When and where should I meet you?', "I'd love to 是回应邀请的自然表达。", '换成邀请周末去公园，询问在哪个入口集合。'],
    ['Would six o’clock work for you?', '六点你方便吗？', '说明六点有点早，请求改为七点。', "Six is a little early for me. Would seven work instead?", '六点对我来说有点早，改成七点可以吗？', 'Could we make it seven? I have something to finish first.', 'Could we make it…? 可柔和提出改时间。', '改成约上午十一点，建议十一点半。'],
    ['No problem. See you then!', '没问题，到时见！', '感谢对方配合，并约定稍后发消息。', "Thanks for being flexible. I'll text you later to confirm.", '谢谢你愿意调整。我晚点发短信确认。', "Great, thanks! I'll message you when I'm on my way.", 'on my way 表示在路上；text 作动词指发短信。', '试着改成临时不能来，礼貌拒绝并提出下次再约。'],
  ]),
  scene('clinic', 'daily-health', '就诊时描述不适', '你在普通门诊，用英文准确描述症状和病史。这里只练表达，不提供诊断。', '接诊人员', [
    ['What brings you in today?', '您今天因为什么来就诊？', '说明喉咙痛两天，昨天开始咳嗽。', "I've had a sore throat for two days, and I started coughing yesterday.", '我喉咙痛了两天，昨天开始咳嗽。', "My throat has been sore for two days, and I've had a cough since yesterday.", 'for + 时长；since + 起始时间。', '换成头痛一天、今早开始感到疲倦。'],
    ['Do you have any allergies or take any regular medication?', '您有过敏或长期用药吗？', '在这个虚构情境里说明对青霉素过敏，并请记录。', "I'm allergic to penicillin. Could you make a note of that?", '我对青霉素过敏，能请您记下来吗？', 'I have a penicillin allergy. Please note that in my record.', 'allergic to / an allergy to；真实就诊应如实说明。', '改成说明自己对某种食物过敏，或如实说明不了解过敏史。'],
    ["The doctor will see you shortly. Do you have any questions?", '医生很快会见您。您有什么问题吗？', '询问大概还要等多久，是否需要先填表。', 'About how long will I need to wait? Do I need to fill out any forms?', '大概还要等多久？需要先填表吗？', 'Could you tell me the expected wait time and whether I need to fill out a form?', 'fill out a form 是美式常见表达。', '改成询问能否安排翻译协助。'],
  ]),
  scene('delivery', 'daily-services', '配送问题与联系客服', '订单显示已送达，但你没有收到包裹。', '客服', [
    ['Can you tell me what happened with your order?', '您能告诉我订单出了什么问题吗？', '说明系统显示已送达，但没有收到。', "The tracking says it was delivered, but I haven't received the package.", '物流显示已送达，但我没有收到包裹。', "My order shows as delivered, but it isn't here.", "tracking 是配送进度；haven't received 表示截至现在未收到。", '改成已收到包裹，但里面物品不对。'],
    ['Could you confirm the delivery address?', '您能确认一下收货地址吗？', '说明地址正确，请对方查看具体送达位置。', "The address is correct. Could you check exactly where the package was left?", '地址正确。能查一下包裹具体被放在哪里吗？', 'Yes, that is the right address. Can you check the delivery location?', '用 correct / right 表示信息正确；where 从句用陈述语序。', '改成发现地址错误，请求修改（不要输入真实地址）。'],
    ['We can look into that for you. Would you like a replacement if we cannot locate it?', '我们可以为您调查。找不到的话，您想补发吗？', '先感谢，再询问补发时间和运费。', 'Thank you. How long would a replacement take, and would there be a delivery fee?', '谢谢。补发需要多久，会有运费吗？', 'A replacement would be fine. Would I need to pay for shipping?', 'look into 表示调查；replacement 表示替换品。', '改成希望退款而不是补发。'],
  ]),
  scene('neighbor', 'daily-home', '邻里与居家求助', '你刚搬家，礼貌向邻居寻求小帮助并回应。', '邻居', [
    ['Hi! Are you moving in today?', '你好！你今天搬进来吗？', '介绍自己，并说明刚搬到这栋楼。', "Yes, I'm new here. I'm Wei, and I just moved into this building.", '是的，我刚来。我叫 Wei，刚搬到这栋楼。', "Hi, nice to meet you. I've just moved in upstairs.", 'move in 搬进；move out 搬出。', '改成介绍家人与你一起入住。'],
    ['Do you need a hand with anything?', '有什么需要帮忙的吗？', '感谢并请求帮忙搬一个较重的箱子。', "That's very kind of you. Could you help me carry this heavy box?", '你太好了。能帮我搬这个重箱子吗？', "I'd really appreciate a hand with this box.", 'give someone a hand 指帮忙，不是给手。', '改成请对方帮忙扶住门。'],
    ['Of course. Anything else?', '当然。还有别的吗？', '询问附近杂货店的位置并再次感谢。', "Is there a grocery store nearby? Thanks so much for your help.", '附近有食品杂货店吗？非常感谢你的帮助。', "Could you recommend a store within walking distance? I really appreciate it.", 'nearby 可放句末；within walking distance 表示步行可达。', '改成问附近药店。'],
  ]),
  scene('clarify', 'daily-learning', '听不懂时继续交流', '你和一位英语使用者聊天，练习请对方重复、解释和确认理解。', '聊天伙伴', [
    ["I tend to run errands on Saturday mornings.", '我通常周六上午外出办杂事。', '没有听清，请对方再说慢一点。', 'Sorry, I didn’t catch that. Could you say it a little more slowly?', '抱歉，我没听清。能稍微慢一点说吗？', 'Could you repeat that, please?', "I didn't catch that 是自然的请求重说方式。", '换成只没听清最后一部分。'],
    ['Sure! I said I run errands, like doing the shopping.', '当然！我说我外出办杂事，比如购物。', '询问 run errands 是什么意思。', 'What does “run errands” mean exactly?', 'run errands 具体是什么意思？', 'Could you explain what “run errands” means?', 'what does … mean?；嵌入从句用 what … means。', '改成询问 pick up a prescription 的含义。'],
    ["It means going out to do small tasks, like picking up groceries.", '意思是外出办小事，比如买食品杂货。', '用自己的话确认理解，并感谢对方。', "So it's like going out to do a few things you need to do, right? Thanks for explaining.", '所以就是出去办几件需要做的事，对吧？谢谢你的解释。', 'Got it. You mean everyday tasks outside the home. Thanks!', '用 So…right? 核实理解，用 Got it 表示懂了。', '再用自己的生活举一个 run errands 的例子。'],
  ]),
  scene('supermarket', 'daily-shopping', '超市自助结账', '选购食材后，在自助结账区处理条码与付款问题。', '结账区工作人员', [
    ['Do you need a bag?', '您需要袋子吗？', '要一个袋子，并询问是否需要付费。', 'Yes, one bag, please. Is there a charge for it?', '是的，请给我一个袋子。袋子收费吗？', 'Could I have a bag? Do I need to pay for it?', 'charge 指额外收费；这里 bag 是购物袋。', '换成自己带了袋子，回应 No, thanks.'],
    ['Are you having trouble with the scanner?', '扫描器使用有困难吗？', '说明商品条码扫不出来，请对方帮忙。', "Yes, this barcode won't scan. Could you help me?", '是的，这个条码扫不出来。能帮帮我吗？', "I can't get the scanner to read this barcode.", 'get + 宾语 + to do 表示让某事完成。', '改成不小心把一个商品扫了两次。'],
    ['You can pay by card now.', '您现在可以刷卡了。', '确认可否感应付款，并询问小票在哪里领取。', 'Can I tap my card? And where do I get the receipt?', '可以感应刷卡吗？在哪里拿小票？', 'Is contactless payment available? Where does the receipt come out?', 'receipt 是收据；contactless payment 表示非接触式付款。', '换成询问是否接受现金。'],
  ]),
  scene('airport', 'daily-transport', '机场办理值机', '你带一件托运行李和一个随身包，询问航班及登机信息。', '值机工作人员', [
    ['Are you checking in any bags today?', '您今天有需要托运的行李吗？', '说明有一件行李要托运，一个包随身带。', "Yes, I'd like to check in this suitcase. I'll carry this backpack with me.", '是的，我想托运这个行李箱。这个背包我随身带。', 'One checked bag and one carry-on, please.', 'check in a bag 是托运行李；carry-on 表示随身行李。', '改成只有随身行李。'],
    ['Your flight is delayed by about an hour.', '您的航班大约延误一小时。', '询问最新预计登机时间并确认登机口是否改变。', 'What time is boarding expected to start now? Has the gate changed?', '现在预计几点开始登机？登机口有变化吗？', 'Could you tell me the updated boarding time and gate?', 'boarding time 和 departure time 不同。', '改成询问航班最新起飞时间。'],
    ['Please check the departure screens for updates.', '请查看出发信息屏幕上的最新消息。', '表示明白并询问怎样到安检区。', 'Got it, thanks. How do I get to security from here?', '明白了，谢谢。从这里怎么去安检区？', 'Thank you. Could you point me toward the security checkpoint?', 'get to 用于问怎么到达某处。', '换成询问怎样到登机口。'],
  ]),
  scene('cafe', 'daily-food', '咖啡店点单与外带', '你想点一杯适合自己口味的咖啡，并选择外带。', '咖啡店员', [
    ['What can I get for you?', '您想要点什么？', '点一杯中杯拿铁，不加糖浆。', "Could I get a medium latte with no syrup, please?", '请给我一杯中杯拿铁，不加糖浆。', "I'd like a medium latte, without any syrup.", 'with no / without 都可以表达不加某配料。', '换成小杯冰美式。'],
    ['For here or to go?', '在这里喝还是带走？', '表示外带，询问是否可以换燕麦奶。', 'To go, please. Could you make it with oat milk?', '外带，谢谢。能换成燕麦奶吗？', 'Takeaway, please. Is oat milk an option?', '美式 to go，英式 takeaway；make it with 表示用某原料制作。', '改成在店里喝，并询问是否有无乳糖奶。'],
    ['Anything else today?', '今天还需要别的吗？', '不再加点，询问在哪里取咖啡。', "That's all, thanks. Where should I pick up my drink?", '就这些，谢谢。我该在哪里取咖啡？', 'No, thank you. Where do I collect my order?', 'pick up / collect an order 都表示取餐。', '改成再加一个三明治，并询问等待时间。'],
  ]),
  scene('library', 'daily-learning', '图书馆借书与续借', '你第一次来图书馆，想办理借书证并借阅一本书。', '图书馆管理员', [
    ['Do you have a library card?', '您有借书证吗？', '说自己还没有，询问如何办理。', "Not yet. How can I get a library card?", '还没有。我怎样办理借书证？', "No, this is my first visit. Could I sign up for one?", 'sign up for 表示报名、注册或办理。', '改成借书证丢了，问能否补办。'],
    ['What kind of books are you looking for?', '您在找哪类书？', '说明想找适合英语初学者的小说，请推荐一本。', "I'm looking for a novel that's easy to read in English. Could you recommend one?", '我在找一本英语易读小说，能推荐一本吗？', 'Do you have any novels for beginner English readers?', 'recommend one 中 one 代替一本书。', '换成寻找关于旅行的英文读物。'],
    ['You can borrow this book for three weeks.', '这本书可以借三周。', '询问什么时候到期，以及能否在线续借。', 'When is it due back? Can I renew it online?', '什么时候要归还？可以在线续借吗？', 'Could you tell me the due date and whether I can renew it online?', 'due back 表示应归还；renew 表示续借。', '改成询问哪里可以归还书。'],
  ]),
  scene('repair', 'daily-home', '联系居家维修', '家中的水龙头漏水，你需要用英语描述故障并安排上门检查。', '维修接待员', [
    ['Can you describe the problem?', '能描述一下问题吗？', '说明厨房水龙头即使关上也一直滴水。', 'The kitchen tap keeps dripping even when it is turned off.', '厨房水龙头即使关上也一直滴水。', "The kitchen faucet is leaking. It doesn't stop when I turn it off.", 'keep doing 表示持续做；tap（英）/ faucet（美）指水龙头。', '改成洗衣机无法排水。'],
    ['Would tomorrow morning be a good time for a visit?', '明天上午适合上门吗？', '说明上午在上班，询问下午是否有时间。', "I'll be at work in the morning. Is anyone available in the afternoon?", '我上午要上班。下午有人有空吗？', 'Could someone come in the afternoon instead?', 'available 可指有空的人或时间。', '改成只有周末有空。'],
    ['We can send someone between two and four.', '我们可以安排人员两点到四点间上门。', '接受时间，并请对方来之前打电话。', "That works for me. Could you ask them to call before they arrive?", '这个时间可以。能请他们到达前打个电话吗？', 'That would be great. Please have the technician call me first.', 'ask someone to do 表示请某人做某事。', '改成请对方提前发短信。'],
  ]),
  scene('lost-item', 'daily-services', '寻找遗失物品', '你刚离开公共场所发现少了一件物品，联系失物招领处。', '失物招领工作人员', [
    ['What have you lost?', '您丢失了什么？', '说明可能把黑色背包忘在了候车区。', 'I think I left my black backpack in the waiting area.', '我想我把黑色背包落在候车区了。', 'I may have left a black bag in the waiting area.', 'leave something somewhere 表示把物品落在某处。', '换成雨伞落在咖啡店。'],
    ['Can you describe the bag?', '能描述一下这个包吗？', '说明正面有蓝色口袋，里面有一本笔记本。', "It has a blue pocket on the front, and there's a notebook inside.", '正面有蓝色口袋，里面有一本笔记本。', "It's black with a blue front pocket. There's a notebook in it.", 'with 可附加物品的外观特征。', '换成红色行李箱，带绿色标签。'],
    ["We have something that matches that description.", '我们有一件符合描述的物品。', '询问在哪里领取、需要带什么证明。', 'Where can I collect it? Do I need to bring anything as proof of ownership?', '我可以在哪里领取？需要带什么证明所有权的材料吗？', 'How can I pick it up, and what identification do I need?', 'match a description 表示符合描述；collect / pick up 表示领取。', '改成询问失物招领处的开放时间。'],
  ]),
  scene('small-talk', 'daily-social', '轻松闲聊与追问', '你遇到一位新认识的朋友，用开放式问题自然延续交流。', '新朋友', [
    ['Hi! Have you been here before?', '你好！你以前来过这里吗？', '说明第一次来，反问对方是否经常来。', "No, it's my first time here. Do you come here often?", '没有，我第一次来这里。你经常来吗？', "This is my first visit. How about you?", 'first time here 适合很多初次到访的场合。', '改成之前来过一次。'],
    ["I usually come at weekends. What do you do in your free time?", '我通常周末来。你空闲时做什么？', '说自己喜欢散步和做饭，问对方喜欢什么。', 'I enjoy going for walks and cooking. What about you?', '我喜欢散步和做饭。你呢？', "I like to cook and explore new places on foot. What are you into?", 'enjoy 后用 doing；be into 是口语中表示感兴趣。', '换成看电影和骑自行车，再问对方。'],
    ["I like hiking. There's a great trail near here.", '我喜欢徒步。这附近有一条不错的步道。', '表示感兴趣，询问步道是否适合初学者。', 'That sounds great! Is the trail suitable for beginners?', '听起来很棒！这条步道适合初学者吗？', "I'd love to try it. Is it an easy hike?", 'That sounds… 用于对他人分享做出自然回应。', '改成询问徒步大概需要多久。'],
  ]),
  scene('weather-plans', 'daily-time', '天气变化与调整安排', '你和朋友原本计划户外活动，但天气可能不适合，需要提出备选。', '朋友', [
    ['It looks like it might rain this afternoon.', '看样子今天下午可能下雨。', '表达担心，并建议查看天气预报。', "That's a shame. Let's check the forecast before we leave.", '真可惜。我们出发前看看天气预报吧。', 'Maybe we should check the weather forecast first.', 'might 表示可能；forecast 指预报。', '改成天气可能太热，建议早点出发。'],
    ['What should we do if it rains?', '如果下雨我们做什么？', '建议如果下雨，就去室内博物馆。', 'If it rains, we could go to a museum instead.', '如果下雨，我们可以改去博物馆。', 'How about visiting a museum if the weather turns bad?', 'if 从句常用一般现在时表达未来条件。', '改成备选计划是去看电影。'],
    ['Good idea. Shall we decide at lunchtime?', '好主意。我们午饭时再决定吗？', '同意，并约定届时互相确认。', "Sounds good. I'll message you around noon to confirm.", '可以。我中午左右发消息和你确认。', "Let's check in with each other at lunchtime.", 'around noon 表示中午左右；check in with 指联系确认情况。', '改成早上九点确认。'],
  ]),
];

export interface EverydayPattern {
  id: string;
  intent: string;
  pattern: string;
  zhSummary: string;
  whyItWorks: string;
  examples: { context: string; en: string; zh: string }[];
}
type PatternRow = [id: string, intent: string, pattern: string, zh: string, tip: string, example: string, exampleZh: string];
const patterns: PatternRow[] = [
  ['request','礼貌请求','Could you…?','请对方帮忙做某事。','Could you 比命令句更礼貌。','Could you hold the door for me?','你能帮我扶一下门吗？'],
  ['want','礼貌提出需求',"I'd like…",'说出自己想要的物品或服务。','后接名词或 to + 动词。',"I'd like to try this shirt on.",'我想试穿这件衬衫。'],
  ['permission','礼貌征求许可','Would you mind if I…?','问对方介不介意你做某事。','后接常见过去式；允许时可回答 Not at all。','Would you mind if I sat here?','你介意我坐这里吗？'],
  ['ask-direction','询问地点','Could you tell me where… is?','礼貌询问位置。','间接问句用陈述语序。','Could you tell me where the nearest bus stop is?','能告诉我最近的公交站在哪里吗？'],
  ['check-understanding','确认自己听懂','So you mean…right?','复述对方的意思并确认。','比直接假设自己听懂更可靠。','So you mean the store is closed on Monday, right?','你的意思是这家店周一关门，对吗？'],
  ['time','重新约时间','Would…work for you?','询问某个时间是否方便。','work 在这里表示适合或可行。','Would Saturday morning work for you?','周六上午你方便吗？'],
  ['instead','提出替代选项','Could we…instead?','把原来方案改成另一种。','instead 放句末，自然表达替换。','Could we meet at the station instead?','我们能改在车站见面吗？'],
  ['choice','在选项中选择',"I'd prefer…",'表达自己更倾向的选项。','prefer 后接名词或 to do。',"I'd prefer to sit near the window.",'我更想坐在窗边。'],
  ['price','询问价格','How much does it cost to…?','询问做某件事需要的费用。','cost 的主语为事物或 it。','How much does it cost to rent a bike?','租自行车要多少钱？'],
  ['duration','询问用时','How long does it take to…?','询问完成一件事需要多久。','take 在这里表示花费时间。','How long does it take to get there on foot?','步行到那里需要多久？'],
  ['problem','描述遇到的问题','There seems to be a problem with…','先说明具体问题，避免指责。','seems to be 语气留有余地。','There seems to be a problem with my room key.','我的房卡好像有点问题。'],
  ['clarification','请求解释','What do you mean by…?','询问一个词或表达的意思。','by 后接想了解的说法。','What do you mean by “service charge”?','service charge 是什么意思？'],
  ['repeat','请求重复',"Sorry, I didn't catch that.",'说明没听清，请对方重说。','可再接 Could you say that again?。',"Sorry, I didn't catch the last part. Could you say it again?",'抱歉，最后一部分没听清，能再说一次吗？'],
  ['gratitude','具体表达感谢','I really appreciate…','感谢对方的帮助。','appreciate 后接名词或 doing。','I really appreciate you waiting for me.','非常感谢你等我。'],
  ['decline','礼貌婉拒',"I'd love to, but…",'先回应善意，再说明不能参加。','给出简短原因即可。',"I'd love to, but I already have plans tonight.",'我很想去，但今晚已有安排。'],
  ['apology','为具体事情道歉',"I'm sorry for…",'为造成的不便表示抱歉。','for 后接名词或 doing。',"I'm sorry for the late reply.",'抱歉这么晚才回复。'],
  ['experience','表达持续状态',"I've had…for/since…",'描述持续至今的状态。','for + 时长；since + 起点。',"I've had this phone for three years.",'这部手机我用了三年。'],
  ['suggestion','提出建议','How about…?','抛出一个可协商的提议。','后接名词或 doing。','How about taking a walk after dinner?','晚饭后散散步怎么样？'],
  ['availability','询问是否有空','Do you have any…available?','询问有没有合适的选项或时段。','available 放在名词后作补充。','Do you have any rooms available tonight?','今晚有空房吗？'],
  ['request-permission','询问是否可以','Is it okay if I…?','用较口语的方式征求许可。','if 后用陈述语序。','Is it okay if I leave my bag here?','我可以把包放在这里吗？'],
  ['offer-help','主动提供帮助','Would you like me to…?','询问是否需要由自己帮忙。','me to 后接动词原形。','Would you like me to carry that for you?','需要我帮你拿那个吗？'],
  ['uncertainty','表达不确定',"I'm not sure whether…",'说明自己还不能确定某件事。','whether 或 if 可引导间接疑问。',"I'm not sure whether the shop is still open.",'我不确定这家店是否还开着。'],
  ['reason','说明原因',"The reason is that…",'在需要解释时明确说出原因。','that 后接完整的陈述句。','The reason is that I have another appointment.','原因是我还有一个预约。'],
  ['condition','提出条件与备选','If…, we could…','根据可能发生的条件提出方案。','表示未来条件时 if 从句用一般现在时。','If the train is late, we could take a bus.','如果火车晚点，我们可以坐公交。'],
  ['reminder','请别人提醒','Could you remind me to…?','请对方提醒自己做一件事。','remind someone to do 表示提醒行动。','Could you remind me to bring my umbrella?','能提醒我带伞吗？'],
  ['follow-up','主动跟进',"I'll let you know when…",'告知对方自己之后会提供消息。','when 从句谈未来时常用一般现在时。',"I'll let you know when I get home.",'我到家后告诉你。'],
  ['comparison','比较需求','Is there a…that…?','寻找满足条件的另一选项。','that 引导从句补充名词信息。','Is there a bus that goes straight to the airport?','有没有直达机场的公交车？'],
  ['checking','请对方核实','Could you check whether…?','请对方核实某件事是否属实。','whether 后使用陈述语序。','Could you check whether my order is ready?','能帮我查一下订单是否准备好了吗？'],
  ['accident','说明无意发生的事',"I accidentally…",'说明某个动作并非故意。','accidentally 通常放在实义动词前。','I accidentally ordered the wrong size.','我不小心订错了尺码。'],
  ['past-intention','说明原本的打算','I was going to…, but…','说明没能按原计划行动。','was going to 指过去的打算。','I was going to call you, but my phone ran out of battery.','我本来要给你打电话，但手机没电了。'],
];
export const EVERYDAY_PATTERNS: EverydayPattern[] = patterns.map(([id, intent, pattern, zhSummary, whyItWorks, en, zh]) => ({
  id: 'everyday-' + id, intent, pattern, zhSummary, whyItWorks, examples: [{context: '日常对话', en, zh}],
}));


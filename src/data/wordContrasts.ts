// Original teaching content: contrast the common uses rather than claiming total synonymy.
export type ContrastCategory = 'communication' | 'actions' | 'daily' | 'time' | 'feelings' | 'grammar';
export const CONTRAST_CATEGORIES: Record<ContrastCategory, string> = {
  communication: '交流与表达', actions: '高频动作', daily: '生活与出行',
  time: '时间与频率', feelings: '感受与描述', grammar: '常用词与语法',
};

export interface ContrastWord {
  term: string;
  meaning: string;
  pattern: string;
  example: string;
  zh: string;
}
export interface ContrastQuestion {
  sentence: string;
  context: string;
  choices: string[];
  answer: string;
  alternatives: string[];
  why: string;
  zh: string;
}
export interface ContrastTransfer {
  goal: string;
  sample: string;
  zh: string;
  check: string;
}
export interface ContrastGroup {
  id: string;
  category: ContrastCategory;
  title: string;
  distinction: string;
  words: ContrastWord[];
  questions: ContrastQuestion[];
  transfer: ContrastTransfer;
}
type W = [term: string, meaning: string, pattern: string, example: string, zh: string];
type Q = [sentence: string, context: string, choices: string[], answer: string, why: string, zh: string, alternatives?: string[]];
type T = [goal: string, sample: string, zh: string, check: string];
function group(id: string, category: ContrastCategory, title: string, distinction: string, words: W[], questions: Q[], transfer: T): ContrastGroup {
  const [goal, sample, zh, check] = transfer;
  return { id, category, title, distinction,
    words: words.map(([term, meaning, pattern, example, zh]) => ({ term, meaning, pattern, example, zh })),
    questions: questions.map(([sentence, context, choices, answer, why, zh, alternatives = []]) => ({ sentence, context, choices, answer, alternatives, why, zh })),
    transfer: { goal, sample, zh, check },
  };
}

export const WORD_CONTRASTS: ContrastGroup[] = [
  group('speak-talk-say-tell', 'communication', '说什么、和谁说、说哪种语言', 'say 强调说出来的内容；tell 常直接接听话的人；speak 常表示语言能力或较正式的发言；talk 强调交谈。speak to 和 talk to 在许多场合都成立。', [
    ['speak','说某种语言；发言','speak English / speak to someone','She speaks three languages.','她会说三种语言。'],
    ['talk','交谈；商量','talk about something / talk something through','Let’s talk it through over coffee.','我们喝咖啡时好好商量一下吧。'],
    ['say','说出内容','say something / say that… / say it to someone','What did she say about the plan?','她对这个计划说了什么？'],
    ['tell','告诉某人；讲述','tell someone something / tell a story','Could you tell me your address?','能告诉我你的地址吗？'],
  ], [
    ['Could you ___ me which bus to take?', '请对方告诉你该乘哪趟公交。', ['speak','talk','say','tell'], 'tell', 'tell + 人 + 疑问从句；say 后不直接接 me 作听话人。', '能告诉我该坐哪趟公交吗？'],
    ['What did you ___ to the receptionist?', '询问刚才对前台说了什么，关注内容。', ['speak','talk','say','tell'], 'say', 'say something to someone；tell 通常直接接人再接内容。', '你刚才对前台说了什么？'],
    ['My daughter can ___ a little French.', '表达语言能力。', ['speak','talk','say','tell'], 'speak', 'speak a language 是表示会说一种语言的习惯搭配。', '我女儿会说一点法语。'],
    ['Let’s ___ it through before we decide.', '商量问题的各个方面，再决定。', ['speak','talk','say','tell'], 'talk', 'talk something through 表示把问题充分讨论清楚。', '我们决定前先把这事商量清楚吧。'],
  ], ['跟朋友说你会说一点英语，并请他告诉你他刚才说了什么。', 'I speak a little English. Could you tell me what you just said?', '我会说一点英语。你能告诉我你刚才说了什么吗？', '是否用了 speak + 语言、tell + 人，以及 say 的过去式 said 表达内容？']),
  group('hear-listen', 'communication', '听见 vs 主动听', 'hear 强调声音被耳朵感知；listen 强调把注意力放在听上，听具体对象用 listen to。听力主动训练的正确表达是 listen to。', [
    ['hear','听到；听说','hear a noise / hear from someone','Did you hear the doorbell?','你听到门铃了吗？'],
    ['listen','留心听；倾听','listen to music / listen carefully','Please listen to the announcement.','请留心听广播。'],
  ], [
    ['I can ___ someone knocking downstairs.', '你自然听到了楼下敲门声。', ['hear','listen'], 'hear','hear 可直接接 someone doing；强调感知到声音。','我能听见楼下有人在敲门。'],
    ['Please ___ to the instructions before you start.', '要求别人认真听说明。', ['hear','listen'], 'listen','listen to 接主动倾听的对象。','开始前请认真听说明。'],
    ['Have you ___ from Amy recently?', '问有没有收到 Amy 的消息。', ['heard','listened'], 'heard','hear from someone 是收到某人消息的固定表达。','最近收到 Amy 的消息了吗？'],
    ['I usually ___ to podcasts on the train.', '主动收听播客。', ['hear','listen'], 'listen','listen to podcasts 表示主动收听，不是碰巧听见。','我通常在火车上听播客。'],
  ], ['告诉同伴你没听见最后一句，请他再说一次，你会认真听。', 'I didn’t hear the last sentence. Could you say it again? I’ll listen carefully.', '我没听见最后一句。能再说一次吗？我会认真听。','是否区分了 hear（听见结果）和 listen（主动行为）？']),
  group('look-see-watch', 'communication', '看哪里、看见了、持续观看', 'look 表示主动把目光朝向某处，常用 look at；see 表示看见或看过；watch 强调持续观察变化或活动。see a movie 与 watch a movie 都可以，语境有差别。', [
    ['look','看向；观察','look at the map / look for something','Look at this picture.','看这张照片。'],
    ['see','看见；见到','see a sign / see a doctor','Can you see the station from here?','你从这里能看见车站吗？'],
    ['watch','持续观看；留意','watch TV / watch someone do something','We watched the children play.','我们看着孩子们玩。'],
  ], [
    ['Can you ___ the small sign from here?', '询问是否能看清远处标志。', ['look','see','watch'],'see','can see + 物体表示视力感知，look 要接 at 才表示看向。','从这里你能看见那个小标志吗？'],
    ['Please ___ at me when I’m explaining this.', '希望对方把视线转过来。', ['look','see','watch'],'look','look at 强调主动看向某人。','我解释时请看着我。'],
    ['Could you ___ my bag while I buy a ticket?', '让同伴暂时留意包。', ['look','see','watch'],'watch','watch something 表示持续留意、看管。','我买票时你能帮我看一下包吗？'],
    ['I need to ___ a dentist about this tooth.', '表示要去见牙医。', ['look','see','watch'],'see','see a doctor/dentist 是去就诊或咨询的常见说法。','我得为这颗牙去看牙医。'],
  ], ['指着电视请家人看看屏幕，并问他们是否能看到比分。', 'Look at the screen. Can you see the score? Let’s watch the rest of the match.', '看看屏幕。能看到比分吗？我们继续看剩下的比赛吧。','是否使用 look at 看向、see 看见结果、watch 持续观看？']),
  group('ask-question-request', 'communication', '问问题、提出请求与质疑', 'ask 是通用的问、请求；question 作名词是问题，动词常为询问或怀疑；request 更正式，可作请求名词或动词。', [
    ['ask','问；请某人做','ask someone to do / ask for help','Could I ask you for a favor?','能请你帮个忙吗？'],
    ['question','问题；质疑','a question about / question a decision','I have a question about the form.','我对这张表有个问题。'],
    ['request','正式提出请求','make a request / request information','We received your request for a refund.','我们收到了你的退款请求。'],
  ], [
    ['Could you ___ the driver to stop here?', '日常请同伴让司机停车，选择口语说法。', ['ask','question','request'],'ask','ask someone to do 是日常请某人做某事；request 在正式表达中也可用。','你能请司机在这里停一下吗？', ['request']],
    ['May I ask a ___ about the schedule?', '有一个问题。', ['ask','question','request'],'question','ask a question 是提问的搭配。','我可以问一个关于日程的问题吗？'],
    ['The hotel has received our written ___ for a late checkout.', '书面请求。', ['ask','question','request'],'request','written request 是正式书面请求；question 仅询问。','酒店已收到我们延迟退房的书面请求。'],
    ['I don’t mean to ___ your judgment.', '表达并非要质疑判断。', ['ask','question','request'],'question','question someone’s judgment 表示质疑某人的判断。','我并非要质疑你的判断。'],
  ], ['礼貌地向客服提一个问题，并说明你想提出改期请求。', 'Could I ask a question? I’d like to make a request to change the date.', '我能问一个问题吗？我想提出改期请求。','能否自然区分 ask a question 与 make a request？']),
  group('answer-reply-respond', 'communication', '回答问题与回应消息', 'answer 可以直接接 question、phone、door；reply to 和 respond to 均表示回应，reply 更偏话语或消息，respond 范围更广。', [
    ['answer','回答；接电话或门','answer a question / answer the phone','Could you answer the phone?','你能接电话吗？'],
    ['reply','回复（话语、邮件）','reply to an email / send a reply','Please reply to my message.','请回复我的消息。'],
    ['respond','回应；作出反应','respond to a request / respond quickly','The team responded to the complaint.','团队对投诉作出了回应。'],
  ], [
    ['Nobody came to ___ the door.', '有人敲门但没人应门。', ['answer','reply','respond'],'answer','answer the door 是开门回应敲门的固定说法。','没有人来开门。'],
    ['Please send a brief ___ by email.', '要求发来简短的回复。', ['answer','reply','respond'],'reply','send a reply 是发送回复；respond 是动词；answer 在此也可能，但回复邮件更习惯说 reply。','请通过邮件发来简短回复。', ['answer']],
    ['Can you ___ this question first?', '直接回答这个问题。', ['answer','reply','respond'],'answer','answer 可直接接 question；reply/respond 通常需接 to。','你能先回答这个问题吗？'],
    ['How did the company ___ to the emergency?', '强调对突发情况作出行动反应。', ['answer','reply','respond'],'respond','respond to an emergency 强调作出反应，不限口头回复。','公司如何应对紧急情况？'],
  ], ['说明你已经回答了一个问题，并会晚点回复邮件。', 'I’ve answered your question. I’ll reply to your email later today.', '我已回答你的问题。我今天晚些时候回复你的邮件。','answer 后是否直接接宾语，reply 是否使用 to？']),
  group('suggest-recommend-advise', 'communication', '建议、推荐、劝告', 'suggest 常用于提出方案；recommend 常用于推荐值得选择的事物；advise 常是向某人提供建议。三者都能引出建议，但句型不完全相同。', [
    ['suggest','提议；建议','suggest doing / suggest that…','I suggest taking the train.','我建议坐火车。'],
    ['recommend','推荐；建议','recommend a place / recommend doing','Can you recommend a good café?','你能推荐一家好咖啡店吗？'],
    ['advise','劝告；给某人建议','advise someone to do / advise against doing','She advised me to arrive early.','她建议我早到。'],
  ], [
    ['The guide ___ us to arrive before the crowds.', '导游建议我们早点到。', ['suggested','recommended','advised'],'advised','advise someone to do 最自然；suggest/recommend 通常不用这种结构。','导游建议我们在人多之前到。'],
    ['Can you ___ a restaurant for a family dinner?', '请对方推荐一家值得去的餐厅。', ['suggest','recommend','advise'],'recommend','recommend a restaurant 是直接推荐餐厅的典型搭配；suggest 也可表示提出选项。','你能推荐一家适合家庭聚餐的餐厅吗？', ['suggest']],
    ['How about this? I ___ that we leave at nine.', '提出计划供讨论，不强调权威建议。', ['suggest','recommend','advise'],'suggest','suggest that… 常用于提出可讨论的方案。','这样如何？我建议我们九点出发。', ['recommend']],
    ['The notice ___ passengers against leaving bags unattended.', '书面通知劝告乘客不要让行李无人看管。', ['suggests','recommends','advises'],'advises','advise someone against doing 是常见劝告结构。','通知提醒乘客不要让行李无人看管。'],
  ], ['向朋友推荐一家咖啡馆，并建议你们早点去。', 'I’d recommend the café near the station. I suggest going a little early.', '我推荐车站附近的咖啡馆。我建议早点去。','是否自然用了 recommend + 事物、suggest + doing？']),
  group('explain-describe-define', 'communication', '解释原因、描述特征、给出定义', 'explain 让人明白原因或过程；describe 描绘样子、经历或感受；define 说明词或概念的确切含义。', [
    ['explain','解释；说明为什么或怎样','explain something to someone','Could you explain how this works?','能解释一下这是如何运作的吗？'],
    ['describe','描述样貌、感受或过程','describe what happened / describe someone','Can you describe your lost bag?','你能描述一下丢失的包吗？'],
    ['define','定义；界定','define a term / define the scope','How would you define success?','你会怎样定义成功？'],
  ], [
    ['Could you ___ why the train was canceled?', '说明原因。', ['explain','describe','define'],'explain','explain why… 用于解释原因；describe 通常描绘情况。','能解释为什么火车取消了吗？'],
    ['Can you ___ the color and shape of the bag?', '说明物品外观。', ['explain','describe','define'],'describe','describe 外观特征。','你能描述一下包的颜色和形状吗？'],
    ['The dictionary ___ this word in two ways.', '词典给出定义。', ['explains','describes','defines'],'defines','define a word 表示给出词的释义；explain 更强调讲明白。','词典用两种方式定义这个词。'],
    ['I don’t understand the reason. Could you ___ why it happened?', '请对方说明事情发生的原因。', ['explain','describe','define'],'explain','explain why… 专门引出原因；describe 常描述经过。','我不明白原因。你能解释为何发生这件事吗？'],
  ], ['向失物招领处描述你的物品，再请对方解释领取流程。', 'I can describe my bag. Could you explain how I can collect it?', '我可以描述我的包。能解释一下怎么领回它吗？','是否把外观交给 describe，把流程交给 explain？']),
  group('borrow-lend-loan', 'actions', '借入、借出和借款', 'borrow 从别人那里借入；lend 把东西借给别人；loan 作名词是借款或借出的物品，美式也可作动词借出。看清资金或物品流向，不要把 borrow 与 lend 的主语弄反。', [
    ['borrow','借入','borrow something from someone','Could I borrow your pen?','我可以借用你的笔吗？'],
    ['lend','借出','lend someone something / lend something to someone','Can you lend me a charger?','你能借我一个充电器吗？'],
    ['loan','借款；借出的东西','take out a loan / loan someone something','The museum has the painting on loan.','博物馆借展这幅画。'],
  ], [
    ['May I ___ your umbrella for an hour?', '你想把对方的伞借过来用。', ['borrow','lend','loan'],'borrow','主语 I 是借入的人。','我可以借用你的伞一小时吗？'],
    ['Could you ___ me your notes?', '请对方把笔记借给你。', ['borrow','lend'],'lend','lend me something；borrow 的主语是借入者。','能把你的笔记借给我吗？'],
    ['Did you ___ the book from the library?', '书是从图书馆借来的。', ['borrow','lend','loan'],'borrow','borrow from 表示从来源借入。','你是从图书馆借这本书的吗？'],
    ['The painting is on ___ from another museum.', '展品处于借展状态；注意名词搭配。', ['borrow','lend','loan'],'loan','on loan 是固定名词短语，表示借用、借展。','这幅画是从另一家博物馆借展的。'],
  ], ['向同事借充电器，说明自己可以借给他一把伞。', 'Could I borrow your charger? I can lend you my umbrella.', '我能借用你的充电器吗？我可以把伞借给你。','两个动作主语的借入/借出方向是否正确？']),
  group('bring-take-fetch', 'actions', '带来、带走、去取再带回', 'bring 通常朝向说话人或谈论的目的地带来；take 通常从此处带走或带去；fetch/Get 强调去拿（或接）再带回来。视角决定 bring 或 take。', [
    ['bring','带来；带到约定地点','bring something here / bring it with you','Please bring your passport to the hotel.','请把护照带到酒店来。'],
    ['take','带走；带去','take something away / take someone to…','Take this umbrella with you when you leave.','离开时带上这把伞。'],
    ['fetch','去取来；接来','fetch something from somewhere','Could you fetch a towel from upstairs?','你能上楼拿条毛巾下来吗？'],
  ], [
    ['When you come over tonight, please ___ some snacks.', '说话人在家邀请朋友来。', ['bring','take','fetch'],'bring','目的地是说话人所在处；bring 强调带来。','今晚来我家时请带些零食来。'],
    ['Don’t forget to ___ your rubbish away when you leave.', '离开此处并带走垃圾。', ['bring','take','fetch'],'take','take away 表示带走。','离开时别忘了带走垃圾。'],
    ['Could you ___ my glasses from the bedroom? I’m here in the kitchen.', '让人从卧室取眼镜并拿回来。', ['bring','take','fetch'],'fetch','fetch 特别强调往返取物；bring 也可能，题目突出“去取回来”。','能去卧室帮我把眼镜拿过来吗？我在厨房。', ['bring']],
    ['I’ll ___ the kids to school on my way to work.', '从家带孩子去学校。', ['bring','take','fetch'],'take','take someone to a place 是带人去某地。','我上班路上会送孩子去学校。'],
  ], ['约朋友在你家见面，让他带游戏过来，并告诉他离开时把书带走。', 'Please bring the game when you come over. You can take the book with you when you leave.', '来我家时请把游戏带来；离开时可以把书带走。','bring/take 的目的地视角是否正确？']),
  group('get-receive-obtain', 'actions', '得到、收到、正式取得', 'get 最常见的日常口语；receive 强调收到别人发送或给予的事物；obtain 较正式，强调通过努力或手续取得。', [
    ['get','得到；拿到；变得','get a ticket / get cold','Where can I get a bus ticket?','我在哪里可以买公交票？'],
    ['receive','收到；接收','receive an email / receive a package','I received your message this morning.','我今天上午收到了你的消息。'],
    ['obtain','获得；取得（正式）','obtain permission / obtain a copy','You must obtain permission first.','你必须先得到许可。'],
  ], [
    ['I ___ a text confirming my appointment.', '短信已发送到你这儿，强调收到了。', ['got','received','obtained'],'received','receive a text 强调接收；get 口语也自然，题目侧重明确接收。','我收到了一条确认预约的短信。', ['got']],
    ['The form states that visitors must ___ written permission.', '正式文件要求取得书面许可。', ['get','receive','obtain'],'obtain','obtain permission 是正式语域的常见搭配。','表格说明访客须取得书面许可。', ['get', 'receive']],
    ['It’s starting to ___ dark outside.', '天色逐渐变暗。', ['get','receive','obtain'],'get','get + 形容词可表示进入某种状态。','外面开始天黑了。'],
    ['Could you ___ me a glass of water?', '日常请别人拿水。', ['get','receive','obtain'],'get','get someone something 可表示取来或买来。','你能给我拿杯水吗？'],
  ], ['说明你收到预约消息了，并询问在哪里买票。', 'I received the appointment confirmation. Where can I get a ticket?', '我收到了预约确认。在哪里可以买票？','能否自然用 receive 表示收到消息，get 表示日常获取？']),
  group('make-do', 'actions', '制作、造成结果 vs 做事', 'make 常有创造、造成结果或固定搭配含义；do 常用于任务、活动和职责。很多搭配必须整体记忆，不能只靠中文的“做”。', [
    ['make','制作；造成；作出','make a decision / make dinner / make a mistake','I’ll make dinner tonight.','我今晚做晚饭。'],
    ['do','做事；完成任务','do homework / do the dishes / do your best','I need to do the laundry.','我得洗衣服。'],
  ], [
    ['I need to ___ an appointment for Friday.', '预约。', ['make','do'],'make','make an appointment 是预约的固定搭配。','我需要预约周五的时间。'],
    ['Could you ___ the dishes after dinner?', '饭后洗碗。', ['make','do'],'do','do the dishes 是做洗碗这项家务。','晚饭后能洗碗吗？'],
    ['Everyone can ___ mistakes when learning.', '学习中犯错。', ['make','do'],'make','make a mistake/make mistakes 是固定搭配。','每个人学习时都可能犯错。'],
    ['Try to ___ your best, even if it feels difficult.', '尽力而为。', ['make','do'],'do','do your best 是尽最大努力的固定说法。','即使觉得困难，也尽力而为。'],
  ], ['告诉家人你今晚做饭，请他做洗碗这项家务。', 'I’ll make dinner tonight. Could you do the dishes afterward?', '我今晚做晚饭。之后你能洗碗吗？','是否能准确搭配 make dinner 和 do the dishes？']),
  group('job-work-career', 'daily', '一份工作、工作内容、职业生涯', 'job 可数，强调职位或一项任务；work 通常不可数，指劳动或工作内容；career 指长期职业发展。', [
    ['job','工作岗位；任务','a job / look for a job','She’s looking for a new job.','她在找新工作。'],
    ['work','工作；劳动（常不可数）','go to work / finish work','I have a lot of work today.','我今天有很多工作。'],
    ['career','职业生涯','build a career / change careers','He’s planning a career in design.','他计划从事设计职业。'],
  ], [
    ['I have too much ___ to do this afternoon.', '不可数的工作任务。', ['job','work','career'],'work','much 修饰不可数名词；work 指工作内容。','我今天下午有太多工作要做。'],
    ['She got a new ___ at the library.', '一份具体的岗位。', ['job','work','career'],'job','a job 表示一个可数的职位。','她在图书馆找到了一份新工作。'],
    ['I’m going to ___ now; see you tonight.', '出门去上班。', ['job','work','career'],'work','go to work 是去上班的固定表达。','我现在要去上班了，晚上见。'],
    ['He changed ___ after ten years as a teacher.', '强调长期职业方向的转换。', ['jobs','work','careers'],'careers','change careers 指换职业领域；change jobs 更强调换任职岗位。','当了十年教师后，他转行了。'],
  ], ['介绍你的新工作，并说你希望长期发展这个职业。', 'I’ve started a new job. I’d like to build a career in this field.', '我开始了一份新工作。我希望在这个领域长期发展。','job 是否作为可数职位，career 是否指长期发展？']),
  group('find-look-for-find-out', 'actions', '寻找、找到、查明信息', 'look for 是寻找过程；find 是找到结果；find out 是弄清事实或信息。', [
    ['look for','寻找','look for a key / look for a job','I’m looking for my wallet.','我在找钱包。'],
    ['find','找到；发现','find something / find a place','I found my wallet under the sofa.','我在沙发底下找到了钱包。'],
    ['find out','查明；弄清楚','find out why / find out about','I’ll find out when the shop opens.','我去查明商店几点开门。'],
  ], [
    ['I’m still ___ my missing keys.', '还在寻找。', ['looking for','finding','finding out'],'looking for','look for 强调过程，还没有找到。','我还在找丢失的钥匙。'],
    ['I finally ___ my keys in my coat pocket.', '结果已经找到。', ['looked for','found','found out'],'found','find 的过去式 found 强调找到了。','我终于在外套口袋里找到了钥匙。'],
    ['Could you ___ why the shop is closed?', '弄清事实原因。', ['look for','find','find out'],'find out','find out + why 从句是了解信息的惯用表达。','你能查明商店为什么关门吗？'],
    ['I’m ___ a quiet place to have lunch.', '还没有选定地点。', ['looking for','finding','finding out'],'looking for','look for a place 寻找一个地点。','我在找个安静的地方吃午饭。'],
  ], ['你正在找车站；找到后，再查清末班车时间。', 'I’m looking for the station. Once I find it, I’ll find out when the last train leaves.', '我在找车站。找到后，我会查明末班车什么时候发车。','是否表达了过程、结果与信息三种不同动作？']),
  group('leave-forget-lose', 'actions', '把东西落在某处、忘记、丢失', 'leave something somewhere 表示把物品留/落在某处；forget 表示忘记带、忘记做或想不起来；lose 表示东西找不到或失去。', [
    ['leave','留下；把东西落在某处','leave something at home','I left my phone on the bus.','我把手机落在公交车上。'],
    ['forget','忘记','forget to do / forget a name','I forgot to bring my charger.','我忘记带充电器。'],
    ['lose','丢失；失去','lose a key / lose your way','I’ve lost my wallet.','我把钱包弄丢了。'],
  ], [
    ['I think I ___ my umbrella at the restaurant.', '知道物品大概被落在具体地点。', ['left','forgot','lost'],'left','leave + 物品 + 地点：把东西落在某处；forget 更侧重忘了带。','我想我把伞落在餐厅了。'],
    ['Don’t ___ to lock the door.', '提醒不要忘做一件事。', ['leave','forget','lose'],'forget','forget to do 是忘记要做的事。','别忘了锁门。'],
    ['I’ve ___ my passport. I have no idea where it is.', '物品丢失，目前不知道在哪。', ['left','forgotten','lost'],'lost','lose 强调丢失，无法找到。','我的护照丢了，我不知道在哪里。'],
    ['We got confused and ___ our way in the old town.', '迷路。', ['left','forgot','lost'],'lost','lose one’s way 是迷路的固定表达。','我们搞混了方向，在老城区迷了路。'],
  ], ['说明你忘带钥匙，是把钥匙落在家里，不是弄丢。', 'I forgot to bring my keys. I left them at home, but I haven’t lost them.', '我忘带钥匙了。我把它们落在家里，但没有弄丢。','forget to、leave + 地点、lose 的区别是否明确？']),
  group('learn-study-practice', 'actions', '学会、学习过程、练习', 'learn 强调习得知识或技能；study 强调有意识学习某个科目；practice 强调反复练习技能。英式动词常写 practise，美式 practice。', [
    ['learn','学习并获得知识或技能','learn to do / learn about','I’m learning to drive.','我在学开车。'],
    ['study','学习；研究','study English / study for a test','I need to study for tomorrow’s test.','我得为明天的考试学习。'],
    ['practice','反复训练；练习','practice doing / speaking practice','I practice speaking English every day.','我每天练习说英语。'],
  ], [
    ['I’d like to ___ how to swim.', '学习并掌握游泳技能。', ['learn','study','practice'],'learn','learn how to do 强调获取一项技能。','我想学会游泳。'],
    ['She’s going to ___ for her history exam tonight.', '为考试学习。', ['learn','study','practice'],'study','study for an exam 是为考试复习。','她今晚要复习历史考试。'],
    ['You can ___ pronouncing these words out loud.', '重复练习发音。', ['learn','study','practice'],'practice','practice doing 强调反复训练。','你可以大声练习这些词的发音。'],
    ['I ___ something new from that conversation.', '从一次交流中学到了东西。', ['learned','studied','practiced'],'learned','learn something from… 表示从经历中获得知识。','我从那次对话中学到了新东西。'],
  ], ['表达自己在学英语，每晚复习，并每天练习开口。', 'I’m learning English. I study a little every evening and practice speaking every day.', '我在学英语。每天晚上学一点，并且每天练习开口。','能否同时区分 learn、study、practice 的核心功能？']),
  group('teach-train-coach', 'actions', '教学、训练、针对性指导', 'teach 传授知识技能；train 强调系统训练；coach 强调持续指导、改进表现。三者可有交集，注意典型搭配。', [
    ['teach','教；传授知识','teach someone something / teach someone to do','Could you teach me how to make this dish?','能教我做这道菜吗？'],
    ['train','训练；培养','train for a race / train staff','She’s training for a marathon.','她正在为马拉松训练。'],
    ['coach','指导、训练某人提高表现','coach a team / coach someone','My coach helped me improve my technique.','教练帮助我提升技术。'],
  ], [
    ['My father ___ me to ride a bike.', '爸爸教会你骑车。', ['taught','trained','coached'],'taught','teach someone to do 是日常传授技能的直接表达。','爸爸教会了我骑自行车。', ['trained', 'coached']],
    ['She’s ___ for a half marathon.', '为赛事系统训练。', ['teaching','training','coaching'],'training','train for an event 表示为赛事训练。','她正在为半程马拉松训练。'],
    ['He’s the person who ___ our basketball team every week.', '指导球队的教练职责。', ['teaches','trains','coaches'],'coaches','coach a team 强调指导团队表现；train a team 也可能，题目侧重教练角色。','他是每周指导我们篮球队的人。', ['trains']],
    ['Who ___ you English at school?', '学校老师教授学科。', ['taught','trained','coached'],'taught','teach someone a subject 是教授学科的常见表达。','谁在学校教你英语？'],
  ], ['描述小时候老师教你英语、现在你练习辨听不同的英语发音。', 'My teacher taught me English at school. Now I train my ear to hear the difference between similar sounds.', '老师在学校教我英语。现在我训练自己的耳朵辨别相近的发音。','teach 表示传授，train 表示有目标的持续训练。']),
  group('buy-pay-spend-cost', 'daily', '买东西、付款、花钱、值多少钱', 'buy 的主语是买家，pay 强调支付动作；spend 的主语通常是人，spend money on / spend time doing；cost 的主语通常是物品或服务。', [
    ['buy','购买某物','buy something / buy something for someone','I bought a ticket online.','我在网上买了一张票。'],
    ['pay','付款；支付','pay for something / pay someone','Can I pay by card?','我可以刷卡吗？'],
    ['spend','花费时间或金钱','spend money on / spend time doing','We spent an hour looking around.','我们花了一小时四处看看。'],
    ['cost','花费；价格为','something costs someone money','The ticket costs ten dollars.','这张票十美元。'],
  ], [
    ['How much does this jacket ___?', '衣服为主语，询问价格。', ['buy','pay','spend','cost'],'cost','物品作主语，询问其价格用 cost。','这件夹克多少钱？'],
    ['Can I ___ for these groceries in cash?', '付款方式。', ['buy','pay','spend','cost'],'pay','pay for + 购买对象，in cash 表示现金支付。','我可以用现金支付这些杂货吗？'],
    ['I don’t want to ___ too much time waiting.', '人花时间做某事。', ['buy','pay','spend','cost'],'spend','spend time doing 是花时间做某事。','我不想花太多时间等。'],
    ['Where can I ___ a train ticket?', '询问在哪里买某物。', ['buy','pay','spend','cost'],'buy','buy a ticket 是购买一张票；pay 要说明支付方式或 pay for the ticket。','我在哪里可以买火车票？'],
  ], ['说明商品价格，问能否刷卡付款，并解释你不想花太多钱。', 'This costs thirty dollars. Can I pay by card? I don’t want to spend too much.', '这个三十美元。我能刷卡吗？我不想花太多钱。','是否用物品 cost、人 pay/spend，pay by card？']),
  group('price-cost-fee-fare', 'daily', '标价、成本、服务费与车费', 'price 通常是购买商品的价格；cost 范围较广，包括实际支出；fee 专指收费服务的费用；fare 是交通乘车费用。', [
    ['price','商品或服务的价格','price tag / full price','What’s the price of this shirt?','这件衬衫的价格是多少？'],
    ['cost','成本；总支出','total cost / cost of living','The total cost includes delivery.','总费用包括配送。'],
    ['fee','服务或手续收费','service fee / entry fee','Is there an extra booking fee?','有额外的预订手续费吗？'],
    ['fare','交通票价','bus fare / taxi fare','What’s the bus fare to the museum?','去博物馆的公交票价是多少？'],
  ], [
    ['The shirt’s ___ tag says twenty dollars.', '查看商品吊牌。', ['price','cost','fee','fare'],'price','price tag 是商品价格标签的固定表达。','衬衫的价签写着二十美元。'],
    ['What’s the taxi ___ from the station to the hotel?', '具体交通费用。', ['price','cost','fee','fare'],'fare','taxi fare 专指出租车车费。','从车站到酒店的出租车费是多少？'],
    ['Do I have to pay a service ___?', '询问额外服务费。', ['price','cost','fee','fare'],'fee','service fee 是服务收费的惯用表达。','我需要付服务费吗？'],
    ['We’re trying to reduce our ___ of living.', '生活总支出。', ['price','cost','fee','fare'],'cost','cost of living 是生活成本的固定说法。','我们在设法降低生活成本。'],
  ], ['在预订交通时询问票价、额外手续费及总费用。', 'What’s the fare? Is there a booking fee, and what’s the total cost?', '车费是多少？有预订手续费吗？总费用是多少？','fare、fee、total cost 三个概念有无混用？']),
  group('return-exchange-refund', 'daily', '退货、换货、退款', 'return 强调把商品交还；exchange 强调换成另一件；refund 强调退回款项。退货可能导致退款或换货，但不是同一动作。', [
    ['return','退回；归还','return an item / return it to the store','Can I return this shirt?','我能退这件衬衫吗？'],
    ['exchange','交换；换货','exchange A for B','Could I exchange this for a larger size?','我能把这个换成大一码吗？'],
    ['refund','退款；退还款项','get a refund / refund the money','I’d like a full refund, please.','请给我全额退款。'],
  ], [
    ['I’d like to ___ this sweater for a smaller size.', '想换小一码，不是退钱。', ['return','exchange','refund'],'exchange','exchange A for B 是换成另一物品的结构。','我想把这件毛衣换成小一码的。'],
    ['When will the ___ appear on my card?', '关心退回款项到账。', ['return','exchange','refund'],'refund','refund 是退回的钱；return 指归还动作或返回。','退款什么时候会显示在我的卡上？'],
    ['Can I ___ this item to any branch?', '询问能否把物品退到任意分店。', ['return','exchange','refund'],'return','return an item to a place 强调退回商品。','我能把这件商品退到任何分店吗？'],
    ['Could you ___ the delivery charge to my original card?', '希望退回运费。', ['return','exchange','refund'],'refund','refund a charge to a card 是退款的具体金融服务表达；return the money 也是一般说法。','能把运费退回原付款卡吗？', ['return']],
  ], ['说明鞋不合脚，想换大一码；若没有尺码，请退款。', 'These shoes don’t fit. Could I exchange them for a larger size? If you don’t have one, I’d like a refund.', '鞋不合脚。能换大一码吗？如果没有，我想退款。','是否正确区分换商品和退钱？']),
  group('fit-suit-match', 'daily', '尺寸合适、风格适合、搭配相称', 'fit 多强调大小、形状合适；suit 强调适合需要、外貌或时间；match 强调两样东西相配或吻合。', [
    ['fit','合身；尺寸合适','fit well / fit into a bag','These shoes fit me perfectly.','这双鞋非常合脚。'],
    ['suit','适合某人；方便','suit you / suit your schedule','Does Friday afternoon suit you?','周五下午你方便吗？'],
    ['match','相配；一致','match the color / match the description','Does this scarf match my coat?','这条围巾和我的大衣搭配吗？'],
  ], [
    ['These trousers don’t ___ me; they’re too tight.', '裤子太紧，强调尺寸。', ['fit','suit','match'],'fit','fit 强调尺寸大小；suit 多指外观、需要或时间。','这条裤子不合身，太紧了。'],
    ['Would ten o’clock ___ your schedule?', '询问时间是否方便。', ['fit','suit','match'],'suit','suit your schedule 表示某个时间适合；fit 也可说 fit into your schedule，题目突出 suit。','十点符合你的日程安排吗？', ['fit']],
    ['The shoes ___ the color of your handbag.', '两物件颜色搭配一致。', ['fit','suit','match'],'match','match the color 表示颜色相配或吻合。','鞋子颜色和你的手提包很搭。'],
    ['Will this suitcase ___ in the overhead bin?', '行李箱大小能否放进空间。', ['fit','suit','match'],'fit','fit in 强调空间容纳得下。','这个行李箱放得进行李架吗？'],
  ], ['试衣时告诉店员尺寸合适，颜色却不适合你，再询问是否有搭配裤子的其他颜色。', 'It fits me well, but the color doesn’t suit me. Do you have another color that matches these pants?', '尺寸合身，但颜色不适合我。有和这条裤子相配的其他颜色吗？','是否使用 fit 表达尺寸、suit 表达适合自己、match 表达相互搭配？']),
  group('house-home-room', 'daily', '房屋、家与房间', 'house 强调建筑物；home 强调居住归属；room 强调某个房间或空间。house 不一定是 home，home 不一定是独栋房屋。', [
    ['house','房屋；住宅建筑','a house / move house','They bought a house by the river.','他们在河边买了一栋房子。'],
    ['home','家；在家；回家','go home / at home','I feel at home here.','我在这里有宾至如归的感觉。'],
    ['room','房间；空间（不可数）','a hotel room / make room for','Is there room for one more chair?','还有地方放一把椅子吗？'],
  ], [
    ['I’m tired. I think I’ll go ___ now.', '表示回家，go 后不加 to。', ['house','home','room'],'home','go home 是回家的固定表达。','我累了。我想现在回家了。'],
    ['We rented a ___ with a small garden and two floors.', '强调住宅建筑。', ['house','home','room'],'house','a house 指住宅建筑；a home 也可能但上下文突出建筑。','我们租了栋两层、带小花园的房子。', ['home']],
    ['Could you make some ___ for my bag?', '给物品腾空间。', ['house','home','room'],'room','make room for 表示腾出空间，room 此处不可数。','你能给我的包腾点地方吗？'],
    ['I’d like to book a double ___ for two nights.', '预订酒店双人房。', ['house','home','room'],'room','double room 是双人房的常用表达。','我想订两晚双人房。'],
  ], ['介绍你住的房子，再告诉朋友欢迎他来你家。', 'I live in a small house with two bedrooms. You’re always welcome at my home.', '我住在一栋有两间卧室的小房子里。随时欢迎你来我家。','是否用 house 描述建筑、home 描述家？']),
  group('trip-travel-journey-tour', 'daily', '一次出行、旅行活动、旅程、一趟游览', 'trip 可数，指单次去某处及返回等活动；travel 泛指旅行，通常不可数；journey 强调从一处到另一处的过程；tour 强调参观多处或导览。', [
    ['trip','一次出行；短途旅行','take a trip / a business trip','We’re taking a weekend trip.','我们要进行一次周末旅行。'],
    ['travel','旅行；出行','travel abroad / travel by train','I love to travel by train.','我喜欢坐火车旅行。'],
    ['journey','行进的旅程','a long journey / a train journey','The train journey took three hours.','火车旅程耗时三小时。'],
    ['tour','游览；导览','guided tour / city tour','We booked a guided tour of the museum.','我们预订了博物馆的导览。'],
  ], [
    ['Did you have a good ___ to Osaka last weekend?', '指一次整体的周末出行。', ['trip','travel','journey','tour'],'trip','a trip to… 指一趟出行；journey 更偏途中过程，tour 偏游览。','上周末你去大阪玩得顺利吗？', ['journey']],
    ['I need to ___ abroad for work next month.', '作动词泛指出国出差。', ['trip','travel','journey','tour'],'travel','travel abroad 是常用搭配；tour abroad 指巡游等特殊情境。','我下个月需要出国出差。'],
    ['How long is the train ___ from here to the airport?', '问在火车上经历的时间。', ['trip','travel','journey','tour'],'journey','train journey 强调乘车从这里到机场的行程；trip 在口语中也可。','从这里到机场的火车旅程多久？', ['trip']],
    ['Does the ticket include a guided ___ of the palace?', '问是否包含导览。', ['trip','travel','journey','tour'],'tour','guided tour 是有人带领的游览。','门票包含宫殿导览吗？'],
  ], ['说明你准备周末旅行、坐火车，并预订到达后的导览。', 'We’re planning a weekend trip. We’ll travel by train and join a guided tour when we arrive.', '我们在计划周末旅行。我们坐火车去，到达后参加导览。','一次出行、交通方式、导览的搭配是否正确？']),
  group('road-street-way', 'daily', '道路、街道、去某处的路或方法', 'road 泛指供车辆通行的路；street 常指城区有建筑的街道；way 强调路线、方向或方法。道路的正式名称需依照当地实际用法。', [
    ['road','道路；公路','main road / on the road','Follow the main road to the bridge.','沿主路走到桥边。'],
    ['street','城市街道','across the street / street name','The pharmacy is across the street.','药店在街对面。'],
    ['way','路线；方法','on the way / find your way','Could you tell me the way to the station?','能告诉我去车站的路吗？'],
  ], [
    ['I’ll pick up some milk on my ___ home.', '回家途中。', ['road','street','way'],'way','on my way home 是固定搭配。','我回家路上会顺便买牛奶。'],
    ['We drove along a country ___ for twenty minutes.', '乡间供车行驶的道。', ['road','street','way'],'road','country road 很常见；street 通常指城镇街道。','我们沿乡间公路开了二十分钟。'],
    ['What’s your ___ address?', '填写收货地址时，询问街道门牌（不含其他表单字段）。', ['road','street','way'],'street','street address 是填写详细街道地址的惯用表达。','你的街道门牌地址是什么？'],
    ['Is there an easier ___ to open this package?', '指做事的方法，不是路。', ['road','street','way'],'way','a way to do something 是做某事的方法。','有更容易打开这个包裹的方法吗？'],
  ], ['请朋友告诉你去车站的路，并说自己已经在回家的路上。', 'Could you tell me the way to the station? I’m already on my way home.', '能告诉我去车站的路吗？我已经在回家路上了。','是否自然使用 the way to 与 on my way？']),
  group('arrive-reach-get-to', 'daily', '到达地点的三种常用结构', 'arrive at 小地点、arrive in 城市或国家；reach 直接接地点；get to 是日常口语。home/here/there 作方向副词时说 arrive home / get home。', [
    ['arrive','到达（不及物）','arrive at the station / arrive in Tokyo','We arrived at the hotel at noon.','我们中午到酒店。'],
    ['reach','到达；够到（及物）','reach the airport / reach the shelf','We reached the airport just in time.','我们及时到达机场。'],
    ['get to','到；抵达（口语）','get to the station / get home','How do I get to the museum?','我怎么去博物馆？'],
  ], [
    ['What time did you ___ at the station?', '空格后已经有 at。', ['arrive','reach','get to'],'arrive','arrive at a station；reach station 不加 at；get to 已含 to。','你几点到车站的？'],
    ['We should ___ the hotel by six.', '空格后是地点，留意哪种表达不需要另外加介词。', ['arrive','reach','get to'],'reach','reach 可以直接接地点；get to 也是完整合法结构。此题练习不加介词的 reach。','我们应该六点前到酒店。', ['get to']],
    ['Did you ___ in the city last night?', '空格后接 in + 城市。', ['arrive','reach','get to'],'arrive','arrive in 表示到达一个城市；reach the city 不加 in。','你昨晚到这个城市了吗？'],
    ['Could you show me how to ___ the nearest subway station?', '日常问路，选择口语表达。', ['arrive','reach','get to'],'get to','how to get to… 是日常问路常用句型；reach 语法也正确。','能告诉我怎么去最近的地铁站吗？', ['reach']],
  ], ['询问去机场怎么走，再说明自己几点能到机场。', 'How do I get to the airport? I should arrive at the airport by seven.', '我怎么去机场？我应该七点前到机场。','是否使用 get to / arrive at，并保留 reach the airport 的替换能力？']),
  group('wait-expect-hope', 'time', '等待、预期、希望', 'wait 是等待动作；expect 表示根据预期认为将发生；hope 表示希望好事发生，不代表确定。expect 与 hope 都接 that 从句时，语气侧重不同。', [
    ['wait','等待','wait for someone / wait until…','I’ll wait for you outside.','我会在外面等你。'],
    ['expect','预期；预计','expect someone to do / expect that…','I expect the train to be late.','我预计火车会晚点。'],
    ['hope','希望','hope to do / hope that…','I hope we can meet again soon.','我希望我们能很快再见。'],
  ], [
    ['Could you ___ for me near the entrance?', '等待某人。', ['wait','expect','hope'],'wait','wait for someone 是等待动作。','你能在入口附近等我吗？'],
    ['We ___ the delivery to arrive by noon.', '根据物流预期中午前到。', ['wait','expect','hope'],'expect','expect something to do 是表示预计的结构；hope 通常接 that 或 to do。','我们预计配送会在中午前到。'],
    ['I ___ you’ll feel better soon.', '表达对方不适时的善意愿望。', ['wait','expect','hope'],'hope','I hope + 从句 表达愿望；expect 强调预测而非祝愿。','希望你很快好起来。'],
    ['Let’s ___ until the rain stops.', '等到下雨结束再走。', ['wait','expect','hope'],'wait','wait until 表达持续等待到一个时间点。','我们等到雨停吧。'],
  ], ['告诉朋友你会在入口等他，预计他十分钟后到，并希望天气别下雨。', 'I’ll wait for you at the entrance. I expect you’ll be here in ten minutes. I hope it doesn’t rain.', '我会在入口等你。我预计你十分钟后到。希望别下雨。','三个动作分别是等待、预期、希望吗？']),
  group('on-time-in-time', 'time', '准时 vs 来得及', 'on time 指按约定或计划时间；in time 指及时赶上、在太晚之前。一个强调计划，一个强调结果不要错过。', [
    ['on time','准时；按计划','arrive on time / leave on time','The meeting started on time.','会议准时开始。'],
    ['in time','及时；来得及','in time for something / in time to do','We arrived in time for the movie.','我们及时赶上了电影。'],
  ], [
    ['The meeting began exactly at nine, ___ as scheduled.', '按事先约好的九点开始。', ['on time','in time'],'on time','计划时间准确无误，on time。','会议按计划九点整准时开始。'],
    ['We ran and got there just ___ to catch the bus.', '在车开走之前赶上。', ['on time','in time'],'in time','in time to do 表示及时做到、不至于太晚。','我们跑过去，刚好赶上公交。'],
    ['Please arrive ___ for your appointment; it’s at 2:00 sharp.', '准时赴约。', ['on time','in time'],'on time','arrive on time 强调约定时刻。','请准时赴约，预约两点整。'],
    ['The shop was about to close, but we made it ___.', '在关门前及时赶到。', ['on time','in time'],'in time','make it in time 表示勉强来得及。','商店快关门了，但我们及时赶到了。'],
  ], ['说明你没有准时到车站，却恰好赶上火车。', 'I didn’t arrive at the station on time, but I got there just in time to catch the train.', '我没准时到车站，但刚好赶上火车。','能否区分遵守约定时间与最终来得及？']),
  group('since-for-ago', 'time', '起点、时长、多久以前', 'since + 起始点，常配现在完成时；for + 时长；ago 从现在向过去推算，常配一般过去时。', [
    ['since','自……以来','since Monday / since 2020','I’ve lived here since March.','我从三月起一直住这里。'],
    ['for','持续……时间','for two years / for a while','I’ve lived here for two years.','我在这儿住了两年。'],
    ['ago','……以前','two days ago / a year ago','I moved here two years ago.','我两年前搬来这里。'],
  ], [
    ['I’ve known her ___ ten years.', '持续时长十年。', ['since','for','ago'],'for','for + 时间长短。','我认识她十年了。'],
    ['I’ve lived here ___ last July.', '起始点是去年七月。', ['since','for','ago'],'since','since + 起始时间。','我从去年七月起一直住这里。'],
    ['She called me two hours ___.', '发生在两小时前的一次电话。', ['since','for','ago'],'ago','时间量 + ago，常用一般过去时。','她两小时前打过电话给我。'],
    ['We waited ___ twenty minutes at the door.', '描述过去持续等待二十分钟。', ['since','for','ago'],'for','for 也能与一般过去时搭配，表达持续时长。','我们在门口等了二十分钟。'],
  ], ['用三句话分别说明你从何时学英语、学了多久、何时开始。', 'I’ve studied English since last July. I’ve studied it for six months. I started six months ago.', '我从去年七月起学英语。我学了六个月。我六个月前开始学。','since 接时间起点、for 接时长、ago 放在时长后。']),
  group('already-still-yet', 'time', '已经、仍然、还没或已经了吗', 'already 强调比预期早或已经；still 强调状态继续；yet 常在否定句和疑问句中表示到目前为止。', [
    ['already','已经','have already done','I’ve already eaten.','我已经吃过了。'],
    ['still','仍然；还在','still waiting / still not finished','Are you still waiting?','你还在等吗？'],
    ['yet','还（未）；已经（疑问）','not yet / have you…yet?','I haven’t finished yet.','我还没完成。'],
  ], [
    ['I’ve ___ booked the tickets, so you don’t need to.', '已完成购票，位置在 have 和 booked 之间。', ['already','still','yet'],'already','have already done 表示事情已经完成。','我已经订票了，你不用订。'],
    ['Are you ___ working on that report?', '工作状态仍持续。', ['already','still','yet'],'still','still doing 表示仍在做。','你还在写那份报告吗？'],
    ['The food hasn’t arrived ___.', '截至现在仍未送来，句尾。', ['already','still','yet'],'yet','否定现在完成时句尾常用 yet。','食物还没送到。'],
    ['Have you checked in ___?', '询问到目前为止是否办了手续，句尾。', ['already','still','yet'],'yet','Have you…yet? 是询问截至现在是否完成。already 在疑问句也可表达惊讶。','你已经办理值机了吗？', ['already']],
  ], ['说明你已经预订好了酒店，仍在等确认邮件，还没收到。', 'I’ve already booked the hotel. I’m still waiting for the confirmation email. I haven’t received it yet.', '我已经订好酒店。我还在等确认邮件。我还没收到。','完成、持续、尚未完成三个状态是否准确表达？']),
  group('late-later-latest-last', 'time', '迟到、稍后、最新、最后或上一次', 'late 可表示晚或迟到；later 指更晚/稍后；latest 指最新的；last 指最后一个或上一个时间段。', [
    ['late','迟到的；晚的','be late / late at night','Sorry I’m late.','抱歉我迟到了。'],
    ['later','稍后；更加晚','see you later / an hour later','I’ll call you later.','我晚点给你打电话。'],
    ['latest','最新的；最迟的','the latest news / at the latest','Have you heard the latest news?','你听到最新消息了吗？'],
    ['last','最后的；上一个','last week / the last train','We missed the last train.','我们错过了末班车。'],
  ], [
    ['Don’t worry; I’ll call you ___ this evening.', '今天晚上稍后打电话。', ['late','later','latest','last'],'later','later this evening 表示今天晚上稍后；late this evening 可表示很晚，语气不同。','别担心，我今晚晚点给你打电话。'],
    ['Please be here by eight at the ___.', '最迟几点。', ['late','later','latest','last'],'latest','at the latest 是最迟的固定表达。','请最迟八点到这里。'],
    ['I was ten minutes ___ for the meeting.', '会议迟到十分钟。', ['late','later','latest','last'],'late','be ten minutes late 是迟到十分钟。','我开会迟到了十分钟。'],
    ['I saw her ___ Friday.', '上周五。', ['late','later','latest','last'],'last','last Friday 指上一个周五。','我上周五见到了她。'],
  ], ['为迟到道歉，告诉朋友晚点联系，并询问末班车。', 'Sorry I’m late. I’ll call you later. What time is the last train?', '抱歉我迟到了。我晚点打给你。末班车几点？','late、later、last 三个形式是否正确？']),
  group('interested-interesting', 'feelings', '人感到有兴趣 vs 事物有趣', 'interested 描述感到兴趣的人；interesting 描述引起兴趣的内容。-ed 表感受，-ing 表引发感受是一条常见但非普遍的规律。', [
    ['interested','感兴趣的','be interested in something/doing','I’m interested in photography.','我对摄影感兴趣。'],
    ['interesting','有趣的；引起兴趣的','an interesting story / sound interesting','That sounds interesting.','听起来挺有趣。'],
  ], [
    ['Are you ___ in joining the class?', '问对方是否感兴趣。', ['interested','interesting'],'interested','be interested in doing 表示人的兴趣。','你有兴趣参加这个课程吗？'],
    ['It was an ___ talk about local culture.', '这次讲座能引起兴趣。', ['interested','interesting'],'interesting','talk 引起人的兴趣，修饰讲座用 interesting。','那是场有趣的当地文化讲座。'],
    ['She’s very ___ in birds.', '她对鸟类感兴趣。', ['interested','interesting'],'interested','人感到有兴趣使用 interested in。','她对鸟类很感兴趣。'],
    ['Your idea sounds really ___.', '主意听起来有趣。', ['interested','interesting'],'interesting','idea 引发兴趣，用 interesting。','你的主意听起来真有趣。'],
  ], ['向朋友表达你对这家博物馆感兴趣，展览也很有意思。', 'I’m interested in this museum. The exhibition looks interesting.', '我对这家博物馆感兴趣。展览看起来很有意思。','感受者 interested，引发兴趣的事物 interesting。']),
  group('bored-boring', 'feelings', '自己觉得无聊 vs 事物让人无聊', 'bored 说感受；boring 说引起无聊感的事物。说 I’m boring 通常是在说“我是个无趣的人”，不是“我觉得无聊”。', [
    ['bored','感到无聊的','be/get bored with','I got bored waiting for the bus.','等公交时我觉得无聊了。'],
    ['boring','乏味的；让人无聊的','a boring movie / boring work','The movie was a little boring.','电影有点乏味。'],
  ], [
    ['The children got ___ during the long wait.', '孩子们等得无聊。', ['bored','boring'],'bored','children 是感受者，get bored。','孩子们等了很久，觉得无聊了。'],
    ['It was a ___ meeting with no discussion.', '会议本身乏味。', ['bored','boring'],'boring','修饰引起无聊感的会议，boring。','那是一场没有讨论的乏味会议。'],
    ['I’m ___ with doing the same thing every day.', '表达自己厌倦重复。', ['bored','boring'],'bored','be bored with doing 表示厌倦做某事。','我厌倦了每天做同样的事。'],
    ['This game is getting ___. Let’s try another one.', '游戏变得无趣。', ['bored','boring'],'boring','游戏使人感到无聊，boring。','这个游戏开始变得无聊了，我们换一个吧。'],
  ], ['表达你等公交等得无聊，因为过程太乏味。', 'I’m getting bored because waiting here is boring.', '我开始觉得无聊，因为在这里等待太乏味了。','能否在同一句话中明确区分感受与原因？']),
  group('tired-tiring-exhausted', 'feelings', '疲劳、令人疲劳、精疲力尽', 'tired 描述疲劳感；tiring 描述令人疲劳的事情；exhausted 表示极度疲惫，程度更强。', [
    ['tired','疲倦的；累的','feel tired / tired of doing','I’m tired after work.','下班后我很累。'],
    ['tiring','让人疲倦的','a tiring day / a tiring journey','It was a tiring journey.','那是一段令人疲惫的旅程。'],
    ['exhausted','筋疲力尽的','feel exhausted / completely exhausted','I’m completely exhausted after the hike.','徒步后我筋疲力尽。'],
  ], [
    ['The six-hour drive was very ___.', '形容驾车过程让人累。', ['tired','tiring','exhausted'],'tiring','drive 是引起疲劳的事情，用 tiring。','六小时的车程很累人。'],
    ['I’m ___, but I can still finish this chapter.', '一般的疲倦，仍然有精力。', ['tired','tiring','exhausted'],'tired','tired 是一般的累；exhausted 程度更强，与仍有精力的描述不完全吻合。','我累了，但还能读完这一章。'],
    ['After carrying boxes all day, I was completely ___.', '强调精疲力尽。', ['tired','tiring','exhausted'],'exhausted','completely exhausted 是很自然的强烈疲惫搭配。','搬了一整天箱子后，我筋疲力尽。'],
    ['I’m ___ of waiting for another reply.', '厌倦等待。', ['tired','tiring','exhausted'],'tired','be tired of doing 表示厌烦，不只是体力累。','我厌倦了继续等待回复。'],
  ], ['告诉朋友旅途很累人，你现在非常疲惫，想休息。', 'It was a tiring journey. I’m exhausted now and need some rest.', '旅途很累人。我现在筋疲力尽，需要休息。','是否用 tiring 描述旅程、exhausted 描述人的程度？']),
  group('fun-funny', 'feelings', '好玩 vs 好笑或奇怪', 'fun 常指令人愉快的体验（名词或形容词）；funny 常表示引人发笑，也可表示奇怪。一个活动可以 fun，但不一定 funny。', [
    ['fun','乐趣；好玩的','have fun / a fun activity','We had fun at the park.','我们在公园玩得很开心。'],
    ['funny','好笑的；奇怪的','a funny joke / a funny smell','That was a funny joke.','那个笑话很好笑。'],
  ], [
    ['We had a lot of ___ at the picnic.', '开心的体验；注意名词结构。', ['fun','funny'],'fun','have a lot of fun 是玩得很开心。','我们野餐玩得非常开心。'],
    ['There’s a ___ smell coming from the cupboard.', '闻到奇怪的味道。', ['fun','funny'],'funny','funny 可指不寻常、奇怪。','橱柜里传出一股怪味。'],
    ['Have ___ on your vacation!', '祝玩得开心。', ['fun','funny'],'fun','Have fun! 是自然祝福。','祝你假期玩得开心！'],
    ['He told a ___ joke and everyone laughed.', '笑话引人发笑。', ['fun','funny'],'funny','funny joke 更直接表示好笑的笑话。','他讲了个好笑的笑话，大家都笑了。'],
  ], ['评价聚会很好玩，朋友讲的笑话也很好笑。', 'The party was fun, and your funny joke made everyone laugh.', '聚会很好玩，你的笑话也让大家笑了。','fun 是否指愉快体验，funny 是否指引发笑声？']),
  group('alone-lonely', 'feelings', '独处 vs 感到孤独', 'alone 描述没有其他人陪伴的客观状态；lonely 描述缺少联结、感到孤单的情绪。独处不必然孤独。', [
    ['alone','独自地；独自的','live alone / be alone','I often read alone in the evening.','晚上我经常独自阅读。'],
    ['lonely','感到孤独的','feel lonely / a lonely evening','I felt lonely after moving to a new city.','搬到新城市后我感到孤单。'],
  ], [
    ['I live ___, but I enjoy the quiet.', '客观上独居，但喜欢安静。', ['alone','lonely'],'alone','live alone 指独自居住；lonely 是感受。','我独自生活，但喜欢安静。'],
    ['She felt ___ even when she was surrounded by people.', '即使有人陪伴，仍感到孤独。', ['alone','lonely'],'lonely','lonely 强调情绪；alone 多表示独处。','即使身边有人，她也感到孤独。'],
    ['Would you like to be ___ for a few minutes?', '询问是否需要独处空间。', ['alone','lonely'],'alone','be alone 表示单独待一会儿。','你想单独待几分钟吗？'],
    ['I sometimes feel ___ when I’m far from my family.', '离家远感到孤单。', ['alone','lonely'],'lonely','feel lonely 表示孤独感。','远离家人时，我有时觉得孤独。'],
  ], ['表达你喜欢独自散步，但偶尔离家久了也会感到孤独。', 'I enjoy walking alone, but I sometimes feel lonely when I’m away from home for a long time.', '我喜欢独自散步，但离家久了有时也会感到孤独。','alone 是否指独处，lonely 是否指情绪？']),
  group('afraid-scared-worried', 'feelings', '害怕、受惊、担心', 'afraid 和 scared 都可表示害怕，scared 多偏直接情绪；worried 指对可能发生的问题持续担忧。I’m afraid… 也常是委婉告知坏消息，不必真的害怕。', [
    ['afraid','害怕；（委婉）恐怕','be afraid of / I’m afraid that…','I’m afraid we’re fully booked.','恐怕我们已订满了。'],
    ['scared','害怕的；受惊的','get scared / scared of','The loud noise made me scared.','巨响让我害怕。'],
    ['worried','担忧的','worried about / worried that…','I’m worried about missing the train.','我担心错过火车。'],
  ], [
    ['I’m ___ we don’t have a table available tonight.', '店员委婉说明没空桌。', ['afraid','scared','worried'],'afraid','I’m afraid… 是礼貌告知不太好的消息的惯用表达。','恐怕我们今晚没空桌了。'],
    ['The sudden bang really made the child ___.', '孩子突然被吓到，强调即时恐惧。', ['afraid','scared','worried'],'scared','make someone scared 表示使某人受惊；afraid 也能描述害怕，但这里突出突然受惊。','突然的巨响真把孩子吓到了。', ['afraid']],
    ['I’ve been ___ about tomorrow’s interview all day.', '一整天持续忧虑未来的事。', ['afraid','scared','worried'],'worried','worried about… 强调对未来事情的持续担忧。','我一整天都在担心明天的面试。'],
    ['I’m ___ I can’t join you this evening.', '婉拒邀请。', ['afraid','scared','worried'],'afraid','I’m afraid I can’t… 是常见委婉拒绝。','恐怕我今晚不能和你们一起去。'],
  ], ['礼貌告诉朋友恐怕要迟到，并解释你担心赶不上末班车。', 'I’m afraid I’ll be late. I’m worried about missing the last train.', '恐怕我要迟到。我担心赶不上末班车。','I’m afraid 与 worried about 的沟通作用是否区分？']),
  group('few-little-fewer-less', 'grammar', '可数和不可数的少', 'few/fewer 修饰可数复数；little/less 修饰不可数名词。a few/a little 表示有一些；无 a 的 few/little 往往强调量很少。less 也常用于时间、距离、钱等整体度量。', [
    ['few','很少（可数复数）','few people / a few apples','I have a few questions.','我有几个问题。'],
    ['little','很少（不可数）','little time / a little milk','There’s a little milk left.','还剩一点牛奶。'],
    ['fewer','更少（可数复数）','fewer cars / fewer mistakes','We made fewer mistakes this time.','这次我们犯的错更少。'],
    ['less','更少（不可数）','less water / less time','Could you add less sugar?','你能少加糖吗？'],
  ], [
    ['Could you give me a ___ minutes?', 'minutes 可数复数，a + 少量。', ['few','little','fewer','less'],'few','a few + 可数复数。','你能给我几分钟吗？'],
    ['Add a ___ water to the sauce.', 'water 不可数。', ['few','little','fewer','less'],'little','a little + 不可数。','给酱汁加一点水。'],
    ['There are ___ people here than yesterday.', 'people 可数复数，比较数量。', ['few','little','fewer','less'],'fewer','fewer + 可数复数是标准用法。','这里比昨天人少。'],
    ['I’d like ___ sugar than last time.', 'sugar 不可数，比上次少。', ['few','little','fewer','less'],'less','less + 不可数名词。','我希望糖比上次少一点。'],
  ], ['在咖啡馆请店员少加糖，并多给几张纸巾。', 'Could you add less sugar? And could I have a few extra tissues?', '能少加点糖吗？能再给我几张纸巾吗？','是否根据可数和不可数选用了 less 与 a few？']),
  group('many-much-a-lot-of', 'grammar', '许多：按可数性和语气选择', 'many 接可数复数；much 接不可数；a lot of 两者皆可，肯定句口语很自然。many/much 常见于疑问、否定、too/so 结构。', [
    ['many','许多（可数复数）','how many / too many people','How many guests are coming?','有多少客人要来？'],
    ['much','许多（不可数）','how much / too much salt','I don’t have much time.','我没有多少时间。'],
    ['a lot of','许多（两类皆可）','a lot of people / a lot of money','We have a lot of things to do.','我们有许多事情要做。'],
  ], [
    ['How ___ guests are coming?', 'guests 可数复数。', ['many','much','a lot of'],'many','how many + 可数复数。','有多少客人要来？'],
    ['How ___ water should I add?', 'water 不可数。', ['many','much','a lot of'],'much','how much + 不可数。','我该加多少水？'],
    ['There are ___ people at the market today.', '肯定句口语自然表达很多人。', ['many','much','a lot of'],'a lot of','a lot of people 在日常口语的肯定句很自然；many people 也正确。','今天市场上有很多人。', ['many']],
    ['I’ve got too ___ homework tonight.', 'homework 不可数、too 后接 much。', ['many','much','a lot of'],'much','too much + 不可数名词。','我今晚有太多作业。'],
  ], ['询问要买多少苹果、多少水，并说来的人很多。', 'How many apples and how much water do we need? A lot of people are coming.', '我们需要多少苹果和水？会有很多人来。','how many 与 how much 是否分别与可数、不可数匹配？']),
  group('another-other-others', 'grammar', '另一个、其他的、其他人或物', 'another + 单数名词（另外一个）；other + 名词（其他的）；others 单独作代词，不再接名词。the other 常表示两者中的另一个。', [
    ['another','另外一个；再一个','another cup / another day','Could I have another cup of tea?','我能再要一杯茶吗？'],
    ['other','其他的','other options / the other side','Do you have other options?','你们有其他选择吗？'],
    ['others','其他人或物（代词）','some… others…','Some people prefer tea; others prefer coffee.','有些人喜欢茶，其他人喜欢咖啡。'],
  ], [
    ['Could I try ___ size?', '再试一个尺码，单数。', ['another','other','others'],'another','another + 单数可数名词。','我能试另一个尺码吗？'],
    ['Do you have any ___ colors?', '其他颜色，复数名词。', ['another','other','others'],'other','other colors；others 已是代词，不能直接接 colors。','你有其他颜色吗？'],
    ['Some guests arrived early; ___ came later.', '其他客人作为代词。', ['another','other','others'],'others','others 代替 other guests，不再接名词。','一些客人早到了，其他客人晚到。'],
    ['Let’s meet on the ___ side of the street.', '街道另一侧，the 已给出。', ['another','other','others'],'other','the other side 表示两侧中的另一侧。','我们在街道另一边见吧。'],
  ], ['购物时请店员再给你一件试穿，并问还有其他颜色吗。', 'Could I try another one? Do you have any other colors?', '我能再试一件吗？还有其他颜色吗？','another one 与 other + 复数名词的结构是否正确？']),
  group('because-because-of', 'grammar', '原因从句与原因短语', 'because 后接完整句子（含主语和谓语）；because of 后接名词、代词或动名词短语。口语中都很常用。', [
    ['because','因为（后接从句）','because it rained / because I was tired','We stayed home because it was raining.','因为下雨，我们待在家。'],
    ['because of','因为（后接名词短语）','because of the rain / because of traffic','The train was late because of the snow.','火车因下雪晚点了。'],
  ], [
    ['We canceled the picnic ___ it was raining.', '后面是 it was raining 完整句。', ['because','because of'],'because','because + 从句。','因为下雨，我们取消了野餐。'],
    ['We were late ___ heavy traffic.', 'heavy traffic 是名词短语。', ['because','because of'],'because of','because of + 名词短语。','因为严重堵车，我们迟到了。'],
    ['I stayed home ___ I wasn’t feeling well.', '完整句表达原因。', ['because','because of'],'because','I wasn’t feeling well 有主语和谓语，用 because。','因为身体不舒服，我待在家。'],
    ['The trip was delayed ___ a problem with the train.', 'a problem… 是名词短语。', ['because','because of'],'because of','because of a problem 是原因短语。','行程因火车出了问题而延误。'],
  ], ['同一件迟到的事，分别用 because 与 because of 表达原因。', 'I was late because the traffic was heavy. I was late because of heavy traffic.', '因为交通拥堵，我迟到了。因为拥堵，我迟到了。','because 后有完整句，because of 后是名词短语。']),
  group('although-despite', 'grammar', '虽然：从句与名词短语', 'although 后接完整从句；despite 后接名词、代词或 doing。主句不用再用 but 重复表达转折；despite 不加 of。', [
    ['although','虽然（后接从句）','although it was cold','Although it was cold, we went out.','虽然天气冷，我们还是出门了。'],
    ['despite','尽管（后接短语）','despite the weather / despite being tired','We went out despite the rain.','尽管下雨，我们还是出门了。'],
  ], [
    ['___ it was raining, we went for a walk.', '空格后为完整句子。', ['Although','Despite'],'Although','although + it was raining（从句）。','虽然下雨，我们仍去散步了。'],
    ['We enjoyed the trip ___ the bad weather.', 'bad weather 是名词短语。', ['although','despite'],'despite','despite the bad weather；although 需要完整从句。','尽管天气不好，我们仍享受了旅行。'],
    ['___ feeling tired, she finished her homework.', 'feeling tired 是动名词短语。', ['Although','Despite'],'Despite','despite + doing 很常见；although 后接缩减的分词从句也可能，但此处练习 despite doing。','尽管很累，她还是做完作业。', ['Although']],
    ['I invited him, ___ I knew he was busy.', '后接完整句子。', ['although','despite'],'although','although I knew… 是完整让步从句。','虽然知道他很忙，我还是邀请了他。'],
  ], ['用两种方式说明虽然下雨，你们仍出去吃饭了。', 'Although it was raining, we went out for dinner. We went out for dinner despite the rain.', '尽管下雨，我们还是出去吃饭。','能否转换 although + 从句 和 despite + 名词？']),
  group('between-among', 'grammar', '在明确对象之间 vs 在群体之中', 'between 强调明确的对象或关系，可用于两个以上明确对象；among 强调身处一个群体或整体中，不宜简单理解为纯粹的二者/三者规则。', [
    ['between','在明确对象之间','between A and B / choose between','The café is between the two stores.','咖啡馆在两家商店之间。'],
    ['among','在一群人或物之中','among friends / among the trees','I found my keys among the papers.','我在一堆纸中找到了钥匙。'],
  ], [
    ['There’s a bakery ___ the bank and the station.', '明确在 A 和 B 之间。', ['between','among'],'between','between A and B 是固定表达。','银行和车站之间有家面包店。'],
    ['I feel comfortable ___ friends.', '在朋友群体中。', ['between','among'],'among','among friends 强调整个群体。','和朋友在一起，我觉得很自在。'],
    ['You can choose ___ these three clearly defined plans.', '在三个具体选项之间选择。', ['between','among'],'between','between 可用于三个或更多明确的个别选项；among 也可用于从集合选择。','你可以在这三个明确的方案之间选择。', ['among']],
    ['The note was hidden ___ a pile of papers.', '藏在杂乱纸堆之中。', ['between','among'],'among','among 强调被许多纸张包围；between 通常强调特定两侧或对象。','便签藏在一堆纸里。'],
  ], ['描述酒店在车站和公园之间，并说你在人群里找到了朋友。', 'The hotel is between the station and the park. I found my friend among the people waiting outside.', '酒店在车站和公园之间。我在外面等待的人群中找到了朋友。','是否用 between A and B 表示位置关系，用 among 表示群体？']),
  group('bring-up-grow-up', 'actions', '抚养长大、长大、提出话题', 'grow up 是不及物的长大；bring up someone 是抚养某人；bring up 可分短语也表示提出话题。', [
    ['grow up','长大；成长','grow up in a place','I grew up in a small town.','我在一个小镇长大。'],
    ['bring up','养育；提出','bring someone up / bring up a topic','My grandparents brought me up.','祖父母把我抚养长大。'],
  ], [
    ['Where did you ___?', '询问某人在哪里长大。', ['grow up','bring up'],'grow up','grow up 不带宾语，指自身成长。','你在哪里长大的？'],
    ['She was ___ by her grandparents.', '被长辈养育，使用被动。', ['grown up','brought up'],'brought up','be brought up 是被抚养长大。','她由祖父母抚养长大。'],
    ['Please don’t ___ that topic during dinner.', '不想在饭桌上提出某话题。', ['grow up','bring up'],'bring up','bring up a topic 是提及话题。','请不要在晚餐时提起那个话题。'],
    ['What do you want to be when you ___?', '长大后想成为什么。', ['grow up','bring up'],'grow up','when you grow up 指长大后。','你长大后想做什么？'],
  ], ['介绍你在哪里长大，并说是谁把你养大的。', 'I grew up near the sea. My parents brought me up there.', '我在海边长大。我父母在那里把我养大。','grow up 不带宾语；bring someone up 表示抚养。']),
];

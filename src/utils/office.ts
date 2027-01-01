import { officeWords } from '../data/officeWords';
import type { ScenarioReviews } from './scenarioReview';

export const sample = 'Could we extend the deadline by a day? We need to check whether the new settings affect performance. Please set aside some time to review the final report before the changes take effect.';
export const readingParts = (text: string) => text.split(/([a-zA-Z]+(?:[’'-][a-zA-Z]+)*)/g);
export const selection = (s: string) => s.trim().replace(/\s+/g,' ').slice(0,80);

export function gapPlan(records: ScenarioReviews, excluded: ReadonlySet<string>, today: string) {
  return officeWords.filter(w => !excluded.has(w.term)).flatMap(w => w.examples.map((example,i) => {
    const id = 'gap-' + w.term + '-' + i;
    const record = records[id];
    const rank = !record ? 2 : !record.results[0] ? 0 : record.nextDay <= today ? 1 : 3;
    const pattern = new RegExp('\\b' + w.term + 's?\\b','i');
    const answer = example.en.match(pattern)?.[0].toLowerCase() ?? '';
    return { id, rank, answer, lastDay:record?.lastDay ?? '', term:w.term, tip:w.usageNote, usage:w.usages[i], example,
      masked:example.en.replace(pattern,'_____') };
  })).sort((a,b) => a.rank-b.rank || a.lastDay.localeCompare(b.lastDay) ||
    a.id.slice(-1).localeCompare(b.id.slice(-1)) || a.term.localeCompare(b.term)).slice(0,5);
}

export const threads = [
  {id:'review', title:'协调交付时间', turns:[
    ['Is the report ready?', '说明还在核对最后两个数字。', "I'm still checking the last two figures.", 'still + 进行时说明工作还在继续。'],
    ['Can you send it by noon?', '提出下午三点交付，询问对方是否方便。', 'Would 3 p.m. work for you instead?', '用具体的替代时间接住对方的请求。'],
    ['Sure. Could you flag any changes?', '答应，并说明会标出修改过的行。', "Of course. I'll highlight the rows I changed.", '用 will 说明接下来会采取的行动。'],
  ]},
  {id:'hotel',title:'修改酒店订单',turns:[
    ['How can I help with your booking?', '把周四入住改为周五。', "I'd like to move my check-in date from Thursday to Friday.", 'from A to B 交代前后日期。'],
    ['Would you like to change your check-out date too?', '保持退房日期不变，问总价。','No, please keep the same check-out date. What would the new total be?', 'the new total 指修改后的总价。'],
    ['It comes to $180, including tax.', '确认接受，并请对方发邮件确认。','That works for me. Could you email me a confirmation?', '确认订单可用 a confirmation。'],
  ]},
  {id:'bug',title:'反馈软件问题',turns:[
    ['What happens when you open the file?', '说明应用卡住，但没有出现报错。','The app freezes, but no error message appears.', '可复现的现象用一般现在时。'],
    ['Does it happen with every file?', '只在超过 10 MB 的文件上出现。','It only happens with files larger than 10 MB.', '形容词短语放在 files 后限定范围。'],
    ['Can you share an example?', '说明原文件保密，提出制作测试文件。', "The original is confidential, but I can create a test file.", '先说明限制，再给可行的替代方案。'],
  ]},
  {id:'return',title:'处理网购退货',turns:[
    ['What seems to be the problem?', '说明收到的杯子有裂痕。','The mug I received has a crack in it.', 'I received 修饰 mug。'],
    ['Would you like a replacement?', '更想退款，并询问是否需要寄回。',"I'd prefer a refund. Do I need to send it back?", 'prefer 后可以直接接名词。'],
    ['Yes, we will send a prepaid label.', '表示感谢，询问退款需要多久。','Thanks. How long will it take to get my refund?', 'How long 询问时长。'],
  ]},
];

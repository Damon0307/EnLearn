export interface MeetingScenario {
  id: string;
  title: string;
  role: string;
  situation: string;
  goal: string;
  prompts: { question: string; sample: string; tip: string }[];
}

export const MEETING_SCENARIOS: MeetingScenario[] = [
  {
    id: 'standup', title: '站会 · 进度与阻塞', role: 'Emily · Project Lead',
    situation: '你正在为一款家电开发触屏 UI。界面实现接近完成，但今天的硬件联调被阻塞。',
    goal: '说明进展、阻塞、影响与下一步，不做无法兑现的承诺。',
    prompts: [
      { question: "Morning! Could you give us a quick update on the touchscreen UI? Are we still on track?", sample: "The main screens are implemented, and I'm validating the remaining interactions. We're currently blocked by the hardware integration, so the schedule is at risk.", tip: '先讲已完成的工作，然后明确当前风险。' },
      { question: "What's blocking the integration, and do you need help from another team?", sample: "We're waiting for the updated display driver. I've asked the firmware team to confirm their ETA, and I'll use a simulator to keep validating the UI in the meantime.", tip: '明确依赖项、负责人以及可以并行推进的事情。' },
      { question: "When can you give us a reliable timeline for the next milestone?", sample: "I can share a revised estimate after the driver is available and we've completed the integration tests. I'll send an update by the end of the day.", tip: '区分确定的行动时间与尚不确定的交付时间。' },
    ],
  },
  {
    id: 'hmi', title: '技术讨论 · HMI 性能权衡', role: 'Alex · Embedded Architect',
    situation: '设计师希望增加页面切换动画，但测试机出现掉帧，且可用 RAM 比预期更少。',
    goal: '用证据说明限制，提出替代方案，并推动双方确认下一步。',
    prompts: [
      { question: "The page transition looks a little choppy. Do you know what's causing it?", sample: "Our initial profiling suggests the rendering workload is exceeding the frame budget. The limited RAM also makes large intermediate buffers difficult to allocate.", tip: '用 suggests 等词说明初步判断，不把假设说成事实。' },
      { question: "Could we keep the original animation by optimizing the renderer?", sample: "That's worth investigating, but it may take more time than we have before the milestone. As a short-term option, we could simplify the transition and profile the heavier animation separately.", tip: '先认同对方建议，再说明时间和技术权衡。' },
      { question: "How would you decide whether the simplified transition is good enough?", sample: "I'd measure frame times on the target hardware and review the perceived smoothness with the design team. If both meet the agreed criteria, we can proceed with the simplified version.", tip: '用共同的验收标准结束技术争论。' },
    ],
  },
  {
    id: 'scope', title: '需求变更 · 委婉拒绝', role: 'Jordan · Product Manager',
    situation: '距离版本冻结只有几天，产品经理提出增加一个新的设置功能；你已经有既定交付任务。',
    goal: '不直接拒绝，不随意承诺；澄清优先级并提供权衡选项。',
    prompts: [
      { question: "Could you squeeze one more settings feature into this release? It seems fairly small.", sample: "I understand why the feature is important. Before committing, I'd like to assess the impact on the current scope and our test coverage.", tip: '先认可业务价值，再对承诺设置合理边界。' },
      { question: "We really need it by Friday. What would have to change?", sample: "We could prioritize it for Friday if we defer one of the existing items, or we could keep the current release scope and target the next iteration.", tip: '提出具体选择，而不是只强调自己没时间。' },
      { question: "Which option would you recommend and why?", sample: "I'd recommend keeping the release scope stable until we understand the testing impact. If the new feature is critical, let's agree which item to move out and confirm the revised plan.", tip: '清晰表达建议及理由，同时保留决策协作空间。' },
    ],
  },
  {
    id: 'incident', title: '排障 · 测试与复盘', role: 'Sam · QA Lead',
    situation: '测试发现设备偶尔在返回主页面时无响应。目前已有复现线索，但还未定位根因。',
    goal: '描述现象与证据、澄清未知因素、制定有行动负责人的排查计划。',
    prompts: [
      { question: "QA found an intermittent freeze when returning to the home screen. What's your initial assessment?", sample: "We've reproduced it under repeated navigation, but we haven't confirmed the root cause yet. I'm collecting logs around the transition and checking whether it's related to the event queue.", tip: '区分已确认的现象与正在调查的原因。' },
      { question: "Is there a workaround we can share with the test team for now?", sample: "For the affected test build, restarting the unit restores normal operation. That's a temporary workaround, not a fix, and we're continuing to investigate the underlying issue.", tip: '区分临时 workaround 与长期 fix，不淡化影响。' },
      { question: "What's your plan for the next update?", sample: "I'll isolate the smallest reproducible case, review the logs with the firmware team, and report back with confirmed findings and the next steps after our debugging session.", tip: '说明具体排查行动和下一次更新节点。' },
    ],
  },
];

import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { OfficePractice } from '../OfficePractice';
import { officeWords } from '../../data/officeWords';

it('renders a quiet study desk with four activities and no automatic enrollment', () => {
  const enroll = vi.fn(async () => true);
  const complete = vi.fn();
  const markup = renderToStaticMarkup(<OfficePractice dictionary={officeWords} saved={[]}
    excluded={new Set()} enroll={enroll} back={vi.fn()} complete={complete}/>);
  for (const label of ['阅读查词','搭配填空','消息实战','写作纠错','加入学习','延长期限','发送给 DeepSeek 批改']) {
    expect(markup).toContain(label);
  }
  expect(markup).not.toContain('<audio');
  expect(complete).not.toHaveBeenCalled();
  expect(enroll).not.toHaveBeenCalled();
});

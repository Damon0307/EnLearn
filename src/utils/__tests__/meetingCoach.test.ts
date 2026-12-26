import { describe, expect, it } from 'vitest';
import { meetingMessages, parseMeetingFeedback, validateMeetingRequest } from '../meetingCoach';

const turns = [{ question: 'Are we still on track?', answer: 'We are blocked on the display driver.' }];

describe('meeting coach', () => {
  it('keeps the real transcript and scenario in the AI prompt', () => {
    const request = validateMeetingRequest({ scenarioId: 'standup', turns });
    const messages = meetingMessages(request.scenario, request.turns);
    expect(JSON.parse(messages[1].content).transcript).toEqual(turns);
    expect(JSON.parse(messages[1].content).finalTurn).toBe(false);
  });
  it('rejects invalid scenarios, blank answers and overlong sessions', () => {
    expect(() => validateMeetingRequest({ scenarioId: 'fake', turns })).toThrow();
    expect(() => validateMeetingRequest({ scenarioId: 'standup', turns: [{ question: 'x', answer: ' ' }] })).toThrow();
    expect(() => validateMeetingRequest({ scenarioId: 'standup', turns: [...turns, ...turns, ...turns, ...turns] })).toThrow();
  });
  it('requires a follow-up in nonfinal turns and strips it in the final turn', () => {
    const reply = { feedback: '说明清晰。', betterAnswer: 'The driver is blocking our work.', nextQuestion: 'What is the ETA?' };
    expect(parseMeetingFeedback(reply, false)).toEqual(reply);
    expect(parseMeetingFeedback(reply, true).nextQuestion).toBe('');
    expect(() => parseMeetingFeedback({ ...reply, nextQuestion: '' }, false)).toThrow();
  });
});

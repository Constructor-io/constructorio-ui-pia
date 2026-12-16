import { CioClient } from '../../src/hooks/useCioPia';

export type MockAgent = {
  getQnaZeroStateInsights: jest.MockedFunction<CioClient['agent']['getQnaZeroStateInsights']>;
  getQnaInsights: jest.MockedFunction<CioClient['agent']['getQnaInsights']>;
  getRecs: jest.Mock;
};

export type TestMockClient = {
  agent: MockAgent;
  tracker: Record<string, jest.Mock>;
};

export function createMockCioClient(): TestMockClient {
  return {
    agent: {
      getQnaZeroStateInsights: jest
        .fn()
        .mockResolvedValue({ result_id: 'mock-id', status: 'complete' }),
      getQnaInsights: jest
        .fn()
        .mockResolvedValue({ result_id: 'mock-id', status: 'complete', message: '' }),
      getRecs: jest.fn().mockResolvedValue({ title: '', items: null, refinement: null }),
    },
    tracker: {
      trackProductInsightsAgentViews: jest.fn(),
      trackProductInsightsAgentView: jest.fn(),
      trackProductInsightsAgentOutOfView: jest.fn(),
      trackProductInsightsAgentFocus: jest.fn(),
      trackProductInsightsAgentQuestionClick: jest.fn(),
      trackProductInsightsAgentQuestionSubmit: jest.fn(),
      trackProductInsightsAgentAnswerView: jest.fn(),
      trackProductInsightsAgentAnswerFeedback: jest.fn(),
      trackProductInsightsAgentResultClick: jest.fn(),
    },
  } as unknown as TestMockClient;
}

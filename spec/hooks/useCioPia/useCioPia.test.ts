import { renderHook, act } from '@testing-library/react';
import useCioPia from '../../../src/hooks/useCioPia';
import usePiaClient from '../../../src/hooks/usePiaClient';
import { createMockCioClient } from '../../helpers/mockCioClient';

jest.mock('../../../src/hooks/usePiaClient', () => ({
  __esModule: true,
  default: jest.fn(({ cioClient, threadId }: any) => ({
    cioClient,
    threadId: threadId || 'generated-thread-id',
  })),
}));

const mockUsePiaClient = usePiaClient as jest.MockedFunction<typeof usePiaClient>;

describe('Testing Hook: useCioPia', () => {
  const mockClient = createMockCioClient();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('deprecated parameters merge', () => {
    it('maps snake_case deprecated parameters to camelCase for answerResults', async () => {
      const { result } = renderHook(() =>
        useCioPia({
          apiKey: 'test-key',
          itemId: 'item-1',
          cioClient: mockClient as any,
          parameters: { guard: true, pre_filter_expression: '{"brand":"Nike"}' },
        }),
      );

      act(() => {
        result.current.answers.getAnswer('What is this?');
      });

      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
      });

      expect(mockClient.agent.getQnaInsights).toHaveBeenCalledWith(
        expect.objectContaining({
          guard: true,
          qsParam: { pre_filter_expression: { brand: 'Nike' } },
        }),
      );
    });

    it('typed parameters take precedence over deprecated parameters', async () => {
      const { result } = renderHook(() =>
        useCioPia({
          apiKey: 'test-key',
          itemId: 'item-1',
          cioClient: mockClient as any,
          parameters: { pre_filter_expression: '{"brand":"Old"}' },
          answerParameters: { preFilterExpression: { brand: 'New' } },
        }),
      );

      act(() => {
        result.current.answers.getAnswer('What is this?');
      });

      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
      });

      expect(mockClient.agent.getQnaInsights).toHaveBeenCalledWith(
        expect.objectContaining({
          qsParam: { pre_filter_expression: { brand: 'New' } },
        }),
      );
    });

    it('drops unsupported deprecated parameters', async () => {
      renderHook(() =>
        useCioPia({
          apiKey: 'test-key',
          itemId: 'item-1',
          cioClient: mockClient as any,
          parameters: { ef_test_cell: 'variant_a', num_results: 5 },
        }),
      );

      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
      });

      expect(mockClient.agent.getQnaZeroStateInsights.mock.calls[0][0]).toEqual({
        pageContext: { pageType: 'pdp', itemId: 'item-1' },
        numQuestions: 5,
        stream: false,
      });
    });

    it('does not pass parameters when neither deprecated nor typed params are provided', async () => {
      renderHook(() =>
        useCioPia({
          apiKey: 'test-key',
          itemId: 'item-1',
          cioClient: mockClient as any,
        }),
      );

      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
      });

      expect(mockClient.agent.getQnaZeroStateInsights.mock.calls[0][0]).toEqual({
        pageContext: { pageType: 'pdp', itemId: 'item-1' },
        stream: false,
      });
    });
  });

  it('forwards test cells to the client layer', () => {
    renderHook(() =>
      useCioPia({
        apiKey: 'test-key',
        itemId: 'item-1',
        cioClient: mockClient as any,
        testCells: { constructorio: 'variant_a' },
      }),
    );

    expect(mockUsePiaClient).toHaveBeenCalledWith(
      expect.objectContaining({ testCells: { constructorio: 'variant_a' } }),
    );
  });
});

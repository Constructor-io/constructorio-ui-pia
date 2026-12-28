import { renderHook, act } from '@testing-library/react';
import useSuggestedQuestions from '../../../src/hooks/useSuggestedQuestions';
import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import type { ConstructorClientOptions } from '@constructor-io/constructorio-client-javascript/lib/types';
import { createMockCioClient } from '../../helpers/mockCioClient';
import { AgentRequestError } from '../../../src/errors';
import { LIBRARY_TAG } from '../../../src/utils/libraryTag';
import { DEMO_API_KEY } from '../../../src/constants';

const testItemId = 'test-item-id';
const newTestItemId = 'new-test-item-id';
const testQuestions = [
  { value: 'Mock question 1' },
  { value: 'Mock question 2' },
  { value: 'Mock question 3' },
];
const newTestQuestions = [
  { value: 'New mock question 1' },
  { value: 'New mock question 2' },
  { value: 'New mock question 3' },
];
const zeroState = (options: string[]) => ({
  result_id: 'zero-state-result-id',
  status: 'complete' as const,
  follow_up_refinement: { options },
});
const testZeroState = zeroState(['Mock question 1', 'Mock question 2', 'Mock question 3']);
const newTestZeroState = zeroState([
  'New mock question 1',
  'New mock question 2',
  'New mock question 3',
]);

describe('Testing Hook: useSuggestedQuestions', () => {
  const mockClient = createMockCioClient();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches and returns suggested questions', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce(testZeroState);

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
      }),
    );

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toEqual([]);
    expect(result.current.error).toBeNull();

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(testQuestions);
    expect(result.current.data.length).toBe(testQuestions.length);
    expect(result.current.error).toBeNull();
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      stream: false,
    });
  });

  it('reports isPiaDisabled from the features.disable_pia the service returns', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce({
      ...zeroState([]),
      features: { disable_pia: true },
    });

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
      }),
    );

    expect(result.current.isPiaDisabled).toBe(false);

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isPiaDisabled).toBe(true);
    expect(result.current.data).toEqual([]);
  });

  it.each([
    ['disable_pia is false', { features: { disable_pia: false } }],
    ['features is absent', {}],
  ])('leaves isPiaDisabled false when %s', async (_label, extra) => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce({ ...testZeroState, ...extra });

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
      }),
    );

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isPiaDisabled).toBe(false);
    expect(result.current.data).toEqual(testQuestions);
  });

  it('handles errors when fetching questions fails', async () => {
    const mockError = new Error('Mock error');
    mockClient.agent.getQnaZeroStateInsights.mockRejectedValueOnce(mockError);

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
      }),
    );

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual([]);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error!.message).toBe('Mock error');
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      stream: false,
    });
  });

  it('refetch questions when getSuggestedQuestions function is called', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce(testZeroState);

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
      }),
    );

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    mockClient.agent.getQnaZeroStateInsights.mockClear();
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce(newTestZeroState);

    // Call the getSuggestedQuestions function
    await act(async () => {
      result.current.getSuggestedQuestions();
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    // Check state after refetch
    expect(result.current.data).toEqual(newTestQuestions);
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledTimes(1);
  });

  it('does not fetch if no client provided', async () => {
    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: undefined,
      }),
    );

    expect(result.current.data).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(mockClient.agent.getQnaZeroStateInsights).not.toHaveBeenCalled();
  });

  it('refetch when itemId changes', async () => {
    mockClient.agent.getQnaZeroStateInsights
      .mockResolvedValueOnce(testZeroState)
      .mockResolvedValueOnce(newTestZeroState);

    const { result, rerender } = renderHook((props) => useSuggestedQuestions(props), {
      initialProps: {
        itemId: testItemId,
        cioClient: mockClient,
      },
    });

    // Initial render
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.data).toEqual(testQuestions);

    // Rerender with a different itemId
    rerender({
      itemId: newTestItemId,
      cioClient: mockClient,
    });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.data).toEqual(newTestQuestions);
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      stream: false,
    });
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: newTestItemId },
      stream: false,
    });
  });

  it('does not refetch when only the client identity changes', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValue(testZeroState);

    const { rerender } = renderHook((props) => useSuggestedQuestions(props), {
      initialProps: { itemId: testItemId, cioClient: mockClient },
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledTimes(1);

    // A new client object describing the same request: nothing is asked again.
    const rebuiltClient = createMockCioClient();
    rerender({ itemId: testItemId, cioClient: rebuiltClient });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(rebuiltClient.agent.getQnaZeroStateInsights).not.toHaveBeenCalled();
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledTimes(1);
  });

  it('fetches once a client arrives where there was none', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValue(testZeroState);

    const { result, rerender } = renderHook((props) => useSuggestedQuestions(props), {
      initialProps: { itemId: testItemId, cioClient: undefined },
    });

    expect(mockClient.agent.getQnaZeroStateInsights).not.toHaveBeenCalled();

    rerender({ itemId: testItemId, cioClient: mockClient });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledTimes(1);
    expect(result.current.data).toEqual(testQuestions);
  });

  it('uses the latest client once something does change the request', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValue(testZeroState);
    const laterClient = createMockCioClient();
    laterClient.agent.getQnaZeroStateInsights.mockResolvedValue(newTestZeroState);

    const { result, rerender } = renderHook((props) => useSuggestedQuestions(props), {
      initialProps: { itemId: testItemId, cioClient: mockClient },
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    rerender({ itemId: newTestItemId, cioClient: laterClient });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(laterClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: newTestItemId },
      stream: false,
    });
    expect(result.current.data).toEqual(newTestQuestions);
  });

  it('sends variationId in the page context', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce(testZeroState);

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        variationId: 'test-variation-id',
        cioClient: mockClient,
      }),
    );

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId, variationId: 'test-variation-id' },
      stream: false,
    });
    expect(result.current.data).toEqual(testQuestions);
  });

  it('sends numResults as numQuestions', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce(testZeroState);
    const parameters = { numResults: 2 };

    renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
        parameters,
      }),
    );

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      numQuestions: 2,
      stream: false,
    });
  });

  it('fetches again when parameters change', async () => {
    mockClient.agent.getQnaZeroStateInsights
      .mockResolvedValueOnce(testZeroState)
      .mockResolvedValueOnce(newTestZeroState);
    const initialParameters = { numResults: 3 };
    const updatedParameters = { numResults: 1 };

    const { result, rerender } = renderHook((props) => useSuggestedQuestions(props), {
      initialProps: {
        itemId: testItemId,
        cioClient: mockClient,
        parameters: initialParameters,
      },
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.data).toEqual(testQuestions);

    rerender({
      itemId: testItemId,
      cioClient: mockClient,
      parameters: updatedParameters,
    });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(newTestQuestions);
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledTimes(2);
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenLastCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      numQuestions: 1,
      stream: false,
    });
  });

  it('fetches again when parameters are removed', async () => {
    mockClient.agent.getQnaZeroStateInsights
      .mockResolvedValueOnce(testZeroState)
      .mockResolvedValueOnce(newTestZeroState);
    const initialParameters = { numResults: 3 };

    const { result, rerender } = renderHook(
      (props: Parameters<typeof useSuggestedQuestions>[0]) => useSuggestedQuestions(props),
      {
        initialProps: {
          itemId: testItemId,
          cioClient: mockClient,
          parameters: initialParameters,
        },
      },
    );

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.data).toEqual(testQuestions);

    rerender({
      itemId: testItemId,
      cioClient: mockClient,
      parameters: undefined,
    });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(newTestQuestions);
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenCalledTimes(2);
    expect(mockClient.agent.getQnaZeroStateInsights).toHaveBeenLastCalledWith({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      stream: false,
    });
  });

  it('turns an API rejection into an AgentRequestError with its status', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockRejectedValueOnce(
      Object.assign(new Error(), { status: 500, trace_id: 'trace-500' }),
    );

    const { result } = renderHook(() =>
      useSuggestedQuestions({ itemId: testItemId, cioClient: mockClient }),
    );
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.error).toBeInstanceOf(AgentRequestError);
    expect((result.current.error as AgentRequestError).status).toBe(500);
    expect((result.current.error as AgentRequestError).traceId).toBe('trace-500');
  });

  it('returns no questions when the reply has no options', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce({
      result_id: 'zero-state-result-id',
      status: 'complete',
    });

    const { result } = renderHook(() =>
      useSuggestedQuestions({ itemId: testItemId, cioClient: mockClient }),
    );
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.data).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('does not send preFilterExpression', async () => {
    mockClient.agent.getQnaZeroStateInsights.mockResolvedValueOnce(testZeroState);

    renderHook(() =>
      useSuggestedQuestions({
        itemId: testItemId,
        cioClient: mockClient,
        parameters: { numResults: 2, preFilterExpression: { name: 'brand', value: 'Nike' } },
      }),
    );
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaZeroStateInsights.mock.calls[0][0]).toEqual({
      pageContext: { pageType: 'pdp', itemId: testItemId },
      numQuestions: 2,
      stream: false,
    });
  });

  it("sends its requests with the library tag on the host's own client", async () => {
    const fetch = jest.fn(async () => ({
      ok: true,
      json: async () => testZeroState,
    }));
    const hostClient = new ConstructorIOClient({
      apiKey: DEMO_API_KEY,
      version: 'ciojs-client-host',
      fetch,
    } as ConstructorClientOptions);

    renderHook(() => useSuggestedQuestions({ itemId: testItemId, cioClient: hostClient }));
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    const url = new URL(fetch.mock.calls[0][0] as unknown as string);
    expect(url.searchParams.get('c')).toBe(LIBRARY_TAG);
  });
});

import { renderHook, act } from '@testing-library/react';
import useAnswerResults from '../../../src/hooks/useAnswerResults';
import { DEMO_QUESTION } from '../../../src/constants';
import {
  testGetAnswersApiResponse,
  testQnaInsightsApiResponse,
  testTransformedItems,
} from '../../localExamples';
import { createMockCioClient } from '../../helpers/mockCioClient';
import { AgentRequestError } from '../../../src/errors';

describe('Testing Hook: useAnswerResults', () => {
  const mockClient = createMockCioClient();

  // The qna API response, without item_results by default
  const mockApiResponse = {
    ...testQnaInsightsApiResponse,
    item_results: undefined,
  };
  const mockApiResponseWithItemResults = testQnaInsightsApiResponse;

  // The same answer in the shape the widget reads
  const mockResponse = {
    qna_result_id: 'sample-result-id',
    value: 'Sample answer to the given question',
    thread_id: 'sample-thread-id',
    status: 'complete',
    follow_up_questions: [
      { value: 'Sample follow-up question 1' },
      { value: 'Sample follow-up question 2' },
      { value: 'Sample follow-up question 3' },
    ],
  };
  const mockResponseWithItemResults = {
    ...mockResponse,
    item_results: testGetAnswersApiResponse.item_results,
  };

  const testProps = {
    itemId: 'test-item-id',
    cioClient: mockClient,
  };

  const testQuestion = DEMO_QUESTION;

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient.agent.getQnaInsights.mockResolvedValue(mockApiResponse);
  });

  it('initializes with default state', () => {
    const { result } = renderHook(() => useAnswerResults(testProps));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBe(null);
    expect(result.current.items).toBe(null);
    expect(result.current.error).toBe(null);
    expect(mockClient.agent.getQnaInsights).not.toHaveBeenCalled();
  });

  it('clear forgets the answer', async () => {
    const { result } = renderHook(() => useAnswerResults(testProps));
    await act(async () => {
      result.current.getAnswer(testQuestion);
    });
    expect(result.current.data).not.toBeNull();

    act(() => result.current.clear());

    expect(result.current.data).toBeNull();
    expect(result.current.items).toBeNull();
  });

  it('clear drops a response still in flight and stops loading', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockClient.agent.getQnaInsights.mockReturnValueOnce(
      new Promise((r) => {
        resolve = r;
      }) as never,
    );
    const { result } = renderHook(() => useAnswerResults(testProps));
    act(() => result.current.getAnswer(testQuestion));
    expect(result.current.isLoading).toBe(true);

    act(() => result.current.clear());
    expect(result.current.isLoading).toBe(false);

    await act(async () => {
      resolve(mockApiResponseWithItemResults);
    });
    expect(result.current.data).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('fetches and returns answer results when getAnswer is called', async () => {
    const { result } = renderHook(() => useAnswerResults(testProps));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBe(null);
    expect(result.current.items).toBe(null);
    expect(result.current.error).toBe(null);

    // Wait for the async operation to complete
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaInsights).toHaveBeenCalledWith({
      shopperInput: testQuestion,
      pageContext: { pageType: 'pdp', itemId: testProps.itemId },
      stream: false,
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(mockResponse);
    expect(result.current.error).toBe(null);
    expect(result.current.data!.item_results).toBeUndefined();
  });

  it('fetches and transforms answer results with item_results when available', async () => {
    mockClient.agent.getQnaInsights.mockResolvedValue(mockApiResponseWithItemResults);

    const { result } = renderHook(() => useAnswerResults(testProps));
    act(() => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBe(null);
    expect(result.current.items).toBe(null);
    expect(result.current.error).toBe(null);

    // Wait for the async operation to complete
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(mockResponseWithItemResults);
    expect(result.current.error).toBe(null);
    expect(result.current.items).toEqual(testTransformedItems);
  });

  it('handles errors when fetching answer results', async () => {
    const errorMessage = 'Failed to fetch';
    mockClient.agent.getQnaInsights.mockRejectedValue(new Error(errorMessage));

    const { result } = renderHook(() => useAnswerResults(testProps));
    act(() => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBe(null);
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error!.message).toBe(errorMessage);
  });

  it('shows a partial answer that has text as a normal answer', async () => {
    mockClient.agent.getQnaInsights.mockResolvedValue({
      ...mockApiResponse,
      status: 'partial',
      message: 'The first part of the answer',
    });
    const { result } = renderHook(() => useAnswerResults(testProps));

    await act(async () => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.data!.value).toBe('The first part of the answer');
    expect(result.current.data!.status).toBe('partial');
  });

  it('treats a partial answer with no text as an error', async () => {
    mockClient.agent.getQnaInsights.mockResolvedValue({
      result_id: 'partial-id',
      status: 'partial',
    });
    const { result } = renderHook(() => useAnswerResults(testProps));

    await act(async () => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it('turns an API rejection into an AgentRequestError with its status', async () => {
    // The JS client rejects a non-2xx reply with a plain Error that carries `status`.
    mockClient.agent.getQnaInsights.mockRejectedValue(Object.assign(new Error(), { status: 400 }));
    const { result } = renderHook(() => useAnswerResults(testProps));

    await act(async () => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.error).toBeInstanceOf(AgentRequestError);
    expect((result.current.error as AgentRequestError).status).toBe(400);
  });

  it('refetch data when getAnswer is called again', async () => {
    const { result } = renderHook(() => useAnswerResults(testProps));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    mockClient.agent.getQnaInsights.mockClear();

    // Call getAnswer again
    act(() => {
      result.current.getAnswer(testQuestion);
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaInsights).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toEqual(mockResponse);
  });

  it('keeps getAnswer stable and current when only identities change', async () => {
    const { result, rerender } = renderHook((props) => useAnswerResults(props), {
      initialProps: { ...testProps, parameters: { guard: true } },
    });

    const firstGetAnswer = result.current.getAnswer;

    const rebuiltClient = createMockCioClient();
    rebuiltClient.agent.getQnaInsights.mockResolvedValue(mockApiResponse);
    rerender({ ...testProps, cioClient: rebuiltClient, parameters: { guard: true } });

    expect(result.current.getAnswer).toBe(firstGetAnswer);

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(rebuiltClient.agent.getQnaInsights).toHaveBeenCalledTimes(1);
    expect(mockClient.agent.getQnaInsights).not.toHaveBeenCalled();
  });

  it('updates dependency when itemId changes', async () => {
    const { result, rerender } = renderHook((props) => useAnswerResults(props), {
      initialProps: testProps,
    });

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    mockClient.agent.getQnaInsights.mockClear();

    const newProps = {
      ...testProps,
      itemId: 'new-test-item-id',
    };

    rerender(newProps);

    const newQuestion = 'How do I use this?';
    act(() => {
      result.current.getAnswer(newQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaInsights).toHaveBeenCalledWith({
      shopperInput: newQuestion,
      pageContext: { pageType: 'pdp', itemId: newProps.itemId },
      stream: false,
    });
  });

  it('sends threadId and variationId in the qna request', async () => {
    const propsWithIds = {
      itemId: 'test-item-id',
      threadId: 'test-thread-id',
      variationId: 'test-variation-id',
      cioClient: mockClient,
    };

    const { result } = renderHook(() => useAnswerResults(propsWithIds));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaInsights).toHaveBeenCalledWith({
      shopperInput: testQuestion,
      pageContext: { pageType: 'pdp', itemId: 'test-item-id', variationId: 'test-variation-id' },
      threadId: 'test-thread-id',
      stream: false,
    });
    expect(result.current.data).toEqual(mockResponse);
  });

  it('sends guard as is and preFilterExpression inside qs', async () => {
    const parameters = { preFilterExpression: { brand: 'Nike' }, guard: true };
    const propsWithParams = {
      ...testProps,
      parameters,
    };

    const { result } = renderHook(() => useAnswerResults(propsWithParams));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(mockClient.agent.getQnaInsights).toHaveBeenCalledWith({
      shopperInput: testQuestion,
      pageContext: { pageType: 'pdp', itemId: testProps.itemId },
      guard: true,
      qsParam: { pre_filter_expression: { brand: 'Nike' } },
      stream: false,
    });
  });

  it('does not fetch if cioClient is not provided', () => {
    // @ts-expect-error testing behavior when cioClient is not provided
    const { result } = renderHook(() => useAnswerResults({ ...testProps, cioClient: undefined }));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    expect(mockClient.agent.getQnaInsights).not.toHaveBeenCalled();
  });

  it('applies formatImageUrl to transformed items when provided', async () => {
    mockClient.agent.getQnaInsights.mockResolvedValue(mockApiResponseWithItemResults);
    const formatImageUrl = jest.fn((url) =>
      url.replace(/^https:\/\/[^/]+/, 'https://cdn.example.com'),
    );

    const { result } = renderHook(() => useAnswerResults({ ...testProps, formatImageUrl }));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.items).not.toBeNull();
    expect(formatImageUrl).toHaveBeenCalledTimes(
      testGetAnswersApiResponse.item_results.response.results.length,
    );
    result.current.items!.forEach((item, index) => {
      const originalUrl = testTransformedItems[index].imageUrl;
      const expectedUrl = originalUrl.replace(/^https:\/\/[^/]+/, 'https://cdn.example.com');
      expect(item.imageUrl).toBe(expectedUrl);
    });
  });

  it('does not modify image URLs when formatImageUrl is not provided', async () => {
    mockClient.agent.getQnaInsights.mockResolvedValue(mockApiResponseWithItemResults);

    const { result } = renderHook(() => useAnswerResults(testProps));

    act(() => {
      result.current.getAnswer(testQuestion);
    });

    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(result.current.items).toEqual(testTransformedItems);
  });
});

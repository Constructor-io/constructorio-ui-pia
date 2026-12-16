import { renderHook, act } from '@testing-library/react';
import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import type { ConstructorClientOptions } from '@constructor-io/constructorio-client-javascript/lib/types';
import useAnswerResults from '../../src/hooks/useAnswerResults';
import useSuggestedQuestions from '../../src/hooks/useSuggestedQuestions';
import { DEMO_API_KEY, DEMO_ITEM_ID } from '../../src/constants';
import { LIBRARY_TAG } from '../../src/utils/libraryTag';
import { AgentRequestError } from '../../src/errors';
import { testQnaInsightsApiResponse } from '../localExamples';

// The requests the widget puts on the wire, through the real JS client.
describe('Agent Insights requests', () => {
  let fetch: jest.Mock;
  let client: InstanceType<typeof ConstructorIOClient>;

  beforeEach(() => {
    fetch = jest.fn(async () => ({ ok: true, json: async () => testQnaInsightsApiResponse }));
    client = new ConstructorIOClient({
      apiKey: DEMO_API_KEY,
      clientId: 'test-client-id',
      sessionId: 123,
      fetch,
    } as ConstructorClientOptions);
  });

  const lastRequest = () => {
    const [url, init] = fetch.mock.calls.at(-1);
    return { url: new URL(url), init, body: JSON.parse(init.body) };
  };

  it('asks a question with POST /v1/agent_insights/qna as JSON', async () => {
    const { result } = renderHook(() =>
      useAnswerResults({
        itemId: DEMO_ITEM_ID,
        variationId: 'variation-1',
        threadId: '6f1c1f9e-6c2a-4a8e-9a57-1d2d3c4b5a69',
        cioClient: client,
        parameters: { guard: true, preFilterExpression: { name: 'brand', value: 'Nike' } },
      }),
    );

    await act(async () => {
      result.current.getAnswer('Is it waterproof?');
    });

    const { url, init, body } = lastRequest();
    expect(url.pathname).toBe('/v1/agent_insights/qna');
    expect(init.method).toBe('POST');
    expect(init.headers.Accept).toBe('application/json');
    expect(url.searchParams.get('c')).toBe(LIBRARY_TAG);
    expect(url.searchParams.get('thread_id')).toBe('6f1c1f9e-6c2a-4a8e-9a57-1d2d3c4b5a69');
    expect(url.searchParams.get('guard')).toBe('true');
    expect(url.searchParams.get('qs')).toBe(
      '{"pre_filter_expression":{"name":"brand","value":"Nike"}}',
    );
    expect(body).toEqual({
      shopper_input: 'Is it waterproof?',
      page_context: { page_type: 'pdp', item_id: DEMO_ITEM_ID, variation_id: 'variation-1' },
    });
    expect(result.current.data?.qna_result_id).toBe('sample-result-id');
  });

  it('loads suggested questions with POST /v1/agent_insights/qna/zero_state as JSON', async () => {
    fetch.mockImplementation(async () => ({
      ok: true,
      json: async () => ({
        result_id: 'zero-state-result-id',
        status: 'complete',
        follow_up_refinement: { options: ['Is it waterproof?'] },
      }),
    }));

    const { result } = renderHook(() =>
      useSuggestedQuestions({
        itemId: DEMO_ITEM_ID,
        cioClient: client,
        parameters: { numResults: 2, preFilterExpression: { name: 'brand', value: 'Nike' } },
      }),
    );
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    const { url, init, body } = lastRequest();
    expect(url.pathname).toBe('/v1/agent_insights/qna/zero_state');
    expect(init.headers.Accept).toBe('application/json');
    expect(url.searchParams.get('c')).toBe(LIBRARY_TAG);
    expect(url.searchParams.has('thread_id')).toBe(false);
    expect(url.searchParams.has('qs')).toBe(false);
    expect(url.searchParams.has('num_results')).toBe(false);
    expect(body).toEqual({
      page_context: { page_type: 'pdp', item_id: DEMO_ITEM_ID },
      parameters: { num_questions: 2 },
    });
    expect(result.current.data).toEqual([{ value: 'Is it waterproof?' }]);
  });

  it('fails with an AgentRequestError when the API rejects the request', async () => {
    fetch.mockImplementation(async () => ({
      ok: false,
      status: 400,
      statusText: 'Bad Request',
      clone() {
        return this;
      },
      json: async () => ({ errors: [{ message: 'bad input' }], trace_id: 'trace-1' }),
    }));

    const { result } = renderHook(() =>
      useAnswerResults({ itemId: DEMO_ITEM_ID, cioClient: client }),
    );
    await act(async () => {
      result.current.getAnswer('Is it waterproof?');
    });

    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeInstanceOf(AgentRequestError);
    expect(result.current.error).toMatchObject({ status: 400, traceId: 'trace-1' });
  });
});

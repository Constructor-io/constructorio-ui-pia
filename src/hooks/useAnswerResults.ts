import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Nullable } from '@constructor-io/constructorio-client-javascript';
import {
  AnswerItemResults,
  AnswerRequestParameters,
  Formatters,
  Item,
  GetAnswerResultsResponse,
} from '../types';
import { extractAndTransformItems } from '../utils/transformers';
import type { AgentInsightsResponse } from '@constructor-io/constructorio-client-javascript/lib/types';
import type { CioClient } from './usePiaClient';
import { withLibraryRequests } from '../utils/libraryTag';
import { toRequestError } from '../errors';

export interface UseAnswerResultsProps {
  itemId: string;
  variationId?: string;
  threadId?: string;
  cioClient: CioClient;
  parameters?: AnswerRequestParameters;
  formatImageUrl?: Formatters['formatImageUrl'];
}

export interface UseAnswerResultsReturn {
  data: Nullable<GetAnswerResultsResponse>;
  items: Array<Item> | null;
  isLoading: boolean;
  error: Error | null;
  getAnswer: (question: string) => void;
  /** Forgets the answer, and drops any response still in flight, when the conversation is replaced. */
  clear: () => void;
}

// The qna API reply in the shape the rest of the widget, saved history and overrides already read.
function toAnswerResults(response: AgentInsightsResponse): GetAnswerResultsResponse {
  return {
    qna_result_id: response.result_id,
    value: response.message ?? '',
    item_results: response.item_results?.[0] as AnswerItemResults | undefined,
    follow_up_questions: response.follow_up_refinement?.options?.map((value) => ({ value })),
    thread_id: response.thread_id,
    status: response.status,
  };
}

export default function useAnswerResults({
  itemId,
  variationId,
  threadId,
  cioClient,
  parameters,
  formatImageUrl,
}: UseAnswerResultsProps): UseAnswerResultsReturn {
  const [answerResults, setAnswerResults] = useState<GetAnswerResultsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const serializedParameters = useMemo(() => JSON.stringify(parameters), [parameters]);

  const items = useMemo(
    () => extractAndTransformItems(answerResults, formatImageUrl),
    [answerResults, formatImageUrl],
  );

  // A host that rebuilds the client on render must not change getAnswer's identity.
  const cioClientRef = useRef(cioClient);
  useEffect(() => {
    cioClientRef.current = cioClient;
  }, [cioClient]);

  const requestIdRef = useRef(0);

  const fetchResult = useCallback(
    (question: string) => {
      const client = cioClientRef.current;
      if (!client) return;

      requestIdRef.current += 1;
      const requestId = requestIdRef.current;
      const isCurrent = () => requestId === requestIdRef.current;

      setIsLoading(true);
      setError(null);
      setAnswerResults(null);

      const { preFilterExpression, guard, fmtOptions } = parameters ?? {};
      withLibraryRequests(client.agent)
        .getQnaInsights({
          // Sent unchanged: pre-generated answers match on the exact text.
          shopperInput: question,
          pageContext: { pageType: 'pdp', itemId, variationId },
          threadId,
          guard,
          fmtOptions,
          qsParam: preFilterExpression && { pre_filter_expression: preFilterExpression },
          stream: false,
        })
        .then((response) => {
          if (!isCurrent()) return;
          // An answer that failed before any text arrived. No message, so the error block
          // shows its translated fallback.
          if (response.status === 'partial' && !response.message) throw new Error();
          setAnswerResults(toAnswerResults(response));
          setError(null);
        })
        .catch((err) => {
          if (!isCurrent()) return;
          setError(toRequestError(err, 'Error fetching answer'));
          setAnswerResults(null);
        })
        .finally(() => {
          if (isCurrent()) setIsLoading(false);
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itemId, variationId, threadId, serializedParameters],
  );

  const clear = useCallback(() => {
    requestIdRef.current += 1;
    setAnswerResults(null);
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    data: answerResults,
    items,
    isLoading,
    error,
    getAnswer: fetchResult,
    clear,
  };
}

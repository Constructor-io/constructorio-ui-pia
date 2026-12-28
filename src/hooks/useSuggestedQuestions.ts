import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Question, SuggestedQuestionsParameters } from '../types';
import type { CioClient } from './usePiaClient';
import { withLibraryRequests } from '../utils/libraryTag';
import { toRequestError } from '../errors';

export interface UseSuggestedQuestionsProps {
  itemId: string;
  variationId?: string;
  cioClient?: CioClient;
  parameters?: SuggestedQuestionsParameters;
}

export interface UseSuggestedQuestionsReturn {
  data: Array<Question>;
  isLoading: boolean;
  error: Error | null;
  /**
   * True when the service puts this shopper in the control group of a PIA on/off test
   * (`features.disable_pia`). The question list is then empty and PIA should be hidden.
   */
  isPiaDisabled: boolean;
  getSuggestedQuestions: () => void;
}

export default function useSuggestedQuestions({
  itemId,
  variationId,
  cioClient,
  parameters,
}: UseSuggestedQuestionsProps): UseSuggestedQuestionsReturn {
  const [questions, setQuestions] = useState<Array<Question>>([]);
  // A client means the request starts on mount, so the first render is already loading.
  const [isLoading, setIsLoading] = useState<boolean>(!!cioClient);
  const [error, setError] = useState<Error | null>(null);
  const [isPiaDisabled, setIsPiaDisabled] = useState<boolean>(false);
  const serializedParameters = useMemo(() => JSON.stringify(parameters), [parameters]);

  // The client is how the question is asked, not part of the question: a host that
  // rebuilds it on render must not make the widget ask the same thing again.
  const cioClientRef = useRef(cioClient);
  useEffect(() => {
    cioClientRef.current = cioClient;
  }, [cioClient]);
  // A client arriving where there was none is the one client change worth a fetch.
  const hasClient = !!cioClient;

  const fetchResult = useCallback(() => {
    const client = cioClientRef.current;
    if (!client) return;

    setIsLoading(true);
    setError(null);

    // No threadId: the zero state is the same for every thread. preFilterExpression is not
    // sent either: it never changed the suggestions.
    withLibraryRequests(client.agent)
      .getQnaZeroStateInsights({
        pageContext: { pageType: 'pdp', itemId, variationId },
        numQuestions: parameters?.numResults,
        stream: false,
      })
      .then((response) => {
        setQuestions((response.follow_up_refinement?.options ?? []).map((value) => ({ value })));
        setIsPiaDisabled(response.features?.disable_pia === true);
        setError(null);
      })
      .catch((err) => {
        setError(toRequestError(err, 'Error fetching questions'));
      })
      .finally(() => {
        setIsLoading(false);
      });
    // parameters is serialized via serializedParameters to prevent refetch on identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasClient, itemId, variationId, serializedParameters]);

  useEffect(() => {
    fetchResult();
  }, [fetchResult]);

  return {
    data: questions,
    isLoading,
    error,
    isPiaDisabled,
    getSuggestedQuestions: fetchResult,
  };
}

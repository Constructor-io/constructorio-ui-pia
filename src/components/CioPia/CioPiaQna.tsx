import React, { useCallback } from 'react';
import { RenderPropsWrapper } from '@constructor-io/constructorio-ui-components';
import Input from '../Input/Input';
import SuggestedQuestionsContainer from '../SuggestedQuestionsContainer/SuggestedQuestionsContainer';
import SuggestedQuestionsSkeleton from '../SuggestedQuestionsContainer/SuggestedQuestionsSkeleton';
import useCioPia from '../../hooks/useCioPia';
import useConversation from '../../hooks/useConversation';
import usePersistedConversation from '../../hooks/usePersistedConversation';
import useTracking from '../../hooks/useTracking';
import useViewportTracking from '../../hooks/useViewportTracking';
import useViewportCallbacks from '../../hooks/useViewportCallbacks';
import useReturnFocusToInput from '../../hooks/useReturnFocusToInput';
import ErrorBlock from '../Error/ErrorBlock';
import { AgentRequestError } from '../../errors';
import LoadingSkeleton from '../LoadingSkeleton/LoadingSkeleton';
import { CioPiaRenderProps } from '../../types';
import { translate } from '../../utils/translate';
import PiaInlineAnswer from '../PiaInlineAnswer/PiaInlineAnswer';
import PiaModal from '../PiaConversation/PiaModal';
import PiaConversation from '../PiaConversation/PiaConversation';
import StatusRegion, { answerStatusMessage } from '../StatusRegion/StatusRegion';
import CheckoutTriggerBar from './CheckoutTriggerBar';
import CioPiaControl from '../CioPiaControl/CioPiaControl';
import type { CioPiaProps } from './types';

/** The question-and-answer experience: `mode: 'default'`, `mode: 'conversation'`, and the modal. */
// eslint-disable-next-line complexity
export default function CioPiaQna(props: CioPiaProps) {
  const {
    apiKey,
    itemId,
    itemName,
    threadId,
    variationId,
    cioClient,
    cioClientOptions,
    displayConfigs,
    componentOverrides,
    callbacks,
    formatters,
    productCardProps,
    children,
    translations,
    suggestedQuestionsParameters,
    answerParameters,
    parameters,
    trackingConfigs,
    checkoutTriggers,
    abTest,
    initialConversationHistory,
    persistConversation,
    userId,
  } = props;
  const {
    learnMoreUrl,
    showFeedback,
    mode = 'default',
    type = 'inline',
    showPreviousItems,
    disclaimerPosition = 'bottom',
    scrollAnchor,
  } = displayConfigs || {};
  const isConversation = mode === 'conversation' || type === 'modal';

  const { priceCurrency } = productCardProps || {};

  const persisted = usePersistedConversation({
    enabled: Boolean(persistConversation?.enabled) && isConversation,
    apiKey,
    userId,
    itemId,
    threadId,
  });

  const pia = useCioPia({
    apiKey,
    itemId,
    threadId: persisted?.threadId ?? threadId,
    variationId,
    cioClient,
    cioClientOptions,
    suggestedQuestionsParameters,
    answerParameters,
    parameters,
    formatImageUrl: formatters?.formatImageUrl,
    testCells: abTest?.testCells,
    userId,
  });

  const tracking = useTracking({
    cioClient: pia.cioClient,
    itemId,
    itemName,
    variationId,
    threadId: pia.threadId,
  });

  const {
    currentQuestion,
    displayedQuestions,
    conversationHistory,
    currentAnswer,
    currentItems,
    isLoading,
    error,
    context,
    handleSubmitQuestion,
    handleQuestionClick,
    handleInputFocus,
    handleFeedback,
    resetState,
  } = useConversation({
    pia,
    itemId,
    isConversation,
    callbacks,
    tracking,
    initialConversationHistory,
    persisted,
  });

  const { inputRef, returnFocusAfterLoading } = useReturnFocusToInput(isLoading);

  const handleInlineSubmit = useCallback(
    (question: string) => {
      handleSubmitQuestion(question);
      returnFocusAfterLoading();
    },
    [handleSubmitQuestion, returnFocusAfterLoading],
  );

  const handleInlineQuestionClick = useCallback(
    (question: string) => {
      handleQuestionClick(question);
      returnFocusAfterLoading();
    },
    [handleQuestionClick, returnFocusAfterLoading],
  );

  const { containerRef: viewportContainerRef } = useViewportTracking({
    tracking,
    questions: displayedQuestions,
    viewThreshold: trackingConfigs?.viewThreshold,
  });
  // `onView` waits for the zero state, which may put this shopper in the control group.
  const { containerRef: callbackContainerRef } = useViewportCallbacks({
    callbacks,
    context,
    ready: !pia.suggestedQuestions.isLoading,
  });

  const containerRef = useCallback(
    (node: HTMLDivElement | null) => {
      viewportContainerRef(node);
      callbackContainerRef(node);
    },
    [viewportContainerRef, callbackContainerRef],
  );

  const qnaResultId = pia.answers.data?.qna_result_id;
  // The text bars and the "Loading answer" status track the answer request only. The question
  // row keeps the combined `isLoading`: the follow-up questions that refill it arrive with the
  // answer, so the row is waiting on either request.
  const isAnswerLoading = pia.answers.isLoading;

  // Inline mode renders the answer outside any live region.
  const answerStatus = answerStatusMessage(isAnswerLoading, !!currentAnswer, translations);

  const renderProps: CioPiaRenderProps = {
    items: currentItems,
    isLoading,
    error,
    currentAnswer,
    currentQuestion,
    displayedQuestions,
    handleSubmitQuestion,
    handleQuestionClick,
    handleInputFocus,
    conversationHistory,
  };

  const checkoutElement =
    checkoutTriggers && checkoutTriggers.length > 0 ? (
      <CheckoutTriggerBar
        triggers={checkoutTriggers}
        state={renderProps}
        translations={translations}
      />
    ) : null;

  const conversationHistoryProps = {
    conversationHistory,
    isLoading,
    isAnswerLoading,
    error,
    checkoutElement,
    // Until a live answer arrives, a seeded last entry shows its own items. `null` would hide them.
    currentItems: pia.answers.data ? currentItems : undefined,
    showFeedback,
    showPreviousItems,
    learnMoreUrl,
    disclaimerPosition,
    scrollAnchor,
    translations,
    callbacks,
    componentOverrides,
    displayedQuestions,
    handleSubmitQuestion,
    handleQuestionClick,
    handleFeedback,
    onResultClick: tracking.trackResultClick,
    qnaResultId,
    containerRef,
    onInputFocus: handleInputFocus,
    priceCurrency,
  };

  // After every hook: the zero state from useCioPia put this shopper in the PIA on/off control
  // group, so CioPiaControl takes over rendering and the view event.
  if (pia.suggestedQuestions.isPiaDisabled) {
    return <CioPiaControl {...props} />;
  }

  if (type === 'modal') {
    return (
      <PiaModal
        initialQuestions={pia.suggestedQuestions.data}
        handleSubmitQuestion={handleSubmitQuestion}
        handleQuestionClick={handleQuestionClick}
        containerRef={containerRef}
        isLoading={isLoading}
        componentOverrides={componentOverrides}
        translations={translations}
        onInputFocus={handleInputFocus}
        onClose={resetState}>
        <PiaConversation {...conversationHistoryProps} />
      </PiaModal>
    );
  }

  if (isConversation) return <PiaConversation {...conversationHistoryProps} />;

  // Default inline mode
  return (
    <div ref={containerRef} className='cio-pia-container' data-testid='cio-pia-container'>
      <RenderPropsWrapper props={renderProps} override={children || componentOverrides?.reactNode}>
        <p className='cio-pia-title' data-testid='cio-pia-title'>
          {translate('Any questions about this product?', translations)}
        </p>
        <Input
          onSubmit={handleInlineSubmit}
          onFocus={handleInputFocus}
          inputRef={inputRef}
          disabled={isLoading}
          value={currentQuestion}
          translations={translations}
          componentOverride={componentOverrides?.input}
        />

        {isAnswerLoading && <LoadingSkeleton componentOverride={componentOverrides?.loading} />}

        {/* `role='alert'` announces on insertion: remount when the rendered message changes. */}
        {!isAnswerLoading && error && (
          <ErrorBlock
            key={error.message || translate('Unexpected error', translations)}
            // A status line is for code, not shoppers: they get the translated fallback.
            message={error instanceof AgentRequestError ? '' : error.message}
            translations={translations}
          />
        )}

        {!isAnswerLoading && !error && currentAnswer && (
          <PiaInlineAnswer
            currentAnswer={currentAnswer}
            currentItems={currentItems}
            showFeedback={showFeedback}
            learnMoreUrl={learnMoreUrl}
            disclaimerPosition={disclaimerPosition}
            translations={translations}
            callbacks={callbacks}
            componentOverrides={componentOverrides}
            onFeedback={handleFeedback}
            onResultClick={tracking.trackResultClick}
            question={currentQuestion}
            qnaResultId={qnaResultId}
            priceCurrency={priceCurrency}
          />
        )}

        {/* The skeleton holds the row while loading so it does not shift the layout. An
            error empties it, as does an answer that came back with no follow-ups. */}
        {isLoading && <SuggestedQuestionsSkeleton />}

        {!isLoading && !error && (
          <SuggestedQuestionsContainer
            questions={displayedQuestions}
            onQuestionClick={handleInlineQuestionClick}
            componentOverride={componentOverrides?.suggestedQuestions}
          />
        )}

        {checkoutElement}
      </RenderPropsWrapper>
      <StatusRegion message={answerStatus} data-testid='answer-status' />
    </div>
  );
}

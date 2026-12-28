import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, fireEvent, within, act, waitFor } from '@testing-library/react';
import { CIO_EVENTS } from '@constructor-io/constructorio-ui-components';
import CioPia from '../../../src/components/CioPia/CioPia';
import type { CioPiaProps } from '../../../src/components/CioPia/types';
import useCioPia from '../../../src/hooks/useCioPia';
import { DEMO_QUESTION } from '../../../src/constants';
import { createMockCioClient } from '../../helpers/mockCioClient';
import { AgentRequestError } from '../../../src/errors';
import { GetAnswerResultsResponse } from '../../../src/types';
import { Item } from '../../../src/types';

jest.mock('../../../src/hooks/useCioPia', () => jest.fn());
jest.mock('../../../src/components/CioPiaControl/CioPiaControl', () => ({
  __esModule: true,
  default: () => <div data-testid='cio-pia-control-placeholder' />,
}));

const mockUseCioPiaHook = useCioPia as jest.MockedFunction<typeof useCioPia>;

const CAROUSEL_SELECTOR = '[data-carousel]';

function getProductCards(container: HTMLElement) {
  return container.querySelectorAll<HTMLElement>('.cio-product-card');
}

function clickProductCard(container: HTMLElement, index: number) {
  const cards = getProductCards(container);
  if (!cards[index]) return false;
  fireEvent.click(cards[index]);
  return true;
}

const mockProps: CioPiaProps = {
  apiKey: 'test-api-key',
  itemId: 'test-item-id',
  cioClient: createMockCioClient(),
};

const testQuestion = DEMO_QUESTION;

const mockSuggestedQuestions = [
  { value: 'Suggested question 1?' },
  { value: 'Suggested question 2?' },
  { value: 'Suggested question 3?' },
];

const mockAnswerData: GetAnswerResultsResponse = {
  qna_result_id: 'test-id',
  value: 'This is a test answer',
  follow_up_questions: [{ value: 'Follow-up question 1' }, { value: 'Follow-up question 2' }],
};

const mockItems = [
  {
    id: 'item-1',
    name: 'Product 1',
    url: 'https://example.com/product-1',
    imageUrl: 'https://example.com/image1.jpg',
    price: 89,
  },
  {
    id: 'item-2',
    name: 'Product 2',
    url: 'https://example.com/product-2',
    imageUrl: 'https://example.com/image2.jpg',
    price: 129,
  },
];

const mockGeneratedThreadId = 'mock-generated-thread-id';
const mockGetAnswer = jest.fn();
const mockGetSuggestedQuestions = jest.fn();

const mockLoadingResponse = {
  threadId: mockGeneratedThreadId,
  suggestedQuestions: {
    data: [],
    isLoading: true,
    error: null,
    getSuggestedQuestions: jest.fn(),
  },
  answers: {
    data: null,
    items: null,
    isLoading: false,
    error: null,
    getAnswer: jest.fn(),
  },
};

const mockErrorResponse = {
  threadId: mockGeneratedThreadId,
  suggestedQuestions: {
    data: [],
    isLoading: false,
    error: new Error('Something went wrong'),
    getSuggestedQuestions: jest.fn(),
  },
  answers: {
    data: null,
    items: null,
    isLoading: false,
    error: null,
    getAnswer: jest.fn(),
  },
};

/**
 * Flexible mock helper for useCioPia hook
 */
function mockUseCioPia({
  questionsData = mockSuggestedQuestions,
  answerData = null,
  items = null,
  questionIsLoading = false,
  answerIsLoading = false,
  questionsError = null,
  answerError = null,
  isPiaDisabled = false,
}: {
  questionsData?: { value: string }[];
  answerData?: GetAnswerResultsResponse | null;
  items?: Item[] | null;
  questionIsLoading?: boolean;
  answerIsLoading?: boolean;
  questionsError?: Error | null;
  answerError?: Error | null;
  isPiaDisabled?: boolean;
} = {}) {
  mockUseCioPiaHook.mockImplementation(() => ({
    threadId: mockGeneratedThreadId,
    suggestedQuestions: {
      data: questionsData,
      isLoading: questionIsLoading,
      error: questionsError,
      isPiaDisabled,
      getSuggestedQuestions: mockGetSuggestedQuestions,
    },
    answers: {
      data: answerData,
      items,
      isLoading: answerIsLoading,
      error: answerError,
      getAnswer: mockGetAnswer,
    },
  }));
}

/**
 * Helper: Questions and answer data available, no items
 */
function mockUseCioPiaWithAnswerData() {
  mockUseCioPia({ answerData: mockAnswerData });
}

/**
 * Helper: Questions, answer data, and items available
 */
function mockUseCioPiaWithItems(items: Item[] = mockItems) {
  mockUseCioPia({ answerData: mockAnswerData, items });
}

beforeEach(() => {
  jest.clearAllMocks();

  // Default mock implementation
  mockUseCioPia();
});

describe('CioPia Component', () => {
  describe('Rendering Tests', () => {
    it('renders the component with default state', () => {
      const { getByTestId, getByText, getByRole } = render(<CioPia {...mockProps} />);

      expect(getByTestId('cio-pia-container')).toBeInTheDocument();
      expect(getByTestId('cio-pia-title')).toBeInTheDocument();
      expect(getByRole('textbox')).toBeInTheDocument();
      mockSuggestedQuestions.forEach((question) => {
        expect(getByText(question.value)).toBeInTheDocument();
      });
    });

    it('passes the client to useCioPia', () => {
      render(<CioPia {...mockProps} />);

      expect(useCioPia).toHaveBeenCalledWith({
        apiKey: mockProps.apiKey,
        itemId: mockProps.itemId,
        cioClient: mockProps.cioClient,
      });
    });

    it('passes suggestedQuestionsParameters to useCioPia', () => {
      const parameters = { numResults: 2 };

      render(<CioPia {...mockProps} suggestedQuestionsParameters={parameters} />);

      expect(useCioPia).toHaveBeenCalledWith(
        expect.objectContaining({
          suggestedQuestionsParameters: parameters,
        }),
      );
    });

    it('passes formatImageUrl from formatters to useCioPia', () => {
      const formatImageUrl = (url: string) => `https://cdn.example.com${url}`;

      render(<CioPia {...mockProps} formatters={{ formatImageUrl }} />);

      expect(useCioPia).toHaveBeenCalledWith(
        expect.objectContaining({
          formatImageUrl,
        }),
      );
    });

    it('handles question submission via input', () => {
      const { getByRole } = render(<CioPia {...mockProps} />);
      const input = getByRole('textbox');
      fireEvent.change(input, { target: { value: testQuestion } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(mockGetAnswer).toHaveBeenCalledWith(testQuestion);
    });

    it('handles question click from suggested questions', () => {
      const { getByText } = render(<CioPia {...mockProps} />);

      fireEvent.click(getByText(mockSuggestedQuestions[0].value));

      expect(mockGetAnswer).toHaveBeenCalledWith(mockSuggestedQuestions[0].value);
    });

    it('returns focus to the input once a clicked suggested question is answered', () => {
      const { rerender } = render(<CioPia {...mockProps} />);
      const question = screen.getByRole('button', { name: mockSuggestedQuestions[0].value });
      question.focus();
      fireEvent.click(question);

      mockUseCioPia({ answerIsLoading: true });
      rerender(<CioPia {...mockProps} />);
      mockUseCioPiaWithAnswerData();
      rerender(<CioPia {...mockProps} />);

      expect(screen.getByRole('textbox')).toHaveFocus();
    });

    it('tracks the shopper focusing the input, but not the focus it returns after an answer', () => {
      const cioClient = createMockCioClient();
      const withClient = () => {
        const implementation = mockUseCioPiaHook.getMockImplementation()!;
        mockUseCioPiaHook.mockImplementation((args) => ({ ...implementation(args), cioClient }));
      };
      withClient();
      const { rerender } = render(<CioPia {...mockProps} />);
      const input = screen.getByRole('textbox');
      input.focus();
      fireEvent.change(input, { target: { value: 'Is it gluten free?' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      // jsdom does not drop focus from a control when it becomes disabled the way browsers do.
      input.blur();
      mockUseCioPia({ answerIsLoading: true });
      withClient();
      rerender(<CioPia {...mockProps} />);
      mockUseCioPiaWithAnswerData();
      withClient();
      rerender(<CioPia {...mockProps} />);

      expect(input).toHaveFocus();
      expect(cioClient.tracker.trackProductInsightsAgentFocus).toHaveBeenCalledTimes(1);
    });

    it('disables the input while an answer loads', () => {
      mockUseCioPia({ answerIsLoading: true });

      render(<CioPia {...mockProps} />);

      expect(screen.getByRole('textbox')).toBeDisabled();
    });

    it('returns focus to the input once a typed question is answered', () => {
      const { rerender } = render(<CioPia {...mockProps} />);
      const input = screen.getByRole('textbox');
      input.focus();
      fireEvent.change(input, { target: { value: 'Is it gluten free?' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      // jsdom does not drop focus from a control when it becomes disabled the way browsers do.
      input.blur();
      mockUseCioPia({ answerIsLoading: true });
      rerender(<CioPia {...mockProps} />);
      mockUseCioPiaWithAnswerData();
      rerender(<CioPia {...mockProps} />);

      expect(input).toHaveFocus();
    });

    it('displays follow-up questions when available in answers data', () => {
      mockUseCioPiaWithAnswerData();

      const { getByText } = render(<CioPia {...mockProps} />);

      mockAnswerData.follow_up_questions!.forEach((question) => {
        expect(getByText(question.value)).toBeInTheDocument();
      });
    });

    describe('answer status live region', () => {
      it('is mounted before anything loads and is reused across states', () => {
        const { getByTestId, rerender } = render(<CioPia {...mockProps} />);

        const region = getByTestId('answer-status');
        expect(region).toBeInTheDocument();
        expect(region).toHaveAttribute('role', 'status');
        expect(region).toBeEmptyDOMElement();

        mockUseCioPia({ answerIsLoading: true });
        rerender(<CioPia {...mockProps} />);
        expect(getByTestId('answer-status')).toHaveTextContent('Loading answer');

        mockUseCioPiaWithAnswerData();
        rerender(<CioPia {...mockProps} />);
        expect(getByTestId('answer-status')).toHaveTextContent('Answer ready');

        // Recreating the region with its text would not announce reliably.
        expect(getByTestId('answer-status')).toBe(region);
      });

      it('translates the status messages', () => {
        mockUseCioPiaWithAnswerData();

        const { getByTestId } = render(
          <CioPia {...mockProps} translations={{ 'Answer ready': 'Respuesta lista' }} />,
        );

        expect(getByTestId('answer-status')).toHaveTextContent('Respuesta lista');
      });
    });

    it('displays question placeholders, not answer bars, while suggested questions load', () => {
      mockUseCioPia({ questionsData: [], questionIsLoading: true });

      const { getByTestId, queryByTestId } = render(<CioPia {...mockProps} />);

      expect(getByTestId('suggested-questions-skeleton')).toBeInTheDocument();
      expect(queryByTestId('loading-skeleton')).not.toBeInTheDocument();
    });

    it('shows the answer bars and the question placeholders at the same time while an answer loads', () => {
      mockUseCioPia({ answerIsLoading: true });

      const { getByTestId, queryByTestId, queryByText } = render(<CioPia {...mockProps} />);

      expect(getByTestId('loading-skeleton')).toBeInTheDocument();
      expect(getByTestId('suggested-questions-skeleton')).toBeInTheDocument();
      // The follow-up questions arrive with the answer, so the previous buttons stand down.
      expect(queryByTestId('suggested-questions-list')).not.toBeInTheDocument();
      mockSuggestedQuestions.forEach((q) => expect(queryByText(q.value)).not.toBeInTheDocument());
    });

    it('displays error message when there is an error', () => {
      mockUseCioPiaHook.mockReturnValue(mockErrorResponse);

      const { getByTestId } = render(<CioPia {...mockProps} />);

      expect(getByTestId('error-block')).toBeInTheDocument();
    });

    it('shows the translated message, not the status text, for a rejected request', () => {
      mockUseCioPia({ answerError: new AgentRequestError(400) });

      render(<CioPia {...mockProps} translations={{ 'Unexpected error': 'Error inesperado' }} />);

      expect(screen.getByRole('alert')).toHaveTextContent('Error inesperado');
      expect(screen.getByRole('alert')).not.toHaveTextContent('status 400');
    });

    it('updates current question when a question is submitted', () => {
      render(<CioPia {...mockProps} />);

      const questionToClick = mockSuggestedQuestions[1];
      fireEvent.click(screen.getByText(questionToClick.value));
      const input = screen.getByRole('textbox');

      expect(input).toHaveValue(questionToClick.value);
    });

    it('replaces suggested questions with follow-up questions after receiving an answer', async () => {
      // Uses the default mock implementation without only suggestionsQuestions.data initially
      const { rerender } = render(<CioPia {...mockProps} />);

      // Should show the original suggested questions
      mockSuggestedQuestions.forEach((question) => {
        expect(screen.getByText(question.value)).toBeInTheDocument();
      });

      // Update the answers data with follow-up questions
      mockUseCioPiaWithAnswerData();

      rerender(<CioPia {...mockProps} />);

      mockAnswerData.follow_up_questions!.forEach((question) => {
        expect(screen.getByText(question.value)).toBeInTheDocument();
      });
    });

    it('does not render carousel when there is no answer yet', () => {
      mockUseCioPia({ items: mockItems });

      render(<CioPia {...mockProps} />);

      // Carousel should not render even if items exist, because there's no currentAnswer
      expect(document.querySelector(CAROUSEL_SELECTOR)).not.toBeInTheDocument();
    });
  });

  describe('Callbacks Tests', () => {
    it('calls onQuestionSubmit callback with user source when a question is submitted via input', () => {
      const mockOnQuestionSubmit = jest.fn();

      const { getByRole } = render(
        <CioPia {...mockProps} callbacks={{ onQuestionSubmit: mockOnQuestionSubmit }} />,
      );

      const input = getByRole('textbox');
      fireEvent.change(input, { target: { value: testQuestion } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(mockOnQuestionSubmit).toHaveBeenCalledWith(
        testQuestion,
        { itemId: mockProps.itemId, threadId: mockGeneratedThreadId },
        'user',
      );
      expect(mockOnQuestionSubmit).toHaveBeenCalledTimes(1);
    });

    it('calls onQuestionSubmit callback with suggestion source when a suggested question is clicked', () => {
      const mockOnQuestionSubmit = jest.fn();

      const { getByText } = render(
        <CioPia {...mockProps} callbacks={{ onQuestionSubmit: mockOnQuestionSubmit }} />,
      );

      fireEvent.click(getByText(mockSuggestedQuestions[0].value));

      expect(mockOnQuestionSubmit).toHaveBeenCalledWith(
        mockSuggestedQuestions[0].value,
        { itemId: mockProps.itemId, threadId: mockGeneratedThreadId },
        'suggestion',
      );
      expect(mockOnQuestionSubmit).toHaveBeenCalledTimes(1);
    });

    it('does not throw when onQuestionSubmit is not provided', () => {
      const { getByRole } = render(<CioPia {...mockProps} callbacks={{}} />);

      const input = getByRole('textbox');
      fireEvent.change(input, { target: { value: testQuestion } });

      expect(() => {
        fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
      }).not.toThrow();
    });

    it('uses default behavior when onProductCardClick callback is not provided', () => {
      mockUseCioPiaWithItems();
      const windowOpenSpy = jest.spyOn(window, 'open').mockImplementation(() => null);

      const { container } = render(<CioPia {...mockProps} />);

      clickProductCard(container, 0);
      expect(windowOpenSpy).toHaveBeenCalledWith(mockItems[0].url, '_blank', 'noopener,noreferrer');

      windowOpenSpy.mockRestore();
    });

    it('calls custom onProductCardClick callback when provided', () => {
      mockUseCioPiaWithItems();
      const mockOnProductCardClick = jest.fn();

      const { container } = render(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: mockOnProductCardClick }} />,
      );

      expect(clickProductCard(container, 0)).toBe(true);
      expect(mockOnProductCardClick).toHaveBeenCalledTimes(1);
      expect(mockOnProductCardClick).toHaveBeenCalledWith(mockItems[0]);
    });

    it('passes the correct item to onProductCardClick callback', () => {
      mockUseCioPiaWithItems();
      const mockOnProductCardClick = jest.fn();

      const { container } = render(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: mockOnProductCardClick }} />,
      );

      clickProductCard(container, 0);
      expect(mockOnProductCardClick).toHaveBeenLastCalledWith(mockItems[0]);

      clickProductCard(container, 1);
      expect(mockOnProductCardClick).toHaveBeenLastCalledWith(mockItems[1]);
      expect(mockOnProductCardClick).toHaveBeenCalledTimes(2);
    });

    it('maintains callback stability when callbacks prop reference does not change', () => {
      mockUseCioPiaWithItems();
      const mockOnProductCardClick = jest.fn();
      const callbacks = { onProductCardClick: mockOnProductCardClick };

      const { container, rerender } = render(<CioPia {...mockProps} callbacks={callbacks} />);

      clickProductCard(container, 0);
      expect(mockOnProductCardClick).toHaveBeenCalledTimes(1);

      rerender(<CioPia {...mockProps} callbacks={callbacks} />);
      clickProductCard(container, 0);
      expect(mockOnProductCardClick).toHaveBeenCalledTimes(2);
    });

    it('updates callback behavior when callbacks prop changes', () => {
      mockUseCioPiaWithItems();
      const firstCallback = jest.fn();
      const secondCallback = jest.fn();

      const { container, rerender } = render(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: firstCallback }} />,
      );

      clickProductCard(container, 0);
      expect(firstCallback).toHaveBeenCalledTimes(1);
      expect(secondCallback).not.toHaveBeenCalled();

      rerender(<CioPia {...mockProps} callbacks={{ onProductCardClick: secondCallback }} />);
      clickProductCard(container, 0);
      expect(firstCallback).toHaveBeenCalledTimes(1);
      expect(secondCallback).toHaveBeenCalledTimes(1);
    });

    it('handles product card clicks correctly after items update', () => {
      const firstItem = {
        id: 'item-1',
        name: 'Product 1',
        url: 'https://example.com/product-1',
        imageUrl: 'https://example.com/image1.jpg',
        price: 89,
      };

      const secondItem = {
        id: 'item-3',
        name: 'Product 3',
        url: 'https://example.com/product-3',
        imageUrl: 'https://example.com/image3.jpg',
        price: 149,
      };

      mockUseCioPiaWithItems([firstItem]);
      const mockOnProductCardClick = jest.fn();

      const { container, rerender } = render(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: mockOnProductCardClick }} />,
      );

      clickProductCard(container, 0);
      expect(mockOnProductCardClick).toHaveBeenLastCalledWith(firstItem);

      mockUseCioPiaWithItems([secondItem]);
      rerender(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: mockOnProductCardClick }} />,
      );

      clickProductCard(container, 0);
      expect(mockOnProductCardClick).toHaveBeenLastCalledWith(secondItem);
      expect(mockOnProductCardClick).toHaveBeenCalledTimes(2);
    });
  });

  describe('Product Card Click Tests', () => {
    it('handles multiple product card clicks in sequence', () => {
      mockUseCioPiaWithItems();
      const mockOnProductCardClick = jest.fn();

      const { container } = render(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: mockOnProductCardClick }} />,
      );

      clickProductCard(container, 0);
      clickProductCard(container, 1);
      clickProductCard(container, 0);

      expect(mockOnProductCardClick).toHaveBeenCalledTimes(3);
      expect(mockOnProductCardClick).toHaveBeenNthCalledWith(1, mockItems[0]);
      expect(mockOnProductCardClick).toHaveBeenNthCalledWith(2, mockItems[1]);
      expect(mockOnProductCardClick).toHaveBeenNthCalledWith(3, mockItems[0]);
    });

    it('updates callback when callbacks prop changes', () => {
      mockUseCioPiaWithItems();
      const firstCallback = jest.fn();
      const secondCallback = jest.fn();

      const { container, rerender } = render(
        <CioPia {...mockProps} callbacks={{ onProductCardClick: firstCallback }} />,
      );

      clickProductCard(container, 0);
      expect(firstCallback).toHaveBeenCalledTimes(1);
      expect(secondCallback).toHaveBeenCalledTimes(0);

      rerender(<CioPia {...mockProps} callbacks={{ onProductCardClick: secondCallback }} />);
      clickProductCard(container, 0);
      expect(firstCallback).toHaveBeenCalledTimes(1);
      expect(secondCallback).toHaveBeenCalledTimes(1);
    });

    it('does not call window.open when items have no url property', () => {
      const itemsWithoutUrl: Item[] = [
        {
          id: 'item-1',
          name: 'Product 1',
          imageUrl: 'https://example.com/image1.jpg',
          price: 89,
        },
      ];

      mockUseCioPiaWithItems(itemsWithoutUrl);
      const windowOpenSpy = jest.spyOn(window, 'open').mockImplementation(() => null);

      const { container } = render(<CioPia {...mockProps} />);

      clickProductCard(container, 0);
      expect(windowOpenSpy).not.toHaveBeenCalled();

      windowOpenSpy.mockRestore();
    });

    it('does not render carousel when items are empty', () => {
      mockUseCioPiaWithItems([]);

      const { container } = render(<CioPia {...mockProps} />);

      expect(getProductCards(container).length).toBe(0);
    });

    it('passes onProductClick to custom item overrides', () => {
      mockUseCioPiaWithItems();
      const mockOnProductCardClick = jest.fn();

      const { container } = render(
        <CioPia
          {...mockProps}
          callbacks={{ onProductCardClick: mockOnProductCardClick }}
          componentOverrides={{
            carousel: {
              item: {
                reactNode: ({
                  item,
                  onProductClick,
                }: {
                  item?: Item;
                  onProductClick?: (item: Item) => void;
                }) => (
                  <div data-testid='custom-item' onClick={() => item && onProductClick?.(item)}>
                    Custom: {item?.name}
                  </div>
                ),
              },
            },
          }}
        />,
      );

      const customItems = container.querySelectorAll('[data-testid="custom-item"]');
      expect(customItems.length).toBe(mockItems.length);

      fireEvent.click(customItems[0]);
      expect(mockOnProductCardClick).toHaveBeenCalledWith(mockItems[0]);
    });
  });

  describe('Render Overrides Tests', () => {
    it('uses custom item renderer when componentOverrides.carousel.item is provided', () => {
      mockUseCioPiaWithItems();

      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            carousel: {
              item: {
                reactNode: ({ item }) => (
                  <div data-testid='custom-overridden-carousel-item'>
                    Custom Overridden Item: {item?.name}
                  </div>
                ),
              },
            },
          }}
        />,
      );

      const customItems = screen.getAllByTestId('custom-overridden-carousel-item');
      expect(customItems).toHaveLength(mockItems.length);
      expect(screen.getByText('Custom Overridden Item: Product 1')).toBeInTheDocument();
      expect(screen.getByText('Custom Overridden Item: Product 2')).toBeInTheDocument();
    });

    it('calls custom onProductClick handler when provided via componentOverrides', () => {
      mockUseCioPiaWithItems();
      const customClickHandler = jest.fn();

      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            carousel: {
              item: {
                reactNode: ({ item }) => (
                  <div
                    data-testid='custom-overridden-carousel-item'
                    role='button'
                    tabIndex={0}
                    onClick={() => customClickHandler(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        customClickHandler(item);
                      }
                    }}>
                    Overridden Item: {item?.name}
                  </div>
                ),
              },
            },
          }}
        />,
      );
      const customItems = screen.getAllByTestId('custom-overridden-carousel-item');
      fireEvent.click(customItems[0]);

      expect(customClickHandler).toHaveBeenCalledTimes(1);
      expect(customClickHandler).toHaveBeenCalledWith(mockItems[0]);
    });

    it('allows custom carousel configuration via componentOverrides', () => {
      mockUseCioPiaWithItems();

      const { container } = render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            carousel: {
              previous: {
                reactNode: () => (
                  <button type='button' data-testid='custom-overridden-prev'>
                    Prev
                  </button>
                ),
              },
              next: {
                reactNode: () => (
                  <button type='button' data-testid='custom-overridden-next'>
                    Next
                  </button>
                ),
              },
            },
          }}
        />,
      );

      expect(container.querySelector(CAROUSEL_SELECTOR)).toBeInTheDocument();
      expect(screen.getByTestId('custom-overridden-prev')).toBeInTheDocument();
      expect(screen.getByTestId('custom-overridden-next')).toBeInTheDocument();
    });
  });

  describe('Render Props Tests', () => {
    it('renders custom content when children render props function is provided', () => {
      mockUseCioPiaWithItems();

      render(
        <CioPia {...mockProps}>
          {({ items, currentAnswer }) => (
            <div data-testid='custom-render-props-content'>
              <span data-testid='render-props-answer'>{currentAnswer}</span>
              <span data-testid='render-props-items-count'>{items != null ? items.length : 0}</span>
            </div>
          )}
        </CioPia>,
      );

      expect(screen.getByTestId('custom-render-props-content')).toBeInTheDocument();
      expect(screen.getByTestId('render-props-answer')).toHaveTextContent(mockAnswerData.value);
      expect(screen.getByTestId('render-props-items-count')).toHaveTextContent(
        mockItems.length.toString(),
      );
    });

    it('passes isLoading state to render props function', () => {
      mockUseCioPiaHook.mockReturnValue(mockLoadingResponse);

      render(
        <CioPia {...mockProps}>
          {({ isLoading }) => (
            <div data-testid='custom-render-props-content'>
              {isLoading && <span data-testid='render-props-loading'>Loading...</span>}
            </div>
          )}
        </CioPia>,
      );

      expect(screen.getByTestId('render-props-loading')).toBeInTheDocument();
    });

    it('passes error state to render props function', () => {
      mockUseCioPiaHook.mockReturnValue(mockErrorResponse);

      render(
        <CioPia {...mockProps}>
          {({ error }) => (
            <div data-testid='custom-render-props-content'>
              {error && <span data-testid='render-props-error'>{error.message}</span>}
            </div>
          )}
        </CioPia>,
      );

      expect(screen.getByTestId('render-props-error')).toHaveTextContent('Something went wrong');
    });

    it('passes handleSubmitQuestion to render props function and it works correctly', () => {
      render(
        <CioPia {...mockProps}>
          {({ handleSubmitQuestion }) => (
            <div data-testid='custom-render-props-content'>
              <button
                type='button'
                data-testid='custom-submit-button'
                onClick={() => handleSubmitQuestion('Custom question')}>
                Submit
              </button>
            </div>
          )}
        </CioPia>,
      );

      fireEvent.click(screen.getByTestId('custom-submit-button'));

      expect(mockGetAnswer).toHaveBeenCalledWith('Custom question');
    });

    it('passes handleQuestionClick to render props, which tracks a question click, not a submit', () => {
      const cioClient = createMockCioClient();
      const defaultImplementation = mockUseCioPiaHook.getMockImplementation()!;
      mockUseCioPiaHook.mockImplementation((args) => ({
        ...defaultImplementation(args),
        cioClient,
      }));
      const onQuestionSubmit = jest.fn();

      render(
        <CioPia {...mockProps} callbacks={{ onQuestionSubmit }}>
          {({ displayedQuestions, handleQuestionClick }) => (
            <>
              {displayedQuestions.map(({ value }) => (
                <button type='button' key={value} onClick={() => handleQuestionClick(value)}>
                  {value}
                </button>
              ))}
            </>
          )}
        </CioPia>,
      );

      const question = mockSuggestedQuestions[0].value;
      fireEvent.click(screen.getByRole('button', { name: question }));

      expect(mockGetAnswer).toHaveBeenCalledWith(question);
      expect(cioClient.tracker.trackProductInsightsAgentQuestionClick).toHaveBeenCalledWith(
        expect.objectContaining({ question }),
      );
      expect(cioClient.tracker.trackProductInsightsAgentQuestionSubmit).not.toHaveBeenCalled();
      expect(onQuestionSubmit).toHaveBeenCalledWith(question, expect.anything(), 'suggestion');
    });

    it('passes handleInputFocus to render props, which tracks focus and calls onFocus', () => {
      const cioClient = createMockCioClient();
      const defaultImplementation = mockUseCioPiaHook.getMockImplementation()!;
      mockUseCioPiaHook.mockImplementation((args) => ({
        ...defaultImplementation(args),
        cioClient,
      }));
      const onFocus = jest.fn();

      render(
        <CioPia {...mockProps} callbacks={{ onFocus }}>
          {({ handleInputFocus }) => (
            <input aria-label='Custom question' onFocus={handleInputFocus} />
          )}
        </CioPia>,
      );

      fireEvent.focus(screen.getByRole('textbox', { name: 'Custom question' }));

      expect(cioClient.tracker.trackProductInsightsAgentFocus).toHaveBeenCalledWith(
        expect.objectContaining({ itemId: mockProps.itemId }),
      );
      expect(onFocus).toHaveBeenCalledTimes(1);
    });

    it('passes displayedQuestions to render props function', () => {
      render(
        <CioPia {...mockProps}>
          {({ displayedQuestions }) => (
            <div data-testid='custom-render-props-content'>
              {displayedQuestions.map((q) => (
                <span data-testid='render-props-question' key={q.value}>
                  {q.value}
                </span>
              ))}
            </div>
          )}
        </CioPia>,
      );

      const questions = screen.getAllByTestId('render-props-question');
      expect(questions).toHaveLength(mockSuggestedQuestions.length);
    });

    it('passes currentQuestion to render props function', () => {
      render(
        <CioPia {...mockProps}>
          {({ currentQuestion, handleSubmitQuestion }) => (
            <div data-testid='custom-render-props-content'>
              <span data-testid='render-props-current-question'>{currentQuestion}</span>
              <button
                type='button'
                data-testid='custom-submit-button'
                onClick={() => handleSubmitQuestion('Test question')}>
                Submit
              </button>
            </div>
          )}
        </CioPia>,
      );

      // Initially empty
      expect(screen.getByTestId('render-props-current-question')).toHaveTextContent('');

      // After submitting a question
      fireEvent.click(screen.getByTestId('custom-submit-button'));

      expect(screen.getByTestId('render-props-current-question')).toHaveTextContent(
        'Test question',
      );
    });

    it('renders custom content via componentOverrides.reactNode', () => {
      mockUseCioPiaWithItems();

      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            reactNode: ({ items, currentAnswer }) => (
              <div data-testid='override-react-node-content'>
                <span data-testid='override-answer'>{currentAnswer}</span>
                <span data-testid='override-items-count'>{items != null ? items.length : 0}</span>
              </div>
            ),
          }}
        />,
      );

      expect(screen.getByTestId('override-react-node-content')).toBeInTheDocument();
      expect(screen.getByTestId('override-answer')).toHaveTextContent(mockAnswerData.value);
      expect(screen.getByTestId('override-items-count')).toHaveTextContent(
        mockItems.length.toString(),
      );
    });

    it('prioritizes children over componentOverrides.reactNode', () => {
      mockUseCioPiaWithItems();

      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            reactNode: () => <div data-testid='override-react-node-content'>Override Content</div>,
          }}>
          {() => <div data-testid='children-content'>Children Content</div>}
        </CioPia>,
      );

      expect(screen.getByTestId('children-content')).toBeInTheDocument();
      expect(screen.queryByTestId('override-react-node-content')).not.toBeInTheDocument();
    });

    it('renders static ReactNode children', () => {
      render(
        <CioPia {...mockProps}>
          <div data-testid='static-children'>Static Children Content</div>
        </CioPia>,
      );

      expect(screen.getByTestId('static-children')).toBeInTheDocument();
    });
  });

  describe('Conversation Mode', () => {
    it('renders conversation layout with cio-pia-conversation class', () => {
      const { container } = render(
        <CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />,
      );

      expect(container.querySelector('.cio-pia-conversation')).toBeInTheDocument();
    });

    it('scrolls the latest question to the top when scrollAnchor is latestQuestion', async () => {
      const { container } = render(
        <CioPia
          {...mockProps}
          displayConfigs={{ mode: 'conversation', scrollAnchor: 'latestQuestion' }}
        />,
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'What color is this?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      const entries = container.querySelector<HTMLElement>('.cio-pia-conversation-entries')!;
      Object.defineProperty(entries, 'scrollHeight', { configurable: true, value: 900 });
      entries.getBoundingClientRect = () => ({ top: 100 }) as DOMRect;
      entries.lastElementChild!.getBoundingClientRect = () => ({ top: 350 }) as DOMRect;

      await waitFor(() =>
        expect(entries.scrollTo).toHaveBeenCalledWith({ top: 250, behavior: 'smooth' }),
      );
    });

    it('shows title when there is no conversation history', () => {
      render(<CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />);

      expect(screen.getByTestId('cio-pia-title')).toBeInTheDocument();
    });

    it('adds an entry to conversation history when a question is submitted', () => {
      const { container } = render(
        <CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />,
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'What color is this?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(container.querySelector('.cio-pia-chat-question')).toBeInTheDocument();
      expect(screen.getByText('What color is this?')).toBeInTheDocument();
    });

    it('hides title after a question is submitted', () => {
      render(<CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />);

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'What size is this?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(screen.queryByTestId('cio-pia-title')).not.toBeInTheDocument();
    });

    it('shows answer in conversation history when answer resolves', () => {
      const { rerender } = render(
        <CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />,
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'Tell me about this product' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      mockUseCioPia({ answerData: mockAnswerData });
      rerender(<CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />);

      expect(screen.getByText(mockAnswerData.value)).toBeInTheDocument();
    });

    it('shows suggested questions and input in the conversation footer', () => {
      const { container } = render(
        <CioPia {...mockProps} displayConfigs={{ mode: 'conversation' }} />,
      );

      const footer = container.querySelector('.cio-pia-conversation-footer') as HTMLElement;
      expect(footer).toBeInTheDocument();
      expect(within(footer).getByRole('textbox')).toBeInTheDocument();
      mockSuggestedQuestions.forEach((question) => {
        expect(screen.getByText(question.value)).toBeInTheDocument();
      });
    });
  });

  describe('Recommendations Mode', () => {
    const recsClient = mockProps.cioClient as ReturnType<typeof createMockCioClient>;
    const recsProps = { ...mockProps, itemName: 'Test Item' };
    const recsResult = {
      title: 'Since you prefer slim fits, more shirts like this',
      items: mockItems,
      refinement: { options: ['Slim fit'] },
      resultId: 'recs-result-id',
    };

    /** Renders in recommendations mode and lets the request made on mount settle. */
    async function renderRecsPod(props: Partial<CioPiaProps> = {}) {
      const view = render(
        <CioPia {...recsProps} displayConfigs={{ mode: 'recommendations' }} {...props} />,
      );
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
      });
      return view;
    }

    beforeEach(() => {
      recsClient.agent.getRecs.mockResolvedValue(recsResult);
    });

    it('does not run the question-and-answer experience', async () => {
      await renderRecsPod();

      expect(useCioPia).not.toHaveBeenCalled();
      expect(screen.queryByTestId('cio-pia-container')).not.toBeInTheDocument();
      expect(screen.queryByTestId('cio-pia-title')).not.toBeInTheDocument();
      mockSuggestedQuestions.forEach((question) => {
        expect(screen.queryByText(question.value)).not.toBeInTheDocument();
      });
    });

    it('lets the mode win over the type', async () => {
      const { container } = await renderRecsPod({
        displayConfigs: { mode: 'recommendations', type: 'modal' },
      });

      expect(screen.getByTestId('cio-pia-recs-pod')).toBeInTheDocument();
      expect(container.querySelector('dialog')).not.toBeInTheDocument();
      expect(useCioPia).not.toHaveBeenCalled();
    });
  });

  describe('Modal Mode', () => {
    it('renders the modal layout with a dialog element', () => {
      const { container } = render(<CioPia {...mockProps} displayConfigs={{ type: 'modal' }} />);

      expect(container.querySelector('dialog')).toBeInTheDocument();
    });

    it('renders cio-pia-container with title, input, and suggested questions in the base view', () => {
      const { container } = render(<CioPia {...mockProps} displayConfigs={{ type: 'modal' }} />);

      // Base view is the top-level .cio-pia-container (not the one inside the dialog)
      const baseView = container.querySelector(':scope > .cio-pia-container');
      expect(baseView).toBeInTheDocument();
      expect(screen.getAllByTestId('cio-pia-title').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByRole('textbox').length).toBeGreaterThanOrEqual(1);
      mockSuggestedQuestions.forEach((question) => {
        expect(screen.getAllByText(question.value).length).toBeGreaterThanOrEqual(1);
      });
    });

    it('implies conversation behavior (isConversation = true) for modal type', () => {
      const { container } = render(<CioPia {...mockProps} displayConfigs={{ type: 'modal' }} />);

      // Modal uses PiaModal which renders a dialog with PiaConversation inside
      expect(container.querySelector('dialog.cio-pia-modal')).toBeInTheDocument();
      // PiaConversation lives inside the dialog, not as the top-level container
      expect(container.querySelector('dialog .cio-pia-conversation')).toBeInTheDocument();
    });
  });

  describe('State Reset on itemId Change', () => {
    it('resets conversation history and input value when itemId changes', () => {
      const { rerender } = render(
        <CioPia {...mockProps} itemId='item-1' displayConfigs={{ mode: 'conversation' }} />,
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'A question about item 1' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(screen.getByText('A question about item 1')).toBeInTheDocument();

      rerender(<CioPia {...mockProps} itemId='item-2' displayConfigs={{ mode: 'conversation' }} />);

      // Input should be cleared and conversation history gone
      expect(screen.getByRole('textbox')).toHaveValue('');
      expect(screen.queryByText('A question about item 1')).not.toBeInTheDocument();
    });

    it('resets displayedQuestions in default mode when itemId changes', () => {
      mockUseCioPia({ answerData: mockAnswerData });

      const { rerender } = render(<CioPia {...mockProps} itemId='item-1' />);

      // Follow-up questions should be displayed
      mockAnswerData.follow_up_questions!.forEach((question) => {
        expect(screen.getByText(question.value)).toBeInTheDocument();
      });

      // Change itemId — displayedQuestions should reset to empty until new suggestions load
      rerender(<CioPia {...mockProps} itemId='item-2' />);

      // Follow-up questions from the previous item should be gone
      mockAnswerData.follow_up_questions!.forEach((question) => {
        expect(screen.queryByText(question.value)).not.toBeInTheDocument();
      });
    });
  });

  describe('initialConversationHistory', () => {
    const seededHistory = [
      {
        id: 1,
        question: 'Is it waterproof?',
        answer: 'Yes, up to 50 metres.',
        source: 'user' as const,
        qnaResultId: 'qna-seed-1',
      },
      {
        id: 2,
        question: 'Does it come in blue?',
        answer: 'It comes in navy.',
        source: 'suggestion' as const,
        items: mockItems,
        qnaResultId: 'qna-seed-2',
      },
    ];

    it('renders the seeded entries and hides the title', () => {
      render(
        <CioPia
          {...mockProps}
          initialConversationHistory={seededHistory}
          displayConfigs={{ mode: 'conversation' }}
        />,
      );

      expect(screen.getByText('Is it waterproof?')).toBeInTheDocument();
      expect(screen.getByText('It comes in navy.')).toBeInTheDocument();
      expect(screen.queryByTestId('cio-pia-title')).not.toBeInTheDocument();
    });

    it("shows the last seeded entry's carousel before a live answer arrives", () => {
      const { container } = render(
        <CioPia
          {...mockProps}
          initialConversationHistory={seededHistory}
          displayConfigs={{ mode: 'conversation' }}
        />,
      );

      expect(container.querySelectorAll(CAROUSEL_SELECTOR)).toHaveLength(1);
      expect(getProductCards(container)).toHaveLength(mockItems.length);
    });

    it('appends a new question below the seeded entries', () => {
      const { container } = render(
        <CioPia
          {...mockProps}
          initialConversationHistory={seededHistory}
          displayConfigs={{ mode: 'conversation' }}
        />,
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'How long is the warranty?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      const questions = Array.from(container.querySelectorAll('.cio-pia-chat-question')).map(
        (node) => node.textContent,
      );
      expect(questions).toEqual([
        'Is it waterproof?',
        'Does it come in blue?',
        'How long is the warranty?',
      ]);
      expect(mockGetAnswer).toHaveBeenCalledWith('How long is the warranty?');
    });

    it('hides seeded carousels on earlier entries when showPreviousItems is false', () => {
      const { container } = render(
        <CioPia
          {...mockProps}
          initialConversationHistory={[
            { ...seededHistory[0], items: mockItems },
            seededHistory[1],
          ]}
          displayConfigs={{ mode: 'conversation', showPreviousItems: false }}
        />,
      );

      const entries = container.querySelectorAll('.cio-pia-conversation-entry');
      expect(entries[0].querySelector(CAROUSEL_SELECTOR)).toBeNull();
      expect(entries[1].querySelector(CAROUSEL_SELECTOR)).not.toBeNull();

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: 'How long is the warranty?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      // Once a new question is asked, the last seeded entry is an earlier entry too.
      expect(container.querySelectorAll(CAROUSEL_SELECTOR)).toHaveLength(0);
    });

    it('shows the seeded entries in the modal once it opens, and clears them on close', () => {
      const { container } = render(
        <CioPia
          {...mockProps}
          initialConversationHistory={seededHistory}
          displayConfigs={{ type: 'modal' }}
        />,
      );
      const dialog = container.querySelector('dialog') as HTMLDialogElement;
      expect(dialog.open).toBe(false);

      const input = within(container.querySelector('.cio-pia-conversation-footer') as HTMLElement)
        .getAllByRole('textbox')[0];
      fireEvent.change(input, { target: { value: 'How long is the warranty?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(dialog.open).toBe(true);
      const questions = Array.from(dialog.querySelectorAll('.cio-pia-chat-question')).map(
        (node) => node.textContent,
      );
      expect(questions).toEqual([
        'Is it waterproof?',
        'Does it come in blue?',
        'How long is the warranty?',
      ]);

      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
      expect(dialog.querySelectorAll('.cio-pia-chat-question')).toHaveLength(0);
    });

    it('is ignored in default mode', () => {
      render(<CioPia {...mockProps} initialConversationHistory={seededHistory} />);

      expect(screen.queryByText('Is it waterproof?')).not.toBeInTheDocument();
      expect(screen.getByTestId('cio-pia-title')).toBeInTheDocument();
    });
  });

  describe('Sub-component Overrides', () => {
    it('renders custom SuggestedQuestionsContainer via componentOverrides.suggestedQuestions', () => {
      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            suggestedQuestions: {
              reactNode: ({ questions, onQuestionClick }) => (
                <ul data-testid='custom-suggested-questions'>
                  {questions.map((q) => (
                    <li key={q.value}>
                      <button type='button' onClick={() => onQuestionClick(q.value)}>
                        {q.value}
                      </button>
                    </li>
                  ))}
                </ul>
              ),
            },
          }}
        />,
      );

      expect(screen.getByTestId('custom-suggested-questions')).toBeInTheDocument();
      expect(screen.queryByTestId('suggested-questions-list')).not.toBeInTheDocument();
      mockSuggestedQuestions.forEach((question) => {
        expect(screen.getByText(question.value)).toBeInTheDocument();
      });
    });

    it('custom suggestedQuestions override responds to click', () => {
      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            suggestedQuestions: {
              reactNode: ({ questions, onQuestionClick }) => (
                <ul data-testid='custom-suggested-questions'>
                  {questions.map((q) => (
                    <li key={q.value}>
                      <button type='button' onClick={() => onQuestionClick(q.value)}>
                        {q.value}
                      </button>
                    </li>
                  ))}
                </ul>
              ),
            },
          }}
        />,
      );

      fireEvent.click(screen.getByText(mockSuggestedQuestions[0].value));
      expect(mockGetAnswer).toHaveBeenCalledWith(mockSuggestedQuestions[0].value);
    });

    it('renders custom Disclaimer via componentOverrides.disclaimer', () => {
      mockUseCioPia({ answerData: mockAnswerData });

      render(
        <CioPia
          {...mockProps}
          componentOverrides={{
            disclaimer: {
              reactNode: () => <div data-testid='custom-disclaimer'>Custom Disclaimer Text</div>,
            },
          }}
        />,
      );

      expect(screen.getByTestId('custom-disclaimer')).toBeInTheDocument();
      expect(screen.getByText('Custom Disclaimer Text')).toBeInTheDocument();
      expect(screen.queryByText(/AI-generated/)).not.toBeInTheDocument();
    });

    it('renders disclaimer after answer by default in inline mode', () => {
      mockUseCioPia({ answerData: mockAnswerData });

      const { container } = render(<CioPia {...mockProps} />);

      const answerContainer = container.querySelector('.cio-pia-answer-container');
      const children = Array.from(answerContainer!.children);
      const disclaimerIndex = children.findIndex((el) => el.matches('.cio-pia-disclaimer'));
      const answerIndex = children.findIndex((el) => el.matches('.cio-pia-answer'));
      expect(disclaimerIndex).toBeGreaterThan(answerIndex);
    });

    it('renders disclaimer before answer when disclaimerPosition is top in inline mode', () => {
      mockUseCioPia({ answerData: mockAnswerData });

      const { container } = render(
        <CioPia {...mockProps} displayConfigs={{ disclaimerPosition: 'top' }} />,
      );

      const answerContainer = container.querySelector('.cio-pia-answer-container');
      const children = Array.from(answerContainer!.children);
      const disclaimerIndex = children.findIndex((el) => el.matches('.cio-pia-disclaimer'));
      const answerIndex = children.findIndex((el) => el.matches('.cio-pia-answer'));
      expect(disclaimerIndex).toBeLessThan(answerIndex);
    });

    it('renders custom Feedback via componentOverrides.feedback with showFeedback enabled', () => {
      mockUseCioPia({ answerData: mockAnswerData });

      render(
        <CioPia
          {...mockProps}
          displayConfigs={{ showFeedback: true }}
          componentOverrides={{
            feedback: {
              reactNode: () => <div data-testid='custom-feedback'>Custom Feedback Widget</div>,
            },
          }}
        />,
      );

      expect(screen.getByTestId('custom-feedback')).toBeInTheDocument();
      expect(screen.getByText('Custom Feedback Widget')).toBeInTheDocument();
    });
  });

  describe('Add to Cart', () => {
    const getAddToCartButtons = (container: HTMLElement) =>
      Array.from(container.querySelectorAll<HTMLElement>('.cio-product-card-add-to-cart-btn'));

    it('does not render Add to Cart buttons without an onAddToCart callback', () => {
      mockUseCioPiaWithItems();

      const { container } = render(<CioPia {...mockProps} />);

      expect(getAddToCartButtons(container)).toHaveLength(0);
    });

    it('renders Add to Cart buttons when the onAddToCart callback is provided', () => {
      mockUseCioPiaWithItems();

      const { container } = render(
        <CioPia {...mockProps} callbacks={{ onAddToCart: jest.fn() }} />,
      );

      expect(getAddToCartButtons(container)).toHaveLength(mockItems.length);
    });

    it('calls the onAddToCart callback with the clicked item', () => {
      mockUseCioPiaWithItems();
      const onAddToCart = jest.fn();

      const { container } = render(<CioPia {...mockProps} callbacks={{ onAddToCart }} />);

      fireEvent.click(getAddToCartButtons(container)[0]);

      expect(onAddToCart).toHaveBeenCalledTimes(1);
      expect(onAddToCart.mock.calls[0][0]).toEqual(
        expect.objectContaining({ id: mockItems[0].id }),
      );
      expect(onAddToCart.mock.calls[0][1]).toEqual(expect.objectContaining({ type: 'click' }));
    });

    it('renders Add to Cart buttons in conversation mode', () => {
      const onAddToCart = jest.fn();
      const displayConfigs = { mode: 'conversation' as const };

      const { container, rerender } = render(
        <CioPia {...mockProps} displayConfigs={displayConfigs} callbacks={{ onAddToCart }} />,
      );

      const input = screen.getByRole('textbox');
      fireEvent.change(input, { target: { value: testQuestion } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      mockUseCioPiaWithItems();
      rerender(
        <CioPia {...mockProps} displayConfigs={displayConfigs} callbacks={{ onAddToCart }} />,
      );

      const buttons = getAddToCartButtons(container);
      expect(buttons.length).toBeGreaterThan(0);

      fireEvent.click(buttons[0]);
      expect(onAddToCart).toHaveBeenCalledTimes(1);
    });

    it('uses the translated Add to Cart label', () => {
      mockUseCioPiaWithItems();

      const { container } = render(
        <CioPia
          {...mockProps}
          callbacks={{ onAddToCart: jest.fn() }}
          translations={{ 'Add to Cart': 'Add to bag' }}
        />,
      );

      expect(getAddToCartButtons(container)[0]).toHaveTextContent('Add to bag');
    });
  });

  describe('checkoutTriggers', () => {
    it('renders the bar in default (inline) mode and calls onTrigger with the render-props snapshot', () => {
      mockUseCioPiaWithAnswerData();
      const onTrigger = jest.fn();

      const { getByTestId } = render(
        <CioPia {...mockProps} checkoutTriggers={[{ id: 'primary', onTrigger }]} />,
      );

      const button = getByTestId('cio-pia-checkout-trigger-primary');
      expect(button).toHaveTextContent('Checkout');

      fireEvent.click(button);
      expect(onTrigger).toHaveBeenCalledTimes(1);
      const state = onTrigger.mock.calls[0][0];
      expect(state.currentAnswer).toBe(mockAnswerData.value);
      expect(typeof state.handleSubmitQuestion).toBe('function');
    });

    it('hides a trigger when triggerWhen returns false', () => {
      const { queryByTestId } = render(
        <CioPia
          {...mockProps}
          checkoutTriggers={[{ id: 'primary', triggerWhen: () => false, onTrigger: jest.fn() }]}
        />,
      );

      expect(queryByTestId('cio-pia-checkout-triggers')).not.toBeInTheDocument();
      expect(queryByTestId('cio-pia-checkout-trigger-primary')).not.toBeInTheDocument();
    });

    it('uses renderButton when provided', () => {
      const onTrigger = jest.fn();

      const { getByTestId, queryByTestId } = render(
        <CioPia
          {...mockProps}
          checkoutTriggers={[
            {
              id: 'primary',
              label: 'Go',
              onTrigger,
              renderButton: ({ onClick, label, id }) => (
                <button type='button' data-testid={`custom-${id}`} onClick={onClick}>
                  {label}
                </button>
              ),
            },
          ]}
        />,
      );

      expect(queryByTestId('cio-pia-checkout-trigger-primary')).not.toBeInTheDocument();
      const custom = getByTestId('custom-primary');
      expect(custom).toHaveTextContent('Go');

      fireEvent.click(custom);
      expect(onTrigger).toHaveBeenCalledTimes(1);
    });

    it('disables the default button when disabled is true', () => {
      const onTrigger = jest.fn();

      const { getByTestId } = render(
        <CioPia {...mockProps} checkoutTriggers={[{ id: 'primary', disabled: true, onTrigger }]} />,
      );

      const button = getByTestId('cio-pia-checkout-trigger-primary');
      expect(button).toBeDisabled();

      fireEvent.click(button);
      expect(onTrigger).not.toHaveBeenCalled();
    });

    it('renders the bar in conversation mode', () => {
      mockUseCioPiaWithAnswerData();
      const onTrigger = jest.fn();

      const { getByTestId } = render(
        <CioPia
          {...mockProps}
          displayConfigs={{ mode: 'conversation' }}
          checkoutTriggers={[{ id: 'primary', onTrigger }]}
        />,
      );

      fireEvent.click(getByTestId('cio-pia-checkout-trigger-primary'));
      expect(onTrigger).toHaveBeenCalledTimes(1);
      expect(Array.isArray(onTrigger.mock.calls[0][0].conversationHistory)).toBe(true);
    });

    it('lets a conversationHistory predicate gate a trigger in conversation mode', () => {
      mockUseCioPiaWithAnswerData();

      const { queryByTestId, getByRole, getByTestId } = render(
        <CioPia
          {...mockProps}
          displayConfigs={{ mode: 'conversation' }}
          checkoutTriggers={[
            {
              id: 'primary',
              triggerWhen: (state) => state.conversationHistory.length >= 1,
              onTrigger: jest.fn(),
            },
          ]}
        />,
      );

      expect(queryByTestId('cio-pia-checkout-trigger-primary')).not.toBeInTheDocument();

      const input = getByRole('textbox');
      fireEvent.change(input, { target: { value: 'What size is this?' } });
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

      expect(getByTestId('cio-pia-checkout-trigger-primary')).toBeInTheDocument();
    });

    it('renders the bar in modal mode', () => {
      mockUseCioPiaWithAnswerData();

      const { getByTestId } = render(
        <CioPia
          {...mockProps}
          displayConfigs={{ type: 'modal' }}
          checkoutTriggers={[{ id: 'primary', onTrigger: jest.fn() }]}
        />,
      );

      expect(getByTestId('cio-pia-checkout-trigger-primary')).toBeInTheDocument();
    });
  });

  describe('A/B control group', () => {
    it('renders the placeholder when the service reports disable_pia', () => {
      mockUseCioPia({ questionsData: [], isPiaDisabled: true });

      const { getByTestId, queryByTestId } = render(<CioPia {...mockProps} itemName='Test Item' />);

      expect(getByTestId('cio-pia-control-placeholder')).toBeInTheDocument();
      expect(queryByTestId('cio-pia-container')).not.toBeInTheDocument();
    });

    it('renders the placeholder instead of the modal trigger when the service reports disable_pia', () => {
      mockUseCioPia({ questionsData: [], isPiaDisabled: true });

      const { getByTestId, queryByRole } = render(
        <CioPia {...mockProps} itemName='Test Item' displayConfigs={{ type: 'modal' }} />,
      );

      expect(getByTestId('cio-pia-control-placeholder')).toBeInTheDocument();
      expect(queryByRole('button')).not.toBeInTheDocument();
    });

    describe('onView', () => {
      let observerCallbacks: ((entries: Partial<IntersectionObserverEntry>[]) => void)[];
      const originalObserver = global.IntersectionObserver;

      beforeEach(() => {
        observerCallbacks = [];
        global.IntersectionObserver = jest.fn((callback) => {
          observerCallbacks.push(callback);
          return { observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() };
        }) as unknown as typeof IntersectionObserver;
      });

      afterEach(() => {
        global.IntersectionObserver = originalObserver;
      });

      const scrollIntoView = () =>
        act(() => observerCallbacks.forEach((callback) => callback([{ isIntersecting: true }])));

      it('never fires for a control shopper seen while the zero state loads', () => {
        const onView = jest.fn();
        mockUseCioPia({ questionsData: [], questionIsLoading: true });
        const { rerender, getByTestId } = render(
          <CioPia {...mockProps} itemName='Test Item' callbacks={{ onView }} />,
        );

        scrollIntoView();
        mockUseCioPia({ questionsData: [], isPiaDisabled: true });
        rerender(<CioPia {...mockProps} itemName='Test Item' callbacks={{ onView }} />);

        expect(getByTestId('cio-pia-control-placeholder')).toBeInTheDocument();
        expect(onView).not.toHaveBeenCalled();
      });

      it('fires once the zero state loads for a test shopper already in view', () => {
        const onView = jest.fn();
        mockUseCioPia({ questionsData: [], questionIsLoading: true });
        const { rerender } = render(
          <CioPia {...mockProps} itemName='Test Item' callbacks={{ onView }} />,
        );

        scrollIntoView();
        expect(onView).not.toHaveBeenCalled();

        mockUseCioPia();
        rerender(<CioPia {...mockProps} itemName='Test Item' callbacks={{ onView }} />);

        expect(onView).toHaveBeenCalledTimes(1);
      });
    });

    it('renders the placeholder in conversation mode when the service reports disable_pia', () => {
      mockUseCioPia({ questionsData: [], isPiaDisabled: true });

      const { getByTestId, queryByTestId } = render(
        <CioPia {...mockProps} itemName='Test Item' displayConfigs={{ mode: 'conversation' }} />,
      );

      expect(getByTestId('cio-pia-control-placeholder')).toBeInTheDocument();
      expect(queryByTestId('cio-pia-container')).not.toBeInTheDocument();
    });

    it('renders the widget when the service does not report disable_pia', () => {
      mockUseCioPia({ isPiaDisabled: false });

      const { queryByTestId } = render(<CioPia {...mockProps} itemName='Test Item' />);

      expect(queryByTestId('cio-pia-control-placeholder')).not.toBeInTheDocument();
    });

    it('renders the placeholder instead of the widget', () => {
      const { getByTestId, queryByTestId } = render(
        <CioPia
          apiKey='test-api-key'
          itemId='test-item-id'
          itemName='Test Item'
          abTest={{ isControl: true }}
        />,
      );

      expect(getByTestId('cio-pia-control-placeholder')).toBeInTheDocument();
      expect(queryByTestId('cio-pia-container')).not.toBeInTheDocument();
    });

    it('wins over an explicitly requested mode', () => {
      const { getByTestId, queryByTestId } = render(
        <CioPia
          apiKey='test-api-key'
          itemId='test-item-id'
          itemName='Test Item'
          displayConfigs={{ mode: 'recommendations' }}
          abTest={{ isControl: true }}
        />,
      );

      expect(getByTestId('cio-pia-control-placeholder')).toBeInTheDocument();
      expect(queryByTestId('cio-pia-container')).not.toBeInTheDocument();
    });

    it('renders the widget as usual for the test arm', () => {
      const { queryByTestId } = render(
        <CioPia
          apiKey='test-api-key'
          itemId='test-item-id'
          itemName='Test Item'
          abTest={{ testCells: { constructorio: 'variant_a' }, isControl: false }}
        />,
      );

      expect(queryByTestId('cio-pia-control-placeholder')).not.toBeInTheDocument();
    });

    it('forwards test cells to useCioPia for the test arm', () => {
      render(
        <CioPia
          apiKey='test-api-key'
          itemId='test-item-id'
          itemName='Test Item'
          abTest={{ testCells: { constructorio: 'variant_a' }, isControl: false }}
        />,
      );

      expect(useCioPia).toHaveBeenCalledWith(
        expect.objectContaining({ testCells: { constructorio: 'variant_a' } }),
      );
    });
  });
});

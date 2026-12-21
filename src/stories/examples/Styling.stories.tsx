import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import CioPia from '../../components/CioPia/CioPia';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_ITEM_NAME } from '../../constants';
import { functionArgTypes } from '../utils';

const customProperties = `.cio-pia-container {
  --cio-pia-chat-question-bg: #e0f2fe;
  --cio-pia-chat-answer-bg: #fef9c3;
  --cio-pia-conversation-max-height: 320px;
}`;

const meta = {
  title: 'Examples/Styling',
  component: CioPia,
  parameters: {
    a11y: { test: 'error' },
    layout: 'centered',
  },
  argTypes: functionArgTypes,
  tags: ['!dev'],
} satisfies Meta<typeof CioPia>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CustomProperties: Story = {
  args: {
    apiKey: DEMO_API_KEY,
    itemId: DEMO_ITEM_ID,
    itemName: DEMO_ITEM_NAME,
    displayConfigs: { mode: 'conversation' },
    initialConversationHistory: [
      {
        id: 1,
        question: 'Is it gluten free?',
        answer: 'This answer bubble uses --cio-pia-chat-answer-bg.',
        source: 'user',
      },
      {
        id: 2,
        question: 'How many calories are in one bottle?',
        answer: 'The question bubbles use --cio-pia-chat-question-bg.',
        source: 'user',
      },
    ],
  },
  decorators: [
    (StoryFn) => (
      <>
        <style>{customProperties}</style>
        <StoryFn />
      </>
    ),
  ],
  parameters: {
    docs: { source: { code: customProperties, language: 'css' } },
  },
};

import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import CioPia from '../../components/CioPia/CioPia';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_ITEM_NAME } from '../../constants';
import { functionArgTypes } from '../utils';

const customProperties = `.cio-pia-container {
  --cio-pia-chat-question-bg: #e0f2fe;
  --cio-pia-chat-answer-bg: #fef9c3;
  --cio-pia-conversation-max-height: 320px;
  --cio-pia-modal-height: 60vh;
  --cio-pia-modal-max-width: 480px;
  --cio-pia-modal-min-width: 280px;
}`;

const meta = {
  title: 'Examples/Styling',
  component: CioPia,
  parameters: {
    a11y: { test: 'error' },
    layout: 'centered',
    docs: { source: { code: customProperties, language: 'css' } },
  },
  argTypes: functionArgTypes,
  decorators: [
    (StoryFn) => (
      <>
        <style>{customProperties}</style>
        <StoryFn />
      </>
    ),
  ],
  tags: ['!dev'],
} satisfies Meta<typeof CioPia>;

export default meta;
type Story = StoryObj<typeof meta>;

const savedConversation = [
  {
    id: 1,
    question: 'Is it gluten free?',
    answer: 'This answer bubble uses --cio-pia-chat-answer-bg.',
    source: 'user' as const,
  },
  {
    id: 2,
    question: 'How many calories are in one bottle?',
    answer: 'The question bubbles use --cio-pia-chat-question-bg.',
    source: 'user' as const,
  },
];

export const CustomProperties: Story = {
  args: {
    apiKey: DEMO_API_KEY,
    itemId: DEMO_ITEM_ID,
    itemName: DEMO_ITEM_NAME,
    displayConfigs: { mode: 'conversation' },
    initialConversationHistory: savedConversation,
  },
};

export const ModalCustomProperties: Story = {
  args: {
    apiKey: DEMO_API_KEY,
    itemId: DEMO_ITEM_ID,
    itemName: DEMO_ITEM_NAME,
    displayConfigs: { type: 'modal' },
    initialConversationHistory: savedConversation,
  },
};

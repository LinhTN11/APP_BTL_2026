import React from 'react';
import { Text } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import { AiChatAssistantPanel } from '../src/features/ai/components/AiChatAssistantPanel';
import AiPracticeScreen from '../src/features/ai/screens/AiPracticeScreen';
import { ChatDatePlanPanel } from '../src/features/dates/components/ChatDatePlanPanel';
import PremiumScreen from '../src/features/premium/screens/PremiumScreen';
import SafetyScreen from '../src/features/safety/screens/SafetyScreen';
import type { Api, Match } from '../src/shared/api';

let tree: ReactTestRenderer;

afterEach(() => {
  act(() => tree?.unmount());
});

const sampleMatch: Match = {
  id: 'match-1',
  otherUser: { id: 'user-2', displayName: 'Linh' },
  status: 'active',
  createdAt: '2026-11-01T10:00:00.000Z',
};

test('PremiumScreen renders plans and entitlement summary from API', async () => {
  const mockApi = {
    request: jest.fn(async (path: string) => {
      if (path === '/v1/plans') {
        return {
          data: {
            billingMode: 'demo',
            notice: 'Chế độ emulator/demo: mua gói chỉ cấp quyền mô phỏng.',
            plans: [
              {
                id: 'free',
                name: 'Miễn phí',
                description: 'Cơ bản',
                durationDays: null,
                features: {
                  advancedFilters: false,
                  curatedPicks: false,
                  sentLikes: false,
                  superLikeDailyQuota: 0,
                },
              },
              {
                id: 'gold',
                name: 'Gặp Gold',
                description: 'Đầy đủ',
                durationDays: 30,
                features: {
                  advancedFilters: true,
                  curatedPicks: true,
                  sentLikes: true,
                  superLikeDailyQuota: 5,
                },
              },
            ],
          },
        };
      }
      if (path === '/v1/me/entitlements') {
        return {
          data: {
            plan: 'free',
            mode: 'real',
            expiresAt: null,
            features: {
              advancedFilters: false,
              curatedPicks: false,
              sentLikes: false,
              superLikeDailyQuota: 0,
            },
            superLikesUsedToday: 0,
            superLikesRemaining: 0,
          },
        };
      }
      return { data: [] };
    }),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(<PremiumScreen api={mockApi} />);
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    )
    .join(' ');
  expect(copy).toContain('Gặp Plus & Gold');
  expect(copy).toContain('Gói hiện tại: Miễn phí');
  expect(copy).toContain('Gặp Gold');
});

test('AiPracticeScreen renders personas with clear AI simulation notice', async () => {
  const mockApi = {
    request: jest.fn(async (path: string) => {
      if (path === '/v1/ai/practice/personas') {
        return {
          data: {
            isAiSimulation: true,
            notice: 'Các nhân vật luyện tập đều là AI hư cấu.',
            personas: [
              {
                id: 'minh-an',
                name: 'Minh An',
                role: 'Nhân vật AI giả lập',
                opener: 'Chào bạn!',
              },
            ],
          },
        };
      }
      if (path.startsWith('/v1/ai/practice/sessions')) {
        return { data: [], meta: { nextCursor: null } };
      }
      return { data: [] };
    }),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(<AiPracticeScreen api={mockApi} />);
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    )
    .join(' ');
  expect(copy).toContain('Phòng luyện tập AI');
  expect(copy).toContain('Minh An');
  expect(copy).toContain('AI giả lập');
});

test('AiChatAssistantPanel and ChatDatePlanPanel render cleanly', async () => {
  const mockApi = {
    request: jest.fn(async (path: string) => {
      if (path.startsWith('/v1/date-plans')) {
        return { data: [], meta: { nextCursor: null } };
      }
      return { data: [] };
    }),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(
      <>
        <AiChatAssistantPanel
          api={mockApi}
          match={sampleMatch}
          hasMessages={false}
          onSelectSuggestion={jest.fn()}
        />
        <ChatDatePlanPanel api={mockApi} match={sampleMatch} userId="user-1" />
      </>,
    );
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    )
    .join(' ');
  expect(copy).toContain('Gợi ý câu mở lời (S47)');
  expect(copy).toContain('Lịch hẹn trong chat (S56)');
});

test('SafetyScreen renders safety resources, content check, and contact blocks', async () => {
  const mockApi = {
    request: jest.fn(async (path: string) => {
      if (path === '/v1/safety/resources') {
        return {
          data: {
            guides: [
              {
                id: 'first-meet',
                title: 'An toàn cho buổi gặp đầu tiên',
                summary: 'Ưu tiên nơi công cộng',
                tips: ['Gặp ban ngày'],
              },
            ],
            redFlags: ['Yêu cầu chuyển tiền'],
            reportReasons: [{ code: 'scam', label: 'Lừa đảo' }],
            disclaimer: 'Liên hệ 113 khi khẩn cấp.',
          },
        };
      }
      return { data: [], meta: { nextCursor: null } };
    }),
  } as unknown as Api;

  await act(async () => {
    tree = renderer.create(<SafetyScreen api={mockApi} />);
  });

  const copy = tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    )
    .join(' ');
  expect(copy).toContain('Trung tâm an toàn');
  expect(copy).toContain('An toàn cho buổi gặp đầu tiên');
  expect(copy).toContain('Kiểm tra nội dung đáng ngờ (S35)');
  expect(copy).toContain('Chặn liên hệ theo số điện thoại');
});

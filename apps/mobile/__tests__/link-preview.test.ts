import {
  extractUrls,
  getDomain,
  normalizeMetadataContent,
  splitTextWithUrls,
} from '../src/features/chat/services/linkPreview';

test('extractUrls detects scheme and bare domain URLs while stripping trailing punctuation', () => {
  expect(
    extractUrls('Xem thử https://vnexpress.net/bai-viet.html, hoặc youtube.com/watch?v=dQw4w9WgXcQ!'),
  ).toEqual([
    'https://vnexpress.net/bai-viet.html',
    'https://youtube.com/watch?v=dQw4w9WgXcQ',
  ]);
  expect(extractUrls('email test@example.com không phải liên kết')).toEqual([]);
});

test('splitTextWithUrls preserves surrounding text and separates trailing punctuation', () => {
  expect(splitTextWithUrls('Vào https://example.com/a?b=1.')).toEqual([
    { text: 'Vào ' },
    { text: 'https://example.com/a?b=1', url: 'https://example.com/a?b=1' },
    { text: '.' },
  ]);
});

test('getDomain strips www prefix and scheme', () => {
  expect(getDomain('https://www.youtube.com/watch?v=123')).toBe('youtube.com');
  expect(getDomain('vnexpress.net/news')).toBe('vnexpress.net');
});

test('normalizeMetadataContent strips social stats, trailing platform names, and duplicate descriptions', () => {
  expect(
    normalizeMetadataContent(
      '12K lượt xem · 340 cảm xúc | Cà phê trứng Hà Nội | Quán Nhỏ | Facebook',
      'Cà phê trứng Hà Nội',
      'facebook.com',
    ),
  ).toEqual({
    title: 'Quán Nhỏ',
    description: 'Cà phê trứng Hà Nội',
  });

  expect(
    normalizeMetadataContent('Cùng tiêu đề', 'Cùng tiêu đề', 'example.com'),
  ).toEqual({
    title: 'Cùng tiêu đề',
    description: undefined,
  });
});

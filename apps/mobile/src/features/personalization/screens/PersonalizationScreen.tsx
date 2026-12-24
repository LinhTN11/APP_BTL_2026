import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Api,
  type ItunesTrackItem,
  type LikeGateOwn,
  type MbtiQuizResponse,
  type MoodStatus,
  type MusicStatusResponse,
  type PersonalityProfile,
  type SpotifyArtistItem,
} from '../../../shared/api';
import { fonts } from '../../../shared/theme/typography';
import {
  Button,
  Checkbox,
  Chip,
  Choice,
  Feedback,
  Field,
  Label,
  Page,
  Palette,
  Panel,
  SectionHeader,
  Title,
  useTask,
} from '../../../shared/ui';
import { getOwnProfile } from '../../profile/profileApi';
import {
  deleteLikeGate,
  deleteMbtiResult,
  deleteMood,
  deleteMusicTaste,
  getLikeGate,
  getMbtiQuiz,
  getMusicStatus,
  importDemoSpotify,
  saveLikeGate,
  saveMood,
  saveMusicTaste,
  searchItunesTracks,
  searchSpotifyArtists,
  setMbtiVisibility,
  submitMbtiQuiz,
} from '../personalizationApi';

type Tab = 'mbti' | 'music' | 'gate' | 'mood';

const MOOD_PRESETS = [
  { code: 'coffee', label: 'Muốn đi cà phê cuối tuần' },
  { code: 'talk', label: 'Sẵn sàng trò chuyện sâu' },
  { code: 'chill', label: 'Nhẹ nhàng, nghe nhạc chill' },
  { code: 'walk', label: 'Thích dạo phố tối nay' },
] as const;

export default function PersonalizationScreen({
  api,
  initialTab = 'mbti',
  onBack,
  onSaved,
}: {
  api: Api;
  initialTab?: Tab;
  onBack?: () => void;
  onSaved?: () => void;
}) {
  const p = React.useContext(Palette);
  const task = useTask();
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [quiz, setQuiz] = useState<MbtiQuizResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B'>>({});
  const [quizIndex, setQuizIndex] = useState(0);
  const [takingQuiz, setTakingQuiz] = useState(false);
  const [personality, setPersonality] = useState<PersonalityProfile | null>(
    null,
  );

  const [musicStatus, setMusicStatus] = useState<MusicStatusResponse | null>(
    null,
  );
  const [musicConsent, setMusicConsent] = useState(false);
  const [artistsText, setArtistsText] = useState('');
  const [genresText, setGenresText] = useState('');
  const [spotifyQuery, setSpotifyQuery] = useState('');
  const [spotifyResults, setSpotifyResults] = useState<SpotifyArtistItem[]>([]);
  const [itunesQuery, setItunesQuery] = useState('');
  const [itunesResults, setItunesResults] = useState<ItunesTrackItem[]>([]);
  const [selectedItunesTracks, setSelectedItunesTracks] = useState<
    ItunesTrackItem[]
  >([]);

  const [likeGate, setLikeGate] = useState<LikeGateOwn | null>(null);
  const [gateQuestion, setGateQuestion] = useState('');
  const [gateAnswer, setGateAnswer] = useState('');

  const [mood, setMood] = useState<MoodStatus | null>(null);
  const [selectedMoodCode, setSelectedMoodCode] = useState<string>('coffee');
  const [moodLabel, setMoodLabel] = useState<string>(MOOD_PRESETS[0].label);

  const loadAll = useCallback(async () => {
    const [profileRes, quizData, musicData, gateData] = await Promise.all([
      getOwnProfile(api),
      getMbtiQuiz(api).catch(() => null),
      getMusicStatus(api).catch(() => null),
      getLikeGate(api).catch(() => null),
    ]);
    setPersonality(profileRes.data.personality ?? null);
    setMood(profileRes.data.mood ?? null);
    setQuiz(quizData);
    setMusicStatus(musicData);
    if (musicData?.music) {
      setArtistsText(musicData.music.artists.join(', '));
      setGenresText(musicData.music.genres.join(', '));
      setSelectedItunesTracks(musicData.music.tracks ?? []);
    }
    setLikeGate(gateData);
    if (gateData) {
      setGateQuestion(gateData.question);
      setGateAnswer(gateData.answer);
    }
  }, [api]);

  useEffect(() => {
    void task.run(loadAll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAll]);

  const currentQuestion = quiz?.questions[quizIndex];
  const answeredCount = Object.keys(answers).length;

  const handleSubmitQuiz = () =>
    task.run(async () => {
      if (!quiz) {
        return;
      }
      const list = quiz.questions.map(q => ({
        questionId: q.id,
        choice: answers[q.id] ?? 'A',
      }));
      const result = await submitMbtiQuiz(api, list, true);
      setPersonality(result);
      setTakingQuiz(false);
      onSaved?.();
      task.setNotice(`Đã lưu kết quả tính cách: ${result.type}`);
    });

  const handleToggleVisibility = () =>
    task.run(async () => {
      if (!personality) {
        return;
      }
      const next = await setMbtiVisibility(api, !personality.visible);
      setPersonality(next);
      onSaved?.();
      task.setNotice(
        next.visible
          ? 'Đã bật hiển thị mã tính cách trên hồ sơ.'
          : 'Đã ẩn mã tính cách khỏi hồ sơ công khai.',
      );
    });

  const handleDeleteMbti = () =>
    task.run(async () => {
      await deleteMbtiResult(api);
      setPersonality(null);
      setAnswers({});
      setQuizIndex(0);
      onSaved?.();
      task.setNotice('Đã xóa kết quả trắc nghiệm tính cách.');
    });

  const handleSaveMusic = () =>
    task.run(async () => {
      if (!musicConsent) {
        return;
      }
      const artists = artistsText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const genres = genresText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const saved = await saveMusicTaste(
        api,
        artists,
        genres,
        selectedItunesTracks.length ? 'itunes' : 'manual',
        selectedItunesTracks.length ? selectedItunesTracks : undefined,
      );
      setMusicStatus(prev => (prev ? { ...prev, music: saved } : prev));
      onSaved?.();
      task.setNotice('Đã lưu gu âm nhạc vào hồ sơ.');
    });

  const handleDeleteMusic = () =>
    task.run(async () => {
      await deleteMusicTaste(api);
      setArtistsText('');
      setGenresText('');
      setMusicStatus(prev => (prev ? { ...prev, music: null } : prev));
      onSaved?.();
      task.setNotice('Đã gỡ thẻ gu âm nhạc.');
    });

  const handleSaveGate = () =>
    task.run(async () => {
      const saved = await saveLikeGate(api, gateQuestion, gateAnswer);
      setLikeGate(saved);
      onSaved?.();
      task.setNotice('Đã lưu câu hỏi trước khi thích.');
    });

  const handleDeleteGate = () =>
    task.run(async () => {
      await deleteLikeGate(api);
      setLikeGate(null);
      setGateQuestion('');
      setGateAnswer('');
      onSaved?.();
      task.setNotice('Đã tắt câu hỏi điều kiện trước khi thích.');
    });

  const handleSaveMood = () =>
    task.run(async () => {
      const saved = await saveMood(api, selectedMoodCode, moodLabel, 24);
      setMood(saved);
      onSaved?.();
      task.setNotice('Đã cập nhật tâm trạng hôm nay (tự ẩn sau 24 giờ).');
    });

  const handleDeleteMood = () =>
    task.run(async () => {
      await deleteMood(api);
      setMood(null);
      onSaved?.();
      task.setNotice('Đã gỡ nhãn tâm trạng.');
    });

  return (
    <Page>
      <View style={styles.header}>
        {onBack && <Button compact label="Quay lại" onPress={onBack} />}
        <Title>Cá nhân hóa hồ sơ</Title>
        <Label muted>
          Trắc nghiệm MBTI, gu âm nhạc, câu hỏi trước khi thích và tâm trạng hôm
          nay.
        </Label>
      </View>

      <View style={styles.tabRow}>
        <Button
          compact
          pill
          primary={tab === 'mbti'}
          secondary={tab !== 'mbti'}
          label="MBTI"
          onPress={() => setTab('mbti')}
        />
        <Button
          compact
          pill
          primary={tab === 'music'}
          secondary={tab !== 'music'}
          label="Âm nhạc"
          onPress={() => setTab('music')}
        />
        <Button
          compact
          pill
          primary={tab === 'gate'}
          secondary={tab !== 'gate'}
          label="Câu hỏi"
          onPress={() => setTab('gate')}
        />
        <Button
          compact
          pill
          primary={tab === 'mood'}
          secondary={tab !== 'mood'}
          label="Tâm trạng"
          onPress={() => setTab('mood')}
        />
      </View>

      <Feedback task={task} />

      {tab === 'mbti' && (
        <Panel style={styles.card}>
          <SectionHeader
            title="Trắc nghiệm tính cách MBTI"
            subtitle="28 câu hỏi (4 nhóm E/I · S/N · T/F · J/P) · tham khảo giao tiếp"
          />
          {personality && !takingQuiz ? (
            <View style={styles.block}>
              <View style={styles.rowBetween}>
                <Text style={[styles.bigCode, { color: p.accent }]}>
                  {personality.type}
                </Text>
                <Chip
                  label={personality.visible ? 'Đang hiển thị' : 'Đang ẩn'}
                  selected={personality.visible}
                />
              </View>
              {!!personality.title && (
                <Text style={[styles.cardTitle, { color: p.ink }]}>
                  {personality.title}
                </Text>
              )}
              <Label>{personality.summary}</Label>
              {!!personality.description && (
                <Label muted>{personality.description}</Label>
              )}
              {personality.traits && personality.traits.length > 0 && (
                <View style={styles.rowActions}>
                  {personality.traits.map(trait => (
                    <Chip key={trait} label={trait} />
                  ))}
                </View>
              )}
              <View style={styles.rowActions}>
                <Button
                  compact
                  pill
                  secondary
                  label={personality.visible ? 'Ẩn khỏi hồ sơ' : 'Hiện trên hồ sơ'}
                  disabled={task.busy}
                  onPress={handleToggleVisibility}
                />
                <Button
                  compact
                  pill
                  secondary
                  label="Làm lại"
                  onPress={() => {
                    setQuizIndex(0);
                    setTakingQuiz(true);
                  }}
                />
                <Button
                  compact
                  pill
                  secondary
                  label="Xóa kết quả"
                  disabled={task.busy}
                  onPress={handleDeleteMbti}
                />
              </View>
            </View>
          ) : !takingQuiz ? (
            <View style={styles.block}>
              <Label muted>
                {quiz?.disclaimer ??
                  'Trả lời 28 câu hỏi ngắn để gắn mã tính cách lên hồ sơ.'}
              </Label>
              <Button
                pill
                primary
                label={`Bắt đầu trắc nghiệm (${quiz?.questions.length ?? 28} câu)`}
                disabled={!quiz || task.busy}
                onPress={() => setTakingQuiz(true)}
              />
            </View>
          ) : currentQuestion ? (
            <View style={styles.block}>
              <Label muted>
                Câu {quizIndex + 1}/{quiz?.questions.length ?? 28} (Đã trả lời:{' '}
                {answeredCount}/{quiz?.questions.length ?? 28})
              </Label>
              <Text style={[styles.cardTitle, { color: p.ink }]}>
                {currentQuestion.prompt}
              </Text>
              <Button
                pill
                primary={answers[currentQuestion.id] === 'A'}
                secondary={answers[currentQuestion.id] !== 'A'}
                label={currentQuestion.optionA}
                onPress={() => {
                  setAnswers(prev => ({ ...prev, [currentQuestion.id]: 'A' }));
                  if (quiz && quizIndex < quiz.questions.length - 1) {
                    setQuizIndex(i => i + 1);
                  }
                }}
              />
              <Button
                pill
                primary={answers[currentQuestion.id] === 'B'}
                secondary={answers[currentQuestion.id] !== 'B'}
                label={currentQuestion.optionB}
                onPress={() => {
                  setAnswers(prev => ({ ...prev, [currentQuestion.id]: 'B' }));
                  if (quiz && quizIndex < quiz.questions.length - 1) {
                    setQuizIndex(i => i + 1);
                  }
                }}
              />
              <View style={styles.rowActions}>
                <Button
                  compact
                  label="Câu trước"
                  disabled={quizIndex === 0}
                  onPress={() => setQuizIndex(i => Math.max(0, i - 1))}
                />
                <Button
                  compact
                  label="Hủy"
                  onPress={() => setTakingQuiz(false)}
                />
                {quiz && answeredCount === quiz.questions.length && (
                  <Button
                    compact
                    pill
                    primary
                    label="Xem kết quả"
                    disabled={task.busy}
                    onPress={handleSubmitQuiz}
                  />
                )}
              </View>
            </View>
          ) : null}
        </Panel>
      )}

      {tab === 'music' && (
        <Panel style={styles.card}>
          <SectionHeader
            title="Gu âm nhạc của bạn"
            subtitle="Nhập nghệ sĩ và thể loại yêu thích"
          />
          {musicStatus && (
            <View style={styles.block}>
              {musicStatus.oauthProviders.itunes && (
                <Label muted>
                  • iTunes: {musicStatus.oauthProviders.itunes.reason}
                </Label>
              )}
              <Label muted>
                • Spotify: {musicStatus.oauthProviders.spotify.reason}
              </Label>
              <Label muted>
                • Apple Music: {musicStatus.oauthProviders.appleMusic.reason}
              </Label>
            </View>
          )}
          <View style={styles.block}>
            <Field
              label="Tìm bài hát / nghệ sĩ trên iTunes (miễn phí)"
              value={itunesQuery}
              editable={!task.busy}
              onChangeText={setItunesQuery}
            />
            <View style={styles.rowActions}>
              <Button
                compact
                pill
                primary
                label="Tìm trên iTunes"
                disabled={task.busy || !itunesQuery.trim()}
                onPress={() =>
                  task.run(async () => {
                    const res = await searchItunesTracks(
                      api,
                      itunesQuery.trim(),
                    );
                    setItunesResults(res.items);
                  })
                }
              />
            </View>
            {itunesResults.length > 0 && (
              <View style={styles.rowActions}>
                {itunesResults.slice(0, 6).map(track => {
                  const picked = selectedItunesTracks.some(
                    t => t.id === track.id,
                  );
                  return (
                    <Button
                      key={track.id}
                      compact
                      pill
                      primary={picked}
                      secondary={!picked}
                      label={`${picked ? '✓ ' : '+ '}${track.trackName} — ${track.artistName}`}
                      onPress={() => {
                        setSelectedItunesTracks(prev =>
                          prev.some(t => t.id === track.id)
                            ? prev.filter(t => t.id !== track.id)
                            : [...prev.slice(0, 4), track],
                        );
                        const curArtists = artistsText
                          .split(',')
                          .map(s => s.trim())
                          .filter(Boolean);
                        if (!curArtists.includes(track.artistName)) {
                          setArtistsText(
                            [...curArtists, track.artistName].join(', '),
                          );
                        }
                        if (track.genre) {
                          const curGenres = genresText
                            .split(',')
                            .map(s => s.trim())
                            .filter(Boolean);
                          if (!curGenres.includes(track.genre)) {
                            setGenresText(
                              [...curGenres, track.genre].join(', '),
                            );
                          }
                        }
                      }}
                    />
                  );
                })}
              </View>
            )}
          </View>
          {musicStatus?.oauthProviders.spotify.mode !== 'unavailable' && (
            <View style={styles.block}>
              <Field
                label="Tìm nghệ sĩ trên Spotify"
                value={spotifyQuery}
                editable={!task.busy}
                onChangeText={setSpotifyQuery}
              />
              <View style={styles.rowActions}>
                <Button
                  compact
                  pill
                  secondary
                  label="Tìm trên Spotify"
                  disabled={task.busy || !spotifyQuery.trim()}
                  onPress={() =>
                    task.run(async () => {
                      const res = await searchSpotifyArtists(
                        api,
                        spotifyQuery.trim(),
                      );
                      setSpotifyResults(res.items);
                    })
                  }
                />
                {musicStatus?.oauthProviders.spotify.mode === 'demo' && (
                  <Button
                    compact
                    pill
                    secondary
                    label="Nhập nhanh Spotify (Demo)"
                    disabled={task.busy || !musicConsent}
                    onPress={() =>
                      task.run(async () => {
                        const imported = await importDemoSpotify(api);
                        setArtistsText(imported.artists.join(', '));
                        setGenresText(imported.genres.join(', '));
                        setMusicStatus(prev =>
                          prev ? { ...prev, music: imported } : prev,
                        );
                        onSaved?.();
                        task.setNotice(
                          'Đã nhập gu nhạc từ danh sách Spotify mẫu.',
                        );
                      })
                    }
                  />
                )}
              </View>
              {spotifyResults.length > 0 && (
                <View style={styles.rowActions}>
                  {spotifyResults.map(artist => (
                    <Button
                      key={artist.id}
                      compact
                      pill
                      secondary
                      label={`+ ${artist.name}`}
                      onPress={() => {
                        const currentArtists = artistsText
                          .split(',')
                          .map(s => s.trim())
                          .filter(Boolean);
                        if (!currentArtists.includes(artist.name)) {
                          setArtistsText(
                            [...currentArtists, artist.name].join(', '),
                          );
                        }
                        const currentGenres = genresText
                          .split(',')
                          .map(s => s.trim())
                          .filter(Boolean);
                        const mergedGenres = [
                          ...new Set([...currentGenres, ...artist.genres]),
                        ];
                        setGenresText(mergedGenres.join(', '));
                      }}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
          <Field
            label="Nghệ sĩ yêu thích (cách nhau bởi dấu phẩy)"
            value={artistsText}
            editable={!task.busy}
            onChangeText={setArtistsText}
          />
          <Field
            label="Thể loại nhạc (cách nhau bởi dấu phẩy)"
            value={genresText}
            editable={!task.busy}
            onChangeText={setGenresText}
          />
          <Checkbox
            label="Tôi đồng ý hiển thị thẻ gu âm nhạc này trên hồ sơ công khai"
            checked={musicConsent}
            disabled={task.busy}
            onChange={() => setMusicConsent(v => !v)}
          />
          <View style={styles.rowActions}>
            <Button
              pill
              primary
              label="Lưu gu âm nhạc"
              disabled={
                task.busy ||
                !musicConsent ||
                (!artistsText.trim() && !genresText.trim())
              }
              onPress={handleSaveMusic}
            />
            {musicStatus?.music && (
              <Button
                compact
                pill
                secondary
                label="Gỡ thẻ nhạc"
                disabled={task.busy}
                onPress={handleDeleteMusic}
              />
            )}
          </View>
        </Panel>
      )}

      {tab === 'gate' && (
        <Panel style={styles.card}>
          <SectionHeader
            title="Câu hỏi trước khi thích"
            subtitle="Người khác cần trả lời đúng câu hỏi này trước khi Thích bạn"
          />
          <Field
            label="Câu hỏi của bạn"
            value={gateQuestion}
            editable={!task.busy}
            onChangeText={setGateQuestion}
          />
          <Field
            label="Đáp án đúng (không hiển thị công khai)"
            value={gateAnswer}
            editable={!task.busy}
            onChangeText={setGateAnswer}
          />
          <View style={styles.rowActions}>
            <Button
              pill
              primary
              label="Lưu câu hỏi"
              disabled={task.busy || !gateQuestion.trim() || !gateAnswer.trim()}
              onPress={handleSaveGate}
            />
            {likeGate && (
              <Button
                compact
                pill
                secondary
                label="Tắt câu hỏi"
                disabled={task.busy}
                onPress={handleDeleteGate}
              />
            )}
          </View>
        </Panel>
      )}

      {tab === 'mood' && (
        <Panel style={styles.card}>
          <SectionHeader
            title="Tâm trạng hôm nay"
            subtitle="Tự động ẩn sau 24 giờ trên máy chủ"
          />
          {mood && (
            <View style={styles.block}>
              <Chip label={`Đang bật: ${mood.label}`} selected />
              <Label muted>
                Hết hạn lúc: {new Date(mood.expiresAt).toLocaleString('vi-VN')}
              </Label>
            </View>
          )}
          <Choice
            label="Chọn nhanh tâm trạng"
            value={selectedMoodCode}
            disabled={task.busy}
            options={MOOD_PRESETS.map(m => [m.code, m.label])}
            onChange={code => {
              setSelectedMoodCode(code);
              const found = MOOD_PRESETS.find(m => m.code === code);
              if (found) {
                setMoodLabel(found.label);
              }
            }}
          />
          <Field
            label="Hoặc tự nhập nhãn tâm trạng"
            value={moodLabel}
            editable={!task.busy}
            onChangeText={setMoodLabel}
          />
          <View style={styles.rowActions}>
            <Button
              pill
              primary
              label="Cập nhật tâm trạng (24h)"
              disabled={task.busy || !moodLabel.trim()}
              onPress={handleSaveMood}
            />
            {mood && (
              <Button
                compact
                pill
                secondary
                label="Gỡ tâm trạng"
                disabled={task.busy}
                onPress={handleDeleteMood}
              />
            )}
          </View>
        </Panel>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { gap: 8 },
  tabRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  card: { padding: 18, borderRadius: 22, gap: 12 },
  cardTitle: { fontFamily: fonts.strong, fontSize: 15 },
  bigCode: { fontFamily: fonts.display, fontSize: 28 },
  block: { gap: 10 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});

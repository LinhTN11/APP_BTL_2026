import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import {
  DatesScreen,
  FeatureDetail,
  FeatureDirectory,
} from '../../features/catalog/FeatureScreens';
import type {
  ScreenId,
  WorkspaceDestination,
} from '../../features/catalog/screenCatalog';
import { getPracticeSessions } from '../../features/ai/aiApi';
import AiPracticeScreen from '../../features/ai/screens/AiPracticeScreen';
import Chat from '../../features/chat/Chat';
import Discover from '../../features/discovery/Discover';
import Matches from '../../features/matches/Matches';
import PersonalizationScreen from '../../features/personalization/screens/PersonalizationScreen';
import PremiumScreen from '../../features/premium/screens/PremiumScreen';
import MyProfile from '../../features/profile/MyProfile';
import { ProfilePreviewModal } from '../../features/profile/components/ProfilePreviewModal';
import { getPublicProfile } from '../../features/profile/profileApi';
import Safety, { SafetyActions } from '../../features/safety/Safety';
import {
  Api,
  type AiPracticeSession,
  type Match,
  type Profile,
} from '../../shared/api';
import SceneTransition, {
  ArrivalGreeting,
} from '../../shared/brand/SceneTransition';
import GlassTabs, { type WorkspaceScreen } from '../../shared/navigation/GlassTabs';
import type { SavedSession } from '../../shared/services/session';
import {
  Feedback,
  Label,
  confirmAction,
  s,
  useTask,
} from '../../shared/ui';
import { useRealtimeMatches } from '../hooks/useRealtimeMatches';
import { MatchCelebrationModal } from './MatchCelebrationModal';

type Screen =
  | WorkspaceScreen
  | 'safety'
  | 'features'
  | 'feature-detail'
  | 'premium'
  | 'ai-practice'
  | 'personalization';

function isWorkspaceScreen(screen: Screen): screen is WorkspaceScreen {
  return (
    screen === 'discover' ||
    screen === 'matches' ||
    screen === 'dates' ||
    screen === 'profile'
  );
}

export function Workspace({
  saved,
  welcome,
  expire,
  logout,
}: {
  saved: SavedSession;
  welcome: boolean;
  expire: () => void;
  logout: () => Promise<void>;
}) {
  const api = useMemo(
    () => new Api(saved.baseUrl, saved.session.token, expire),
    [saved, expire],
  );
  const userId = saved.session.user.id;
  const [screen, setScreen] = useState<Screen>('discover');
  const [returnTab, setReturnTab] = useState<WorkspaceScreen>('profile');
  const [personalizationTab, setPersonalizationTab] = useState<
    'mbti' | 'music' | 'gate' | 'mood'
  >('mbti');
  const [featureId, setFeatureId] = useState<ScreenId>('S01');
  const [featureOrigin, setFeatureOrigin] = useState<'features' | 'dates'>(
    'features',
  );
  const [active, setActive] = useState<Match | null>(null);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [viewingProfile, setViewingProfile] = useState<Profile | null>(null);
  const [viewingProfileLoading, setViewingProfileLoading] = useState(false);
  const [discoverDetailOpen, setDiscoverDetailOpen] = useState(false);
  const [practiceSessions, setPracticeSessions] = useState<AiPracticeSession[]>(
    [],
  );
  const [activePracticeSession, setActivePracticeSession] =
    useState<AiPracticeSession | null>(null);
  const profileDirty = useRef(false);
  const [version, setVersion] = useState(0);
  const task = useTask();

  const refreshPracticeSessions = useCallback(() => {
    void getPracticeSessions(api)
      .then(setPracticeSessions)
      .catch(() => {});
  }, [api]);

  useEffect(() => {
    refreshPracticeSessions();
  }, [refreshPracticeSessions]);

  const clearActive = useCallback(() => {
    setViewingProfileId(null);
    setActive(null);
    setScreen('matches');
  }, []);

  const realtime = useRealtimeMatches({
    api,
    saved,
    task,
    active,
    onClearActive: clearActive,
  });

  const profileSaved = useCallback((_profile?: Profile) => {
    setVersion(value => value + 1);
  }, []);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (realtime.celebratedMatch) {
        realtime.setCelebratedMatch(null);
        return true;
      }
      if (viewingProfileId) {
        setViewingProfileId(null);
        return true;
      }
      if (active) {
        setActive(null);
        return true;
      }
      if (screen === 'feature-detail') {
        setScreen(featureOrigin);
        return true;
      }
      if (
        screen === 'features' ||
        screen === 'safety' ||
        screen === 'premium' ||
        screen === 'ai-practice' ||
        screen === 'personalization'
      ) {
        setScreen(returnTab);
        return true;
      }
      if (screen === 'profile' && profileDirty.current) {
        confirmAction(
          'Bỏ thay đổi hồ sơ?',
          'Biểu mẫu chưa lưu sẽ bị bỏ.',
          () => {
            profileDirty.current = false;
            setScreen('discover');
          },
        );
        return true;
      }
      if (screen !== 'discover') {
        setScreen('discover');
        return true;
      }
      return false;
    });
    return () => back.remove();
  }, [screen, active, viewingProfileId, realtime, featureOrigin, returnTab]);

  const changeScreen = (next: Screen) => {
    const commit = () => {
      if (isWorkspaceScreen(screen) && !isWorkspaceScreen(next)) {
        setReturnTab(screen);
      }
      setScreen(next);
    };
    if (screen === 'profile' && profileDirty.current && next !== 'profile') {
      confirmAction('Bỏ thay đổi hồ sơ?', 'Biểu mẫu chưa lưu sẽ bị bỏ.', () => {
        profileDirty.current = false;
        commit();
      });
    } else {
      commit();
    }
  };

  const open = (match: Match) => {
    if (realtime.isEnded(match.id)) {
      return;
    }
    setActive(match);
    setScreen('matches');
  };

  const openFeature = (id: ScreenId, origin: 'features' | 'dates') => {
    setFeatureId(id);
    setFeatureOrigin(origin);
    setScreen('feature-detail');
  };

  const navigateFromFeature = (destination: WorkspaceDestination) => {
    changeScreen(destination);
  };

  const isRealtimeReady = realtime.socketState.startsWith('Đã kết nối');

  useEffect(() => {
    if (!viewingProfileId) {
      setViewingProfile(null);
      setViewingProfileLoading(false);
      return;
    }
    let alive = true;
    setViewingProfile(null);
    setViewingProfileLoading(true);
    void getPublicProfile(api, viewingProfileId)
      .then(res => {
        if (alive) {
          setViewingProfile(res.data);
        }
      })
      .catch(() => {
        if (alive) {
          setViewingProfileId(null);
        }
      })
      .finally(() => {
        if (alive) {
          setViewingProfileLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [api, viewingProfileId]);

  const showDiscover = !active && screen === 'discover';
  const showProfile = !active && screen === 'profile';
  const [profileMounted, setProfileMounted] = useState(showProfile);
  useEffect(() => {
    if (showProfile) {
      setProfileMounted(true);
    }
  }, [showProfile]);
  const isFullscreenDetail = showDiscover && discoverDetailOpen;

  return (
    <View style={s.root}>
      <Feedback task={task} />
      {screen === 'matches' && !active && !isRealtimeReady && (
        <View style={s.horizontalInset}>
          <Label muted>
            Đang kết nối lại. Bạn vẫn có thể tải tin nhắn mới.
          </Label>
        </View>
      )}
      <View style={showDiscover ? s.root : styles.hiddenTab}>
        <Discover
          active={showDiscover}
          onEditProfile={() => changeScreen('profile')}
          onOpenPremium={() => changeScreen('premium')}
          onDetailVisibilityChange={setDiscoverDetailOpen}
          key={version}
          api={api}
          onMatch={match => {
            void realtime.loadMatches();
            realtime.setCelebratedMatch(match);
          }}
        />
      </View>
      {(profileMounted || showProfile) && (
        <View style={showProfile ? s.root : styles.hiddenTab}>
          <MyProfile
            onDirty={value => {
              profileDirty.current = value;
            }}
            api={api}
            onSaved={profileSaved}
            onUnblocked={() => {
              void realtime.loadMatches();
            }}
            onLogout={() =>
              confirmAction(
                'Đăng xuất?',
                'Bạn có thể đăng nhập lại bằng email hoặc Google.',
                () => {
                  void logout();
                },
              )
            }
            onOpenFeatures={__DEV__ ? () => changeScreen('features') : undefined}
            onOpenSafety={() => changeScreen('safety')}
            onOpenPremium={() => changeScreen('premium')}
            onOpenAiPractice={() => changeScreen('ai-practice')}
            onOpenPersonalization={tab => {
              setPersonalizationTab(tab ?? 'mbti');
              changeScreen('personalization');
            }}
          />
        </View>
      )}
      {!showDiscover && !showProfile && (
        <SceneTransition
          sceneKey={active ? `chat:${active.id}` : screen}
          style={s.root}
        >
          {active ? (
            <Chat
              key={active.id}
              api={api}
              match={active}
              userId={userId}
              messages={realtime.chat.messages[active.id] ?? []}
              draft={realtime.chat.drafts[active.id] ?? ''}
              failed={realtime.chat.pending[active.id] ?? null}
              setFailed={value =>
                realtime.dispatch({
                  type: 'pending',
                  sessionKey: userId,
                  matchId: active.id,
                  value,
                })
              }
              setDraft={text =>
                realtime.dispatch({
                  type: 'draft',
                  sessionKey: userId,
                  matchId: active.id,
                  text,
                })
              }
              onMessages={messages => realtime.onMessages(active.id, messages)}
              onEnded={() => realtime.ended(active.id)}
              onBack={() => setActive(null)}
              onOpenProfile={targetUserId => setViewingProfileId(targetUserId)}
              peerTyping={Boolean(realtime.typingByMatch[active.id])}
              onTyping={typing => realtime.sendTyping(active.id, typing)}
            />
          ) : screen === 'matches' ? (
            <Matches
              api={api}
              userId={userId}
              matches={realtime.matches}
              messagesByMatch={realtime.chat.messages}
              loaded={realtime.matchesLoaded}
              error={realtime.matchesError}
              busy={task.busy}
              reload={() => {
                refreshPracticeSessions();
                void task.run(async () => {
                  await realtime.loadMatches();
                });
              }}
              open={open}
              practiceSessions={practiceSessions}
              onOpenPracticeSession={session => {
                setActivePracticeSession(session);
                changeScreen('ai-practice');
              }}
              onOpenAiPractice={() => {
                setActivePracticeSession(null);
                changeScreen('ai-practice');
              }}
            />
          ) : screen === 'dates' ? (
            <DatesScreen
              api={api}
              userId={userId}
              onOpenScreen={id => openFeature(id, 'dates')}
            />
          ) : screen === 'personalization' ? (
            <PersonalizationScreen
              api={api}
              initialTab={personalizationTab}
              onBack={() => changeScreen(returnTab)}
              onSaved={() => profileSaved()}
            />
          ) : screen === 'premium' ? (
            <PremiumScreen
              api={api}
              onBack={() => changeScreen(returnTab)}
              onMatch={match => {
                void realtime.loadMatches();
                realtime.setCelebratedMatch(match);
              }}
            />
          ) : screen === 'ai-practice' ? (
            <AiPracticeScreen
              api={api}
              initialSession={activePracticeSession}
              onSessionChange={setPracticeSessions}
              onBack={() => {
                setActivePracticeSession(null);
                changeScreen(returnTab);
              }}
            />
          ) : screen === 'features' ? (
            <FeatureDirectory
              onBack={() => changeScreen(returnTab)}
              onOpen={id => openFeature(id, 'features')}
            />
          ) : screen === 'feature-detail' ? (
            <FeatureDetail
              screenId={featureId}
              onBack={() => setScreen(featureOrigin)}
              onNavigate={navigateFromFeature}
              onOpenScreen={id => setFeatureId(id)}
            />
          ) : (
            <Safety api={api} onBack={() => changeScreen(returnTab)} />
          )}
        </SceneTransition>
      )}
      <ProfilePreviewModal
        visible={Boolean(viewingProfileId)}
        api={api}
        profile={viewingProfile}
        loading={viewingProfileLoading}
        initialExpanded
        headerTitle={viewingProfile?.displayName || 'Hồ sơ'}
        onClose={() => setViewingProfileId(null)}
        footerExtra={
          viewingProfile ? (
            <SafetyActions
              api={api}
              task={task}
              targetId={viewingProfile.userId}
              targetName={viewingProfile.displayName}
              matchId={active?.id}
              onEnded={() => {
                if (active) {
                  realtime.ended(active.id);
                }
                setViewingProfileId(null);
              }}
            />
          ) : undefined
        }
      />
      <MatchCelebrationModal
        match={realtime.celebratedMatch}
        onClose={() => realtime.setCelebratedMatch(null)}
        onSayHi={target => {
          realtime.setCelebratedMatch(null);
          open(target);
        }}
      />
      {welcome && <ArrivalGreeting name={saved.session.user.displayName} />}
      {!active && !isFullscreenDetail && isWorkspaceScreen(screen) && (
        <GlassTabs
          selected={screen}
          onSelect={changeScreen}
          matchCount={
            realtime.matches.filter(
              item => item.status === 'active' && Boolean(item.hasUnread),
            ).length
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenTab: {
    display: 'none',
  },
});

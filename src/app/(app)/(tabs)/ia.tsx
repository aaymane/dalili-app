import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowUp, ArrowUpLeft, SquarePen, UserRoundCog } from '@/components/icons';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DaliliOrb, type OrbState } from '@/components/brand/DaliliOrb';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { TAB_BAR_SPACE } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useContent } from '@/data/hooks';
import { AiConsentSheet } from '@/features/ai/components/AiConsentSheet';
import { AiSky } from '@/features/ai/components/AiSky';
import { AnswerText, AnswerTools, FeedbackSheet, RefusalOptions, RetryButton, SafetyNotes, SourcePills, StepActions } from '@/features/ai/components/ChatParts';
import { useAiConsent } from '@/features/ai/consent';
import { useSuggestions } from '@/features/ai/suggestions';
import { stopSpeaking } from '@/features/ai/speech';
import { useAssistant, type ChatMessage } from '@/features/ai/useAssistant';
import { displayName, useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, fonts, radius } from '@/theme/tokens';
import { enter, rise } from '@/theme/motion';

const GLACIER = '#A8C7FF';
/** L'encre posée sur le bouton blanc. */
const INK = '#0B3FD9';

function Bubble({
  m,
  onAsk,
  onRequest,
  onReport,
}: {
  m: ChatMessage;
  onAsk: (q: string) => void;
  onRequest: (id: string) => Promise<boolean>;
  onReport: (id: string) => void;
}) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  if (m.role === 'user') {
    return (
      <Animated.View entering={rise()} style={{ alignItems: 'flex-end' }}>
        <View style={styles.bubbleUser}>
          <Text variant="body" color={c.white}>
            {m.content}
          </Text>
        </View>
      </Animated.View>
    );
  }
  // En attente : c'est l'orbe, en haut, qui réfléchit. Pas de « … ».
  if (m.status === 'pending') return null;
  return (
    <Animated.View entering={FadeIn.duration(200)} style={{ gap: 10 }}>
      {m.status === 'error' ? (
        <View style={styles.error}>
          <Text variant="body" color={c.warningInk}>
            {m.content}
          </Text>
          {m.errorKind === 'auth' ? <Button label={t('ai.signIn')} size="md" full={false} onPress={() => router.push('/(auth)/login')} /> : null}
        </View>
      ) : (
        // La réponse se lit comme une page, pas comme une bulle : plus de largeur, moins de cadres.
        <View style={styles.answer}>
          <AnswerText text={m.content} />
        </View>
      )}
      {m.status === 'done' && m.fallback ? <RefusalOptions m={m} onRequest={() => onRequest(m.id)} /> : null}
      {m.status === 'done' && !m.fallback ? <SourcePills sources={m.sources ?? []} /> : null}
      {m.status === 'done' && !m.fallback && m.actions?.length ? <StepActions actions={m.actions} /> : null}
      {m.status === 'done' && !m.fallback && m.content ? <AnswerTools m={m} onReport={() => onReport(m.id)} /> : null}
      {m.status !== 'streaming' ? <SafetyNotes m={m} /> : null}
      {m.status === 'error' && m.retry ? <RetryButton onPress={() => onAsk(m.retry!)} /> : null}
    </Animated.View>
  );
}

/** Dalili IA : répond uniquement avec les guides dalili.study, et montre d'où vient chaque info. Toujours nuit. */
export default function DaliliIA() {
  return (
    <SchemeContext value="dark">
      <Assistant />
    </SchemeContext>
  );
}

function Assistant() {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const styles = useStyles();
  const params = useLocalSearchParams<{ q?: string }>();
  const insets = useSafeAreaInsets();
  const profile = useProfile((s) => s.profile);
  const { data: manifest } = useContent('manifest');
  const { messages, ask, request, report, reset, thinking, streaming, busy } = useAssistant();
  const [reporting, setReporting] = useState<string | null>(null);
  // On quitte le chat : la lecture à voix haute s'arrête.
  useFocusEffect(useCallback(() => stopSpeaking, []));
  const suggestions = useSuggestions();
  const t = useT();
  const [waiting, setWaiting] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [keys, setKeys] = useState(0);
  const list = useRef<ComponentRef<typeof FlatList<ChatMessage>>>(null);
  const lastQ = useRef<string | undefined>(undefined);

  // Si tu remontes pour relire, la conversation ne te ramène pas en bas de force.
  const follow = useRef(true);

  const send = (q: string) => {
    if (busy || !q.trim()) return;
    // Rien ne part vers l'IA avant l'accord ; la question attend, puis part toute seule.
    if (!useAiConsent.getState().accepted) return setWaiting(q);
    setText('');
    follow.current = true;
    void ask(q);
  };

  // Question reçue depuis un autre écran (?q=…), posée une seule fois.
  const onIncoming = useEffectEvent((q: string) => send(q));
  useEffect(() => {
    if (params.q && params.q !== lastQ.current) {
      lastQ.current = params.q;
      onIncoming(params.q);
    }
  }, [params.q]);

  // On suit la fin de la conversation pendant que les mots arrivent.
  const lastContent = messages[messages.length - 1]?.content.length ?? 0;
  // Les guides cités et les actions arrivent après le dernier mot : on les suit aussi, sinon ils restent sous le champ.
  const lastStatus = messages[messages.length - 1]?.status;
  useEffect(() => {
    if (!follow.current) return;
    const id = setTimeout(() => list.current?.scrollToEnd({ animated: true }), lastStatus === 'done' ? 260 : 60);
    return () => clearTimeout(id);
  }, [lastContent, lastStatus, messages.length]);
  const onRest = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    follow.current = e.contentSize.height - e.contentOffset.y - e.layoutMeasurement.height < 80;
  };

  const empty = messages.length === 0;
  // L'orbe tient sa place sans pousser les questions hors de l'écran (petits téléphones).
  const orb = Math.min(width * 0.56, height * 0.27);
  const last = messages[messages.length - 1];
  // L'orbe montre l'état réel de la conversation, rien d'autre.
  const state: OrbState = thinking ? 'think' : streaming ? 'answer' : text ? 'listen' : last?.status === 'error' ? 'error' : last ? 'success' : 'rest';
  // Il pulse à chaque frappe, puis toutes les ~40 lettres reçues (≈ 4 Hz au plus).
  const signal = streaming ? Math.floor(lastContent / 40) : keys;

  return (
    <View style={{ flex: 1, backgroundColor: aurora.abyss }}>
      <NightStatusBar />
      <AiSky busy={busy} home={empty} orbY={insets.top + 56 + orb * 0.5} waveY={height - TAB_BAR_SPACE - 64} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          {empty ? (
            <View />
          ) : (
            <Animated.View entering={FadeIn.duration(200)} style={styles.status}>
              <View style={{ margin: -6 }}>
                <DaliliOrb size={60} state={state} signal={signal} />
              </View>
              <View>
                <Text variant="smallStrong">{t('ai.name')}</Text>
                <Text variant="caption" color={c.subtle}>
                  {thinking ? t('ai.searching') : t('ai.basedOn', { count: manifest.counts.guides })}
                </Text>
              </View>
            </Animated.View>
          )}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {empty ? null : (
              <PressableScale onPress={reset} disabled={busy} style={[styles.headBtn, busy && { opacity: 0.4 }]} accessibilityLabel={t('ai.newChat')}>
                <SquarePen size={18} color={c.white} />
              </PressableScale>
            )}
            <PressableScale onPress={() => router.push('/(app)/profil-ia')} style={styles.headBtn} accessibilityLabel={t('ai.profileA11y')}>
              <UserRoundCog size={18} color={c.white} />
            </PressableScale>
          </View>
        </View>

        <FlatList
          ref={list}
          // Une bande libre au-dessus du champ : l'onde y passe, jamais sur le texte.
          style={{ marginBottom: empty ? 0 : 36 }}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 16, paddingBottom: 20, flexGrow: 1, justifyContent: empty ? 'space-between' : 'flex-start' }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={() => {
            follow.current = false;
          }}
          onScrollEndDrag={onRest}
          onMomentumScrollEnd={onRest}
          ListHeaderComponent={
            empty ? (
              <Animated.View entering={rise()} style={styles.hello}>
                <DaliliOrb size={orb} state={state} signal={signal} />
                <Text variant="body" color={GLACIER}>
                  {t('ai.greet', { name: displayName(profile) })}
                </Text>
                <Text variant="title" color={c.white} align="center" style={{ maxWidth: 330 }} accessibilityRole="header">
                  {t('ai.ask')}
                </Text>
                <Text variant="small" color="rgba(214,228,255,0.78)" align="center" style={{ maxWidth: 310, marginTop: 4 }}>
                  {t('ai.promise', { count: manifest.counts.guides })}
                </Text>
              </Animated.View>
            ) : undefined
          }
          renderItem={({ item }) => <Bubble m={item} onAsk={send} onRequest={request} onReport={setReporting} />}
          ListFooterComponent={
            empty ? (
              <View style={{ gap: 10, paddingTop: 20 }}>
                {suggestions.map((q, i) => (
                  <Animated.View key={q} entering={enter(2 + i)}>
                    <PressableScale scaleTo={0.97} onPress={() => send(q)} style={styles.suggestion} accessibilityRole="button" accessibilityHint={t('ai.send')}>
                      <Text variant="smallStrong" color={c.white} style={{ flex: 1 }}>
                        {q}
                      </Text>
                      <ArrowUpLeft size={16} color={GLACIER} strokeWidth={2.2} style={{ transform: [{ scaleX: -1 }] }} />
                    </PressableScale>
                  </Animated.View>
                ))}
              </View>
            ) : undefined
          }
        />

        <View style={[styles.inputBar, { marginBottom: TAB_BAR_SPACE - 14 }]}>
          {/* La lumière est coupée par une gélule à elle : les ombres du champ, elles, doivent pouvoir dépasser. */}
          <View pointerEvents="none" style={styles.inputLight}>
            <LinearGradient colors={['rgba(10,40,130,0.72)', 'rgba(30,92,226,0.62)', 'rgba(150,198,255,0.55)']} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
          </View>
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              setKeys((k) => k + 1);
            }}
            placeholder={t('ai.placeholder')}
            placeholderTextColor="rgba(255,255,255,0.82)"
            style={styles.input}
            multiline
            maxLength={300}
            onSubmitEditing={() => send(text)}
            submitBehavior="blurAndSubmit"
            returnKeyType="send"
            accessibilityLabel={t('ai.inputA11y')}
          />
          <PressableScale onPress={() => send(text)} disabled={!text.trim() || busy} haptic={false} accessibilityLabel={t('ai.send')}>
            <View style={[styles.send, (!text.trim() || busy) && { opacity: 0.55 }]}>
              <ArrowUp size={21} color={INK} strokeWidth={2.8} />
            </View>
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
      <AiConsentSheet
        visible={waiting !== null}
        onClose={() => {
          // Elle revient dans le champ : on ne la perd pas.
          if (waiting) setText(waiting);
          setWaiting(null);
        }}
        onAccept={() => {
          useAiConsent.getState().setAccepted(true);
          const q = waiting;
          setWaiting(null);
          if (q) send(q);
        }}
      />
      <FeedbackSheet visible={reporting !== null} onClose={() => setReporting(null)} onSend={(reason, comment) => report(reporting ?? '', reason, comment)} />
    </View>
  );
}

const GLASS = { backgroundColor: 'rgba(120,165,255,0.12)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.26)' } as const;

const useStyles = makeStyles(({ c }) => ({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 6 },
  hello: { alignItems: 'center', gap: 6, marginTop: -10 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, ...GLASS, paddingStart: 4, paddingEnd: 16, minHeight: 48, borderRadius: 999 },
  headBtn: { width: 44, height: 44, borderRadius: 22, ...GLASS, alignItems: 'center', justifyContent: 'center' },
  answer: { paddingEnd: 8 },
  error: { gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: c.warningSoft, alignItems: 'flex-start' },
  bubbleUser: { maxWidth: '82%', borderRadius: 22, borderBottomEndRadius: 6, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#245BFF', boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.35), 0px 8px 24px rgba(36,91,255,0.35)' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18, minHeight: 50, borderRadius: 25, ...GLASS, boxShadow: 'inset 0px 1px 0px rgba(200,222,255,0.22)' },
  // Le champ : une gélule de verre posée sur la lumière qui monte.
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, paddingStart: 22, paddingEnd: 7, minHeight: 60, borderRadius: 30, borderWidth: 1, borderColor: 'rgba(190,215,255,0.55)', boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.35), 0px 12px 34px rgba(6,24,96,0.45)' },
  inputLight: { ...StyleSheet.absoluteFill, borderRadius: 29, overflow: 'hidden' },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: c.white, maxHeight: 110, paddingVertical: 12, outlineStyle: 'none' } as any,
  send: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', boxShadow: '0px 4px 12px rgba(4,16,70,0.35), inset 0px -3px 5px rgba(120,160,240,0.45)' },
}));

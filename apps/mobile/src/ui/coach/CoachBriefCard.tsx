import type { CoachBrief, CoachBriefItem } from '@flex/fitness-engine';
import { Image, StyleSheet, Text, View } from 'react-native';
import { FLEX_IDENTITY } from '@/src/brand';
import { FillSvg } from '@/src/ui/FillSvg';
import { PressScale } from '@/src/ui/motion';
import { readableWeekKeys } from '@/src/data/dates';
import { photos } from '@/src/ui/photos';
import { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/src/ui/theme';

const AVATAR = 52;

export function CoachPortrait({ ring }: { ring: boolean }) {
  const theme = useTheme();
  const outer = ring ? AVATAR + 8 : AVATAR;
  return (
    <View
      style={{
        width: outer,
        height: outer,
        borderRadius: outer / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: ring ? 'rgba(199,255,50,0.16)' : 'transparent',
      }}
    >
      <View
        style={{
          width: AVATAR,
          height: AVATAR,
          borderRadius: AVATAR / 2,
          overflow: 'hidden',
          borderWidth: ring ? 2 : 1.5,
          borderColor: ring ? theme.primary : 'rgba(199,255,50,0.35)',
          backgroundColor: '#111',
        }}
      >
        <Image
          source={photos.coach_hero}
          style={{ width: AVATAR, height: AVATAR }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
    </View>
  );
}

const INK = '#F5F7F6';
const SOFT = 'rgba(245,247,246,0.62)';
const LIME = '#C7FF32';
const HAIR = 'rgba(255,255,255,0.08)';

function kindMeta(kind: CoachBriefItem['kind']) {
  if (kind === 'wrong') return { label: 'Fix', accent: '#FFC277' };
  if (kind === 'important') return { label: 'Focus', accent: LIME };
  return { label: 'On track', accent: 'rgba(245,247,246,0.7)' };
}

function BriefRow({
  item,
  first,
  onPress,
}: {
  item: CoachBriefItem;
  first: boolean;
  onPress?: (item: CoachBriefItem) => void;
}) {
  const meta = kindMeta(item.kind);
  const interactive = Boolean(item.action && onPress);
  const body = (
    <>
      <View style={[styles.rowDot, { backgroundColor: meta.accent }]} />
      <View style={styles.rowBody}>
        <Text style={[styles.rowTag, { color: meta.accent }]}>{meta.label}</Text>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.rowDetail} numberOfLines={2}>
          {readableWeekKeys(item.detail)}
        </Text>
      </View>
      {interactive ? <Text style={styles.rowChevron}>›</Text> : null}
    </>
  );
  const rowStyle = [styles.row, !first && styles.rowRule];
  if (!interactive) return <View style={rowStyle}>{body}</View>;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityHint={`Opens ${item.action?.title ?? item.title}`}
      onPress={() => onPress?.(item)}
      style={rowStyle}
    >
      {body}
    </PressScale>
  );
}

export function CoachBriefCard({
  brief,
  inChat = false,
  onOpenAction,
  onOpenItem,
}: {
  brief: CoachBrief;
  /** The chat already has the coach's photo and name at the top. */
  inChat?: boolean;
  onOpenAction?: () => void;
  onOpenItem?: (item: CoachBriefItem) => void;
}) {
  const focusItems = [...brief.wrong.slice(0, 2), ...brief.important.slice(0, 2)];
  const onTrack = brief.onTrack[0];
  const hasPressure = brief.wrong.length > 0;

  return (
    <View style={styles.card}>
      <FillSvg>
        <Defs>
          <RadialGradient id="briefGlow" cx="0.05" cy="0" rx="0.9" ry="0.7">
            <Stop offset="0" stopColor={LIME} stopOpacity={0.12} />
            <Stop offset="1" stopColor={LIME} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#briefGlow)" />
      </FillSvg>
      {inChat ? null : (
        <View style={styles.header}>
          <CoachPortrait ring={hasPressure || Boolean(brief.nextAction)} />
          <View style={styles.headerCopy}>
            <Text style={styles.kicker}>COACH BRIEF</Text>
            <Text style={styles.coachName}>{FLEX_IDENTITY.products.ai}</Text>
          </View>
        </View>
      )}

      <Text style={[styles.headline, inChat && styles.headlineFirst]}>{brief.headline}</Text>

      {focusItems.length ? (
        <View style={styles.list}>
          {focusItems.map((item, index) => (
            <BriefRow key={item.id} item={item} first={index === 0} onPress={onOpenItem} />
          ))}
        </View>
      ) : null}

      {onTrack ? (
        <View style={styles.onTrackRow}>
          <Text style={styles.onTrackCheck}>✓</Text>
          <Text style={styles.onTrackText} numberOfLines={2}>
            {onTrack.title}
          </Text>
        </View>
      ) : null}

      {brief.nextAction && onOpenAction ? (
        <PressScale accessibilityRole="button" onPress={onOpenAction} style={styles.cta}>
          <Text style={styles.ctaLabel} numberOfLines={1}>
            {brief.nextAction.title}
          </Text>
          <Text style={styles.ctaArrow}>›</Text>
        </PressScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 16,
    marginBottom: 18,
    overflow: 'hidden',
    backgroundColor: '#0E1314',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: HAIR,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0 },
  kicker: { color: LIME, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  coachName: { color: INK, marginTop: 2, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  headline: {
    color: INK,
    marginTop: 14,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -0.6,
  },
  headlineFirst: { marginTop: 0 },
  list: {
    marginTop: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: HAIR,
    paddingHorizontal: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: HAIR },
  rowDot: { width: 7, height: 7, borderRadius: 4, alignSelf: 'flex-start', marginTop: 5 },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTag: { fontSize: 10, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
  rowTitle: { color: INK, fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  rowDetail: { color: SOFT, fontSize: 12, lineHeight: 17 },
  rowChevron: { color: 'rgba(245,247,246,0.35)', fontSize: 20, fontWeight: '600' },
  onTrackRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  onTrackCheck: { color: LIME, fontSize: 12, fontWeight: '900' },
  onTrackText: { flex: 1, color: SOFT, fontSize: 12, lineHeight: 16 },
  cta: {
    marginTop: 14,
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LIME,
  },
  ctaLabel: { flex: 1, color: '#0A0D0E', fontSize: 15, fontWeight: '900', letterSpacing: -0.2 },
  ctaArrow: { color: '#0A0D0E', fontSize: 20, fontWeight: '900' },
});

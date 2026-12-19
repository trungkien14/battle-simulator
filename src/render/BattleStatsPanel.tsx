import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { summarizeTeam } from '../sim/battleStats';
import type { StatRow, TeamStats } from '../sim/battleStats';
import type { Team, Unit } from '../sim/types';

/**
 * Bảng thống kê cuối trận (hiện khi phase === 'ended'): phóng to đè lên banner kết quả,
 * gồm thanh so sánh tổng lực 2 đội (⚔ / 🛡 / ✚) và bảng xếp hạng chi tiết từng quân.
 * Chỉ ĐỌC dữ liệu từ `roster`, không đụng sim.
 */
interface Props {
  roster: readonly Unit[];
  winner: Team | -1 | null;
  /** Vị trí từ mép trên (px) và chiều cao/rộng tối đa của bảng (App tính theo kích thước màn hình). */
  top: number;
  maxHeight: number;
  maxWidth: number;
  nameOf: (defId: string) => string;
  renderPortrait: (defId: string, size: number) => React.ReactNode;
}

const TEAM_META: Record<Team, { label: string; color: string; bg: string; border: string }> = {
  0: { label: 'ĐỘI XANH', color: '#60a5fa', bg: 'rgba(37, 99, 235, 0.16)', border: 'rgba(59, 130, 246, 0.45)' },
  1: { label: 'ĐỘI ĐỎ', color: '#f87171', bg: 'rgba(220, 38, 38, 0.16)', border: 'rgba(239, 68, 68, 0.45)' },
};

const TOP_N = 10;
const fmt = (v: number) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`);
const pct = (f: number) => `${Math.round(f * 100)}%`;

/** Thanh so sánh trực quan 2 đội (Xanh vs Đỏ) cho từng chỉ số tổng. */
function CompareBar({
  icon,
  label,
  leftVal,
  rightVal,
  accent,
}: {
  icon: string;
  label: string;
  leftVal: number;
  rightVal: number;
  accent: string;
}) {
  const sum = leftVal + rightVal;
  const leftPct = sum > 0 ? Math.round((leftVal / sum) * 100) : 50;
  const rightPct = 100 - leftPct;
  return (
    <View style={st.cmpItem}>
      <View style={st.cmpHead}>
        <Text style={st.cmpLeftVal}>{fmt(leftVal)}</Text>
        <Text style={[st.cmpLabel, { color: accent }]}>
          {icon} {label}
        </Text>
        <Text style={st.cmpRightVal}>{fmt(rightVal)}</Text>
      </View>
      <View style={st.cmpTrack}>
        <View style={[st.cmpFillLeft, { width: `${leftPct}%` as `${number}%` }]} />
        <View style={[st.cmpFillRight, { width: `${rightPct}%` as `${number}%` }]} />
      </View>
    </View>
  );
}

/** Thanh chỉ số gọn trong thẻ quân (xếp ngang 3 cột để tên quân có đủ chỗ hiển thị). */
function StatBar({ icon, color, frac, value }: { icon: string; color: string; frac: number; value: number }) {
  const w = frac > 0 ? Math.max(4, Math.round(frac * 100)) : 0;
  return (
    <View style={st.barTrack}>
      <View style={[st.barFill, { width: `${w}%` as `${number}%`, backgroundColor: color }]} />
      <Text style={st.barText} numberOfLines={1}>
        {icon} {fmt(value)} · {pct(frac)}
      </Text>
    </View>
  );
}

function TeamColumn({
  stats,
  aliveCount,
  totalCount,
  nameOf,
  renderPortrait,
}: {
  stats: TeamStats;
  aliveCount: number;
  totalCount: number;
  nameOf: (defId: string) => string;
  renderPortrait: (defId: string, size: number) => React.ReactNode;
}) {
  const meta = TEAM_META[stats.team];
  const showHeal = stats.totalHealed > 0;
  return (
    <View style={st.col}>
      <View style={[st.colHeader, { backgroundColor: meta.bg, borderColor: meta.border }]}>
        <View style={st.colHeaderTop}>
          <Text style={[st.colTitle, { color: meta.color }]}>{meta.label}</Text>
          <Text style={st.aliveBadge}>
            Sống {aliveCount}/{totalCount}
          </Text>
        </View>
        {stats.mvp && (
          <Text style={st.mvpLine} numberOfLines={1}>
            👑 MVP: {nameOf(stats.mvp.unit.defId)} · {stats.mvp.score}đ
          </Text>
        )}
      </View>

      {stats.rows.slice(0, TOP_N).map((r: StatRow, idx: number) => {
        const isMvp = r === stats.mvp;
        return (
          <View
            key={r.unit.id}
            style={[
              st.card,
              isMvp && st.cardMvp,
              !r.unit.alive && st.cardDead,
            ]}
          >
            <View style={st.cardTop}>
              <Text style={[st.rank, isMvp && st.rankMvp]}>#{idx + 1}</Text>
              {renderPortrait(r.unit.defId, 26)}
              <Text style={st.name} numberOfLines={1}>
                {isMvp ? '👑 ' : ''}
                {nameOf(r.unit.defId)}
                {r.unit.alive ? '' : ' ✝'}
              </Text>
              <Text style={[st.killText, r.kills > 0 && st.killTextOn]}>☠ {r.kills}</Text>
              <Text style={[st.killText, r.assists > 0 && st.assistTextOn]}>🤝 {r.assists}</Text>
              <View style={[st.scoreBadge, isMvp && st.scoreBadgeMvp]}>
                <Text style={[st.scoreText, isMvp && st.scoreTextMvp]}>{r.score}đ</Text>
              </View>
            </View>
            <View style={st.barsRow}>
              <StatBar icon="⚔" color="#f97316" frac={r.dealtShare} value={r.dealt} />
              <StatBar icon="🛡" color="#38bdf8" frac={r.takenShare} value={r.taken} />
              {showHeal && <StatBar icon="✚" color="#4ade80" frac={r.healedShare} value={r.healed} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function BattleStatsPanel({ roster, winner, top, maxHeight, maxWidth, nameOf, renderPortrait }: Props) {
  const blue = summarizeTeam(roster, 0);
  const red = summarizeTeam(roster, 1);
  const blueAlive = blue.rows.filter((r) => r.unit.alive).length;
  const redAlive = red.rows.filter((r) => r.unit.alive).length;

  const winLabel = winner === 0 ? 'XANH THẮNG' : winner === 1 ? 'ĐỎ THẮNG' : 'HÒA';
  const winColor = winner === 0 ? '#60a5fa' : winner === 1 ? '#f87171' : '#f8fafc';
  const winBorder = winner === 0 ? 'rgba(59, 130, 246, 0.7)' : winner === 1 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(148, 163, 184, 0.6)';
  const winBg = winner === 0 ? 'rgba(37, 99, 235, 0.22)' : winner === 1 ? 'rgba(220, 38, 38, 0.22)' : 'rgba(100, 116, 139, 0.22)';

  return (
    <View pointerEvents="box-none" style={[st.wrap, { top }]}>
      <View style={[st.panel, { maxHeight, width: maxWidth }]}>
        {/* Tiêu đề + Huy hiệu kết quả trận đấu */}
        <View style={st.header}>
          <Text style={st.title}>THỐNG KÊ TRẬN ĐẤU</Text>
          <View style={[st.winPill, { borderColor: winBorder, backgroundColor: winBg }]}>
            <Text style={[st.winText, { color: winColor }]}>🏆 {winLabel}</Text>
          </View>
        </View>

        {/* Thanh so sánh tổng lực Xanh vs Đỏ */}
        <View style={st.compareRow}>
          <CompareBar icon="⚔" label="Sát thương" leftVal={blue.totalDealt} rightVal={red.totalDealt} accent="#fb923c" />
          <CompareBar icon="☠" label="Hạ gục" leftVal={blue.totalKills} rightVal={red.totalKills} accent="#facc15" />
          <CompareBar icon="🤝" label="Hỗ trợ" leftVal={blue.totalAssists} rightVal={red.totalAssists} accent="#c084fc" />
          <CompareBar icon="🛡" label="Chống chịu" leftVal={blue.totalTaken} rightVal={red.totalTaken} accent="#38bdf8" />
          {(blue.totalHealed > 0 || red.totalHealed > 0) && (
            <CompareBar icon="✚" label="Hồi máu" leftVal={blue.totalHealed} rightVal={red.totalHealed} accent="#4ade80" />
          )}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={st.scrollContent}>
          <View style={st.cols}>
            <TeamColumn
              stats={blue}
              aliveCount={blueAlive}
              totalCount={blue.rows.length}
              nameOf={nameOf}
              renderPortrait={renderPortrait}
            />
            <TeamColumn
              stats={red}
              aliveCount={redAlive}
              totalCount={red.rows.length}
              nameOf={nameOf}
              renderPortrait={renderPortrait}
            />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 30, elevation: 12 },
  panel: {
    backgroundColor: 'rgba(11, 18, 32, 0.94)',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.4)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: { color: '#facc15', fontWeight: '900', fontSize: 14, letterSpacing: 1.2 },
  winPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  winText: { fontWeight: '900', fontSize: 12.5, letterSpacing: 0.8 },
  compareRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(30, 41, 59, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  cmpItem: { flex: 1, gap: 3 },
  cmpHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cmpLeftVal: { color: '#93c5fd', fontSize: 10.5, fontWeight: '800' },
  cmpLabel: { fontSize: 10.5, fontWeight: '900' },
  cmpRightVal: { color: '#fca5a5', fontSize: 10.5, fontWeight: '800' },
  cmpTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
    backgroundColor: 'rgba(51, 65, 85, 0.7)',
  },
  cmpFillLeft: { backgroundColor: '#3b82f6', height: '100%' },
  cmpFillRight: { backgroundColor: '#ef4444', height: '100%' },
  scrollContent: { paddingBottom: 4 },
  cols: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  col: { flex: 1, gap: 5 },
  colHeader: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    gap: 2,
  },
  colHeaderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  colTitle: { fontWeight: '900', fontSize: 12, letterSpacing: 0.6 },
  aliveBadge: { color: '#cbd5e1', fontSize: 10.5, fontWeight: '700' },
  mvpLine: { color: '#fde047', fontWeight: '800', fontSize: 11 },
  card: {
    backgroundColor: 'rgba(30, 41, 59, 0.72)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    gap: 4,
  },
  cardMvp: {
    borderColor: 'rgba(250, 204, 21, 0.5)',
    backgroundColor: 'rgba(51, 45, 28, 0.55)',
  },
  cardDead: { opacity: 0.62 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rank: { color: '#94a3b8', fontSize: 10.5, fontWeight: '900', width: 20 },
  rankMvp: { color: '#facc15' },
  name: { color: '#f8fafc', fontWeight: '800', fontSize: 12, flex: 1 },
  scoreBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    backgroundColor: 'rgba(51, 65, 85, 0.9)',
  },
  scoreBadgeMvp: { backgroundColor: 'rgba(250, 204, 21, 0.2)' },
  scoreText: { color: '#e2e8f0', fontWeight: '900', fontSize: 10.5 },
  killText: { color: '#64748b', fontSize: 10.5, fontWeight: '800' },
  killTextOn: { color: '#facc15' },
  assistTextOn: { color: '#c084fc' },
  scoreTextMvp: { color: '#facc15' },
  barsRow: { flexDirection: 'row', gap: 5 },
  barTrack: {
    flex: 1,
    height: 16,
    borderRadius: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0, opacity: 0.78 },
  barText: { color: '#f8fafc', fontSize: 9.5, fontWeight: '800', paddingHorizontal: 4 },
});

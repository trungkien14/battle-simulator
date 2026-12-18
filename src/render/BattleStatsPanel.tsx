import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { summarizeTeam } from '../sim/battleStats';
import type { StatRow, TeamStats } from '../sim/battleStats';
import type { Team, Unit } from '../sim/types';

/**
 * Bảng thống kê cuối trận (hiện khi phase === 'ended'): mỗi đội một cột, mỗi quân một dòng với 3 thanh
 * ⚔ sát thương gây ra / 🛡 sát thương nhận / ✚ máu hồi. Độ dài thanh = phần trăm so với TỔNG CỦA ĐỘI quân đó
 * (vd Dio 60% tổng sát thương đội), chữ trên thanh = số tuyệt đối + phần trăm. Chỉ ĐỌC dữ liệu, không đụng sim.
 */
interface Props {
  roster: readonly Unit[];
  /** Vị trí từ mép trên (px) và chiều cao/rộng tối đa của bảng (App tính theo kích thước màn hình). */
  top: number;
  maxHeight: number;
  maxWidth: number;
  nameOf: (defId: string) => string;
  renderPortrait: (defId: string, size: number) => React.ReactNode;
}

const TEAM_META: Record<Team, { label: string; color: string }> = {
  0: { label: 'XANH', color: '#60a5fa' },
  1: { label: 'ĐỎ', color: '#f87171' },
};

const TOP_N = 10; // mỗi đội chỉ hiện 10 quân điểm cao nhất (quân đã sắp theo điểm trong summarizeTeam)
const fmt = (v: number) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`);
const pct = (f: number) => `${Math.round(f * 100)}%`;

function Bar({ icon, color, frac, value }: { icon: string; color: string; frac: number; value: number }) {
  const w = frac > 0 ? Math.max(3, Math.round(frac * 100)) : 0;
  return (
    <View style={st.barRow}>
      <View style={[st.iconChip, { backgroundColor: color }]}>
        <Text style={st.barIcon}>{icon}</Text>
      </View>
      <View style={st.track}>
        <View style={[st.fill, { width: `${w}%` as `${number}%`, backgroundColor: color }]} />
        <Text style={st.barText} numberOfLines={1}>
          {fmt(value)} · {pct(frac)}
        </Text>
      </View>
    </View>
  );
}

function TeamColumn({ stats, nameOf, renderPortrait }: { stats: TeamStats } & Pick<Props, 'nameOf' | 'renderPortrait'>) {
  const meta = TEAM_META[stats.team];
  const showHeal = stats.totalHealed > 0;
  return (
    <View style={st.col}>
      <Text style={[st.colTitle, { color: meta.color }]}>
        {meta.label} · ⚔ {fmt(stats.totalDealt)}  🛡 {fmt(stats.totalTaken)}
        {showHeal ? `  ✚ ${fmt(stats.totalHealed)}` : ''}
      </Text>
      {stats.mvp && (
        <Text style={st.mvpLine} numberOfLines={1}>
          👑 MVP: {nameOf(stats.mvp.unit.defId)} · {stats.mvp.score}đ
        </Text>
      )}
      {stats.rows.slice(0, TOP_N).map((r: StatRow) => (
        <View key={r.unit.id} style={[st.row, !r.unit.alive && { opacity: 0.6 }]}>
          <View style={st.who}>
            {renderPortrait(r.unit.defId, 22)}
            <Text style={st.name} numberOfLines={1}>
              {r === stats.mvp ? '👑 ' : ''}
              {nameOf(r.unit.defId)}
              {r.unit.alive ? '' : ' ✝'}
            </Text>
            <Text style={st.score}>{r.score}đ</Text>
          </View>
          <View style={st.bars}>
            <Bar icon="⚔" color="#f97316" frac={r.dealtShare} value={r.dealt} />
            <Bar icon="🛡" color="#38bdf8" frac={r.takenShare} value={r.taken} />
            {showHeal && <Bar icon="✚" color="#4ade80" frac={r.healedShare} value={r.healed} />}
          </View>
        </View>
      ))}
    </View>
  );
}

export function BattleStatsPanel({ roster, top, maxHeight, maxWidth, nameOf, renderPortrait }: Props) {
  const blue = summarizeTeam(roster, 0);
  const red = summarizeTeam(roster, 1);
  return (
    <View pointerEvents="box-none" style={[st.wrap, { top }]}>
      <View style={[st.panel, { maxHeight, width: maxWidth }]}>
        <Text style={st.title}>THỐNG KÊ TRẬN ĐẤU</Text>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={st.cols}>
            <TeamColumn stats={blue} nameOf={nameOf} renderPortrait={renderPortrait} />
            <TeamColumn stats={red} nameOf={nameOf} renderPortrait={renderPortrait} />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  panel: {
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  title: { color: '#facc15', fontWeight: '900', fontSize: 11, letterSpacing: 1, textAlign: 'center', marginBottom: 4 },
  cols: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  col: { flex: 1, gap: 4 },
  colTitle: { fontWeight: '900', fontSize: 11, letterSpacing: 0.5, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  who: { width: 100, flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { color: '#f1f5f9', fontWeight: '800', fontSize: 10.5, flexShrink: 1 },
  score: { color: '#facc15', fontWeight: '900', fontSize: 9.5 },
  mvpLine: { color: '#facc15', fontWeight: '900', fontSize: 10.5, marginBottom: 2 },
  bars: { flex: 1, gap: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  iconChip: { width: 18, height: 16, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  barIcon: { fontSize: 11, color: '#ffffff', fontWeight: '900', textAlign: 'center' },
  track: { flex: 1, height: 16, borderRadius: 3, backgroundColor: 'rgba(51, 65, 85, 0.8)', overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, opacity: 0.85 },
  barText: { color: '#f8fafc', fontSize: 9.5, fontWeight: '800', paddingHorizontal: 4 },
});

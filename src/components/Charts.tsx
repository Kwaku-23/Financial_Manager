import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { useApp } from '../context/AppContext';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({
  data,
  size = 170,
  strokeWidth = 26,
  centerTitle,
  centerValue,
}: {
  data: DonutSlice[];
  size?: number;
  strokeWidth?: number;
  centerTitle?: string;
  centerValue?: string;
}) {
  const { colors } = useApp();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0);

  let cumulative = 0;
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', width: size, height: size }}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={colors.surfaceAlt}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {total > 0 &&
            data.map((slice, idx) => {
              const frac = Math.max(0, slice.value) / total;
              const dashLen = frac * circumference;
              const dashOffset = -cumulative * circumference;
              cumulative += frac;
              return (
                <Circle
                  key={`${slice.label}_${idx}`}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${Math.max(0, dashLen - 1.5)} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  fill="none"
                />
              );
            })}
        </G>
      </Svg>
      {(centerTitle || centerValue) && (
        <View style={{ position: 'absolute', alignItems: 'center', maxWidth: size - strokeWidth * 2 - 12 }}>
          {centerTitle ? (
            <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted, textAlign: 'center' }}>
              {centerTitle}
            </Text>
          ) : null}
          {centerValue ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 2 }}
            >
              {centerValue}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

export function BarTrendChart({
  data,
  height = 165,
}: {
  data: { label: string; income: number; expenses: number }[];
  height?: number;
}) {
  const { colors } = useApp();
  if (data.length === 0) return null;
  const maxVal = Math.max(10, ...data.flatMap((d) => [d.income, d.expenses]));
  const width = Math.max(280, data.length * 52);
  const chartBottom = height - 26;
  const chartTop = 14;
  const chartHeight = chartBottom - chartTop;
  const colW = width / data.length;
  const barW = Math.min(14, colW * 0.3);

  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {data.map((d, i) => {
          const cx = i * colW + colW / 2;
          const incH = (d.income / maxVal) * chartHeight;
          const expH = (d.expenses / maxVal) * chartHeight;
          return (
            <G key={`${d.label}_${i}`}>
              <Rect
                x={cx - barW - 2}
                y={chartBottom - incH}
                width={barW}
                height={Math.max(2, incH)}
                rx={4}
                fill={colors.isDark ? '#34D399' : colors.emerald}
              />
              <Rect
                x={cx + 2}
                y={chartBottom - expH}
                width={barW}
                height={Math.max(2, expH)}
                rx={4}
                fill={colors.isDark ? '#F59E0B' : '#B45309'}
              />
              <SvgText
                x={cx}
                y={height - 8}
                fontSize="11"
                fontWeight="600"
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors.isDark ? '#34D399' : colors.emerald }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>Income</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colors.isDark ? '#F59E0B' : '#B45309' }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>Expenses</Text>
        </View>
      </View>
    </View>
  );
}

export function ScoreRing({ score, size = 104, stroke = 10 }: { score: number; size?: number; stroke?: number }) {
  const { colors } = useApp();
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const color = score >= 75 ? colors.emeraldLight : score >= 50 ? '#F59E0B' : '#EF4444';

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circ * pct} ${circ}`}
            fill="none"
          />
        </G>
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ fontSize: size * 0.28, fontWeight: '800', color: colors.text }}>{Math.round(score)}</Text>
        <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>/100</Text>
      </View>
    </View>
  );
}

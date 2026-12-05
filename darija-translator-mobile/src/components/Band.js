import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../assets/theme';

/** White medallion, gold ring, green five-pointed star (the flag's emblem). */
function Badge({ size }) {
  const c = size / 2;
  const r = size * 0.27;
  const pts = [0, 1, 2, 3, 4].map((i) => {
    const a = ((-90 + 72 * i) * Math.PI) / 180;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  });
  const order = [0, 2, 4, 1, 3, 0];
  const d =
    order.map((i, k) => `${k ? 'L' : 'M'}${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`).join(' ') + 'Z';

  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={c - 2} fill={colors.white} stroke={colors.gold} strokeWidth={3} />
      <Path d={d} stroke={colors.green} strokeWidth={2} fill="none" strokeLinejoin="miter" />
    </Svg>
  );
}

/** Gold-edged arches hanging under the header. */
function Scallops() {
  const { width } = useWindowDimensions();
  const R = 10;
  const count = Math.ceil(width / (2 * R)) + 1;

  return (
    <Svg width={width} height={R + 2}>
      {Array.from({ length: count }, (_, i) => (
        <Circle key={i} cx={R + i * 2 * R} cy={0} r={R - 1} fill={colors.red} stroke={colors.gold} strokeWidth={2} />
      ))}
    </Svg>
  );
}

export default function Band({ title, tall = false, right = null }) {
  const insets = useSafeAreaInsets();
  const top = insets.top + (tall ? 28 : 14);

  return (
    <View>
      <View style={[styles.band, tall ? styles.tall : styles.row, { paddingTop: top }]}>
        <Badge size={tall ? 68 : 46} />
        <View style={tall ? styles.textsTall : styles.texts}>
          <Text style={[styles.title, tall && styles.titleTall]}>{title}</Text>
          <Text style={[styles.arabic, tall && styles.arabicTall]}>مترجم الدارجة المغربية</Text>
        </View>
        {right}
      </View>
      <Scallops />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.red, paddingHorizontal: 18, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tall: { alignItems: 'center', paddingBottom: 24, gap: 10 },
  texts: { flex: 1 },
  textsTall: { alignItems: 'center' },
  title: { color: colors.white, fontSize: 18, fontWeight: '700' },
  titleTall: { fontSize: 22, textAlign: 'center' },
  arabic: { color: colors.goldLight, fontSize: 14, writingDirection: 'rtl' },
  arabicTall: { fontSize: 16 },
});
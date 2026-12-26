import { useEffect, useRef } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { tick } from "@/lib/haptics";
import { Icon } from "./Icon";
import { Press } from "./Press";
import { color, font, noOutline } from "./theme";

type Props = { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string };

/** Adet seçici: düğmeye basılı tutunca hızlanır, sayıya dokununca elle yazılır. */
export function Stepper({ value, onChange, min = 0, max = 9999, label }: Props) {
  const latest = useRef(value), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const add = (by: number) => {
    const next = Math.min(max, Math.max(min, latest.current + by));
    if (next === latest.current) return;
    latest.current = next;
    tick();
    onChange(next);
  };
  const hold = (dir: 1 | -1) => {
    let n = 0;
    const run = () => {
      add(dir * (++n > 14 ? 10 : 1));
      timer.current = setTimeout(run, n > 14 ? 130 : 90);
    };
    run();
  };
  const button = (dir: 1 | -1) => (
    <Press
      silent
      accessibilityLabel={dir > 0 ? `${label} artır` : `${label} azalt`}
      disabled={dir > 0 ? value >= max : value <= min}
      onPress={() => add(dir)}
      onLongPress={() => hold(dir)}
      delayLongPress={350}
      onPressOut={() => clearTimeout(timer.current)}
      style={[styles.button, (dir > 0 ? value >= max : value <= min) && { opacity: 0.35 }]}
    >
      <Icon name={dir > 0 ? "plus" : "minus"} size={28} weight={2.8} />
    </Press>
  );
  return (
    <View style={styles.row}>
      {button(-1)}
      <TextInput
        accessibilityLabel={label}
        value={String(value)}
        onChangeText={(t) => onChange(Math.min(max, Math.max(min, parseInt(t.replace(/\D/g, ""), 10) || 0)))}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={4}
        selectTextOnFocus
        maxFontSizeMultiplier={1.1}
        style={[styles.value, noOutline]}
      />
      {button(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 },
  button: { width: 64, height: 64, borderRadius: 22, backgroundColor: color.track, alignItems: "center", justifyContent: "center" },
  value: { width: 128, height: 80, textAlign: "center", fontFamily: font.tight, fontSize: 64, color: color.ink, padding: 0, includeFontPadding: false },
});

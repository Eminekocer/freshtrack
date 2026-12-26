import { useState } from "react";
import { View } from "react-native";
import { Button } from "./Button";
import type { IconName } from "./Icon";
import { Sheet } from "./Sheet";
import { Text } from "./Text";
import { color } from "./theme";

export type Question = { title: string; text: string; yes: string; icon?: IconName; onYes: () => void };

/** Kaydı değiştiren bir işten önce sorar. */
export function Confirm({ ask, onClose, inline }: { ask: Question | null; onClose: () => void; inline?: boolean }) {
  // Pencere kapanırken yazısı kaybolmasın.
  const [shown, setShown] = useState(ask);
  if (ask && ask !== shown) setShown(ask);
  return (
    <Sheet inline={inline} open={!!ask} onClose={onClose} title={shown?.title}>
      <View style={{ gap: 16 }}>
        <Text tone={color.text}>{shown?.text}</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Button look="soft" label="Vazgeç" onPress={onClose} grow={1} />
          <Button
            icon={shown?.icon}
            label={shown?.yes ?? ""}
            onPress={() => {
              onClose();
              shown?.onYes();
            }}
            grow={1}
          />
        </View>
      </View>
    </Sheet>
  );
}

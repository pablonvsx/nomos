import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { spacing, typography } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import {
  ACTIVITY_VISIBLE_LINES,
  describeActivity,
  visibleActivity,
  type ActivityEvent,
} from "@/core/ui/activity-log";

// Small type, one line per event. The height is FIXED for the full number of
// lines, so the dialog never grows or shrinks while the log fills.
const LINE_HEIGHT = typography.caption.lineHeight;

/**
 * The last few events of a backup, oldest at the top and the newest at the
 * bottom, so the eye stays where the new line appears. A polite live region:
 * a screen reader announces new lines without interrupting what it is saying.
 */
export function BackupActivityLog({ log }: { log: readonly ActivityEvent[] }) {
  const { t } = useI18n();
  const lines = visibleActivity(log, ACTIVITY_VISIBLE_LINES);

  return (
    <View style={styles.box} accessibilityLiveRegion="polite" accessible>
      {lines.map((event, index) => {
        const isNewest = index === lines.length - 1;
        return (
          <AppText
            key={`${log.length - lines.length + index}`}
            variant="caption"
            color={event.type === "item-failed" ? "danger" : "textSecondary"}
            numberOfLines={1}
            style={[styles.line, !isNewest && styles.older]}
          >
            {describeActivity(event, t)}
          </AppText>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Lines stack from the bottom; anything above the box is clipped.
  box: {
    height: LINE_HEIGHT * ACTIVITY_VISIBLE_LINES,
    justifyContent: "flex-end",
    overflow: "hidden",
    marginTop: spacing.one,
  },
  line: { height: LINE_HEIGHT },
  older: { opacity: 0.75 },
});

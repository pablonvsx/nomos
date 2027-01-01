import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { radius, spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { makeEmailBreakable } from "@/core/ui/dialog-layout";
import { useTokens } from "@/hooks/use-tokens";

export interface GoogleConnectionSheetProps {
  visible: boolean;
  /** The connected account; null when there is none. */
  email: string | null;
  connecting: boolean;
  /** The last connect or disconnect attempt failed. */
  failed: boolean;
  /** It failed because sign-in does not run in this build. */
  unavailable: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onDismiss: () => void;
}

/** The Google account sheet in each state. It only presents. */
export function GoogleConnectionSheet({
  visible,
  email,
  connecting,
  failed,
  unavailable,
  onConnect,
  onDisconnect,
  onDismiss,
}: GoogleConnectionSheetProps) {
  const tokens = useTokens();
  const { t } = useI18n();

  return (
    <ModalSheet
      visible={visible}
      title={t("googleAccount.settingsItemTitle")}
      onDismiss={onDismiss}
      // Not closed mid sign-in: the result would arrive with nobody listening for it.
      dismissable={!connecting}
      close={{ onPress: onDismiss, disabled: connecting }}
      footer={
        <ModalFooter
          variant="confirm"
          confirm={
            email !== null
              ? { label: t("googleAccount.disconnect"), onPress: onDisconnect, busy: connecting, destructive: true }
              : { label: t("googleAccount.connect"), onPress: onConnect, busy: connecting, icon: "google" }
          }
        />
      }
    >
      {email !== null ? (
        <>
          <AppText color="textSecondary">{t("googleAccount.connectedAs")}</AppText>
          <View style={[styles.badge, { borderColor: tokens.success }]}>
            <MaterialCommunityIcons name="check-circle-outline" size={20} color={tokens.success} />
            <AppText variant="smallBold" color="success" selectable style={styles.email}>
              {makeEmailBreakable(email)}
            </AppText>
          </View>
        </>
      ) : (
        <AppText justified color="textSecondary">{t("googleAccount.connectExplanation")}</AppText>
      )}
      {failed && (
        <AppText variant="small" color="danger" accessibilityLiveRegion="polite">
          {unavailable
            ? t("googleAccount.unavailable")
            : email !== null
              ? t("googleAccount.disconnectError")
              : t("googleAccount.connectError")}
        </AppText>
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
    gap: spacing.two,
    borderWidth: 1,
    borderRadius: radius.small,
    paddingVertical: spacing.two,
    paddingHorizontal: spacing.three,
  },
  email: {
    flexShrink: 1,
  },
});

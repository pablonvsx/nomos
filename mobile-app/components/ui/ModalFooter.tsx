import React from "react";
import { StyleSheet, View } from "react-native";

import { Button, type IconName } from "@/components/ui/Button";
import { spacing } from "@/constants/tokens";
import { guardPress, resolveModalActions } from "@/core/ui/modal-actions";

export interface FooterAction {
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
}

export interface ModalFooterProps {
  /** "form": one button per row. "confirm": cancel and confirm side by side. */
  variant: "form" | "confirm";
  /** Left out where choosing an option already confirms it. */
  confirm?: FooterAction & { busy?: boolean; busyLabel?: string; destructive?: boolean };
  cancel?: FooterAction;
  /** A second action of a form, between confirm and cancel. */
  secondary?: FooterAction;
}

export function ModalFooter({ variant, confirm, cancel, secondary }: ModalFooterProps) {
  const form = variant === "form";
  const busy = confirm?.busy === true;
  // While busy every button is blocked, which also prevents a double tap.
  const state = resolveModalActions({
    hasCancel: cancel !== undefined,
    confirmDisabled: confirm?.disabled,
    cancelDisabled: cancel?.disabled,
    loading: busy,
  });

  const confirmButton = confirm ? (
    <Button
      variant={confirm.destructive ? "destructive" : "primary"}
      label={confirm.label}
      icon={confirm.icon}
      busy={busy}
      busyLabel={confirm.busyLabel}
      disabled={confirm.disabled}
      onPress={guardPress(confirm.onPress, state.confirmBlocked)}
      style={form ? undefined : styles.half}
    />
  ) : null;

  const cancelButton = cancel ? (
    <Button
      variant={form ? "link" : "secondary"}
      label={cancel.label}
      icon={cancel.icon}
      disabled={state.cancelBlocked}
      onPress={guardPress(cancel.onPress, state.cancelBlocked)}
      style={form ? undefined : styles.half}
    />
  ) : null;

  if (!form) {
    return (
      <View style={styles.row}>
        {cancelButton}
        {confirmButton}
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {confirmButton}
      {secondary ? (
        <Button
          variant="secondary"
          label={secondary.label}
          icon={secondary.icon}
          disabled={busy || secondary.disabled}
          onPress={secondary.onPress}
        />
      ) : null}
      {cancelButton}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.two,
  },
  half: {
    flex: 1,
  },
  stack: {
    gap: spacing.two,
  },
});

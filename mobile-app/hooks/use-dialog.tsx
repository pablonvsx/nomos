import React, {
  createContext,
  useContext,
  useReducer,
  ReactNode,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { ModalFooter } from "@/components/ui/ModalFooter";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { spacing } from "@/constants/tokens";
import { useI18n } from "@/contexts/i18n-context";
import { dialogReducer, initialDialogState, pressDialogButton } from "@/core/ui/dialog-state";
import { orderStackedButtons, stackedButtonVariant, type DialogButtonRole } from "@/core/ui/dialog-layout";

interface DialogButton {
  label: string;
  onPress: () => void;
  mode?: "text" | "outlined" | "contained" | "contained-tonal";
  style?: "default" | "destructive";
  /** Only used by the "stacked" layout: where the action goes and how it is emphasized. */
  role?: DialogButtonRole;
}

interface DialogOptions {
  title: string;
  message: string;
  buttons?: DialogButton[];
  dismissable?: boolean;
  /**
   * "row" (default) keeps the actions side by side. "stacked" puts one action
   * per row at full width - primary first, cancel last - for dialogs with 3+
   * actions or long labels that would not fit in a row.
   */
  actionsLayout?: "row" | "stacked";
}

interface DialogContextType {
  showDialog: (options: DialogOptions) => void;
  hideDialog: () => void;
}

/**
 * One or two actions sit side by side (the first cancels, the last confirms);
 * none means an "OK". Three or more, or the "stacked" layout, take one row each.
 */
function DialogFooter({
  buttons,
  stacked,
  onPress,
  onDismiss,
}: {
  buttons?: DialogButton[];
  stacked: boolean;
  onPress: (onPress: () => void) => void;
  onDismiss: () => void;
}) {
  if (!buttons || buttons.length === 0) {
    return <ModalFooter variant="confirm" confirm={{ label: "OK", onPress: onDismiss }} />;
  }

  if (stacked || buttons.length > 2) {
    // By role when stacked; otherwise in the order given, the confirming one last.
    const actions = stacked
      ? orderStackedButtons(buttons).map((button) => ({ button, primary: button.role === "primary" }))
      : buttons.map((button, index) => ({ button, primary: index === buttons.length - 1 }));
    return (
      <View style={styles.stack}>
        {actions.map(({ button, primary }, index) => (
          <Button
            key={`${button.label}-${index}`}
            variant={stackedButtonVariant({ primary, role: button.role, style: button.style })}
            label={button.label}
            onPress={() => onPress(button.onPress)}
          />
        ))}
      </View>
    );
  }

  const confirm = buttons[buttons.length - 1];
  const cancel = buttons.length === 2 ? buttons[0] : undefined;
  return (
    <ModalFooter
      variant="confirm"
      confirm={{
        label: confirm.label,
        onPress: () => onPress(confirm.onPress),
        destructive: confirm.style === "destructive",
      }}
      cancel={cancel ? { label: cancel.label, onPress: () => onPress(cancel.onPress) } : undefined}
    />
  );
}

const DialogContext = createContext<DialogContextType | undefined>(undefined);

export function DialogProvider({ children }: { children: ReactNode }) {
  const [{ visible, options }, dispatch] = useReducer(
    dialogReducer<DialogOptions>,
    initialDialogState<DialogOptions>(),
  );
  const clearOptionsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Memoized: this context is consumed app-wide (useAlertDialog/useDialog),
  // and an unstable showDialog/hideDialog identity used to propagate into
  // every screen's useCallback/useFocusEffect deps, causing unrelated
  // re-renders (and, on screens like "Meu Nomos", a visible double
  // load/flicker on every focus) whenever DialogProvider itself re-rendered.
  const showDialog = useCallback((dialogOptions: DialogOptions) => {
    // Prevent a pending close animation cleanup from wiping a new dialog.
    if (clearOptionsTimeoutRef.current) {
      clearTimeout(clearOptionsTimeoutRef.current);
      clearOptionsTimeoutRef.current = null;
    }
    dispatch({ type: "show", options: dialogOptions });
  }, []);

  const hideDialog = useCallback(() => {
    if (clearOptionsTimeoutRef.current) {
      clearTimeout(clearOptionsTimeoutRef.current);
      clearOptionsTimeoutRef.current = null;
    }
    dispatch({ type: "hide" });
    clearOptionsTimeoutRef.current = setTimeout(() => {
      dispatch({ type: "clearOptions" });
      clearOptionsTimeoutRef.current = null;
    }, 300); // Wait for animation
  }, []);

  const handleButtonPress = (onPress: () => void) => {
    // Hide first, then the callback (see pressDialogButton): the callback may
    // open the next dialog, which hiding afterwards would immediately close.
    pressDialogButton(onPress, hideDialog);
  };

  const contextValue = useMemo(
    () => ({ showDialog, hideDialog }),
    [showDialog, hideDialog],
  );

  return (
    <DialogContext.Provider value={contextValue}>
      {children}
      <ModalSheet
        visible={visible}
        title={options?.title ?? ""}
        onDismiss={hideDialog}
        dismissable={options?.dismissable !== false}
        footer={
          <DialogFooter
            buttons={options?.buttons}
            stacked={options?.actionsLayout === "stacked"}
            onPress={handleButtonPress}
            onDismiss={hideDialog}
          />
        }
      >
        {options?.message ? <AppText color="textSecondary">{options.message}</AppText> : null}
      </ModalSheet>
    </DialogContext.Provider>
  );
}

/**
 * Where a dialog can be shown from - Paper renders every <Portal> (Modal,
 * Dialog...) outside the app tree, as a sibling of the root DialogProvider's
 * own Portal, and stacks them in mount order:
 *
 * - A component rendered INSIDE a <Portal> that calls useAlertDialog() throws
 *   (no provider above it): wrap its content in a nested <DialogProvider>
 *   (see modules/generic/RepeatableGroupField.tsx).
 * - A screen/component that calls the hook in its own body but opens Portal
 *   dialogs it must show alerts over: export it through withDialogScope().
 *   The scoped provider's Portal mounts after the component's own, so the
 *   alert lands on top instead of behind.
 * - A Portal mounted later than the scoped provider (conditionally rendered
 *   modals) still stacks above it, and a dialog opened while a modal is
 *   closing is hidden by it: close the modal first, wait, then show
 *   (core/ui/close-then-show.ts).
 */
export function withDialogScope<P extends object>(Component: React.ComponentType<P>): React.ComponentType<P> {
  function DialogScoped(props: P) {
    return (
      <DialogProvider>
        <Component {...props} />
      </DialogProvider>
    );
  }
  DialogScoped.displayName = `withDialogScope(${Component.displayName ?? Component.name ?? "Component"})`;
  return DialogScoped;
}

export function useDialog() {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("useDialog must be used within a DialogProvider");
  }
  return context;
}

// Helper functions for common dialog patterns
export function useAlertDialog() {
  const { showDialog } = useDialog();
  const { t } = useI18n();

  const withFallback = (value: string | undefined, fallback: string) => {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  };

  const alert = useCallback(
    (title: string, message: string, onOk?: () => void) => {
      const safeTitle = withFallback(title, "Information");
      const safeMessage = withFallback(message, "Operation completed.");
      showDialog({
        title: safeTitle,
        message: safeMessage,
        buttons: [
          {
            label: "OK",
            onPress: onOk || (() => {}),
            mode: "text",
          },
        ],
      });
    },
    [showDialog],
  );

  const confirm = useCallback(
    (
      title: string,
      message: string,
      onConfirm: () => void,
      onCancel?: () => void,
      confirmLabel?: string,
      cancelLabel?: string,
      isDestructive: boolean = false,
    ) => {
      const safeTitle = withFallback(title, "Confirmation");
      const safeMessage = withFallback(message, "Do you want to continue?");
      const safeConfirmLabel = withFallback(confirmLabel, t("common.confirm"));
      const safeCancelLabel = withFallback(cancelLabel, t("common.cancel"));

      showDialog({
        title: safeTitle,
        message: safeMessage,
        buttons: [
          {
            label: safeCancelLabel,
            onPress: onCancel || (() => {}),
            mode: "text",
          },
          {
            label: safeConfirmLabel,
            onPress: onConfirm,
            mode: "text",
            style: isDestructive ? "destructive" : "default",
          },
        ],
        dismissable: false,
      });
    },
    [showDialog, t],
  );

  return useMemo(() => ({ alert, confirm }), [alert, confirm]);
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.two,
  },
});

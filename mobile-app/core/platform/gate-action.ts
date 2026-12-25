// react-native-paper's FAB.Group actions have no `disabled` prop, so an unavailable one is drawn
// muted, carries the reason in its label and does nothing when pressed.

interface GateableAction {
  label: string;
  onPress: () => void;
  color?: string;
  labelTextColor?: string;
}

interface GateOptions {
  /** Short reason, already translated. */
  note: string;
  iconColor: string;
  labelColor: string;
}

/** An available action is returned untouched, so installed builds are not affected. */
export function gateAction<T extends GateableAction>(
  action: T,
  available: boolean,
  { note, iconColor, labelColor }: GateOptions,
): T {
  if (available) return action;
  return {
    ...action,
    label: `${action.label} (${note})`,
    color: iconColor,
    labelTextColor: labelColor,
    onPress: () => {},
  };
}

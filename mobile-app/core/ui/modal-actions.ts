/**
 * Pure rules for components/ui/ModalFooter.tsx, kept free of react-native so
 * they run under the node jest setup.
 */

export interface ModalActionsInput {
  confirmDisabled?: boolean;
  cancelDisabled?: boolean;
  loading?: boolean;
}

export interface ModalActionsState {
  confirmBlocked: boolean;
  cancelBlocked: boolean;
}

export function resolveModalActions(input: ModalActionsInput): ModalActionsState {
  const loading = input.loading === true;
  return {
    // While loading both buttons are blocked, which also prevents a double tap.
    confirmBlocked: loading || input.confirmDisabled === true,
    cancelBlocked: loading || input.cancelDisabled === true,
  };
}

/** Wraps a press handler so it is a no-op while its button is blocked. */
export function guardPress(handler: () => void, blocked: boolean): () => void {
  return () => {
    if (!blocked) handler();
  };
}

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  redirectTo?: string;
};

export const initialActionState: ActionState = { ok: false };

export function actionSuccess(message?: string, redirectTo?: string): ActionState {
  return {
    ok: true,
    ...(message !== undefined ? { message } : {}),
    ...(redirectTo !== undefined ? { redirectTo } : {}),
  };
}

export function actionFailure(
  message?: string,
  fieldErrors?: Record<string, string[]>
): ActionState {
  return {
    ok: false,
    ...(message !== undefined ? { message } : {}),
    ...(fieldErrors !== undefined ? { fieldErrors } : {}),
  };
}

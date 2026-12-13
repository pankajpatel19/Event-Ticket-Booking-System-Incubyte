import { useMutation } from "@tanstack/react-query";
import { register } from "../auth.api";
import type { AuthUser } from "../auth.types";

export function useRegisterMutation(onSuccess: (user: AuthUser) => void) {
  return useMutation({ mutationFn: register, onSuccess });
}

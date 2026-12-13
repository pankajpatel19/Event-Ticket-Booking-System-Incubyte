import { useMutation } from "@tanstack/react-query";
import { login } from "../auth.api";
import type { LoginResponse } from "../auth.types";

export function useLoginMutation(onSuccess: (response: LoginResponse) => void) {
  return useMutation({ mutationFn: login, onSuccess });
}

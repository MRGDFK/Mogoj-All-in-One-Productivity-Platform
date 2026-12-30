import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ApiResponse,
  AuthUser,
  DeleteAccountInput,
  ForgotPasswordInput,
  GoogleLoginInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  SignupStatus,
  UpdateProfileInput,
  VerifyEmailInput,
} from "@mogoj/shared";
import { signupRecheckMs } from "@mogoj/shared";
import { api, fetchMe } from "@/lib/api";

export const ME_QUERY_KEY = ["auth", "me"] as const;

export function useMe({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    enabled,
    queryKey: ME_QUERY_KEY,
    queryFn: fetchMe,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const { data } = await api.post<ApiResponse<AuthUser>>("/auth/login", input);
      if (!data.success) throw new Error(data.message);
      return data.data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

export function useGoogleLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: GoogleLoginInput) => {
      const { data } = await api.post<ApiResponse<AuthUser>>("/auth/google", input);
      if (!data.success) throw new Error(data.message);
      return data.data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

/** Whether new accounts are accepted. Asks again when signup opens, so a page left open turns into the form. */
export function useSignupStatus() {
  return useQuery({
    queryKey: ["auth", "signup-status"],
    // No answer in a few seconds: show the form, the API refuses early sign-ups anyway.
    queryFn: async () => (await api.get<{ data: SignupStatus }>("/auth/signup-status", { timeout: 5000 })).data.data,
    retry: false,
    refetchInterval: (query) => signupRecheckMs(query.state.data, new Date()),
    refetchOnWindowFocus: (query) => query.state.data?.open === false,
    staleTime: 0,
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: RegisterInput) => {
      const { data } = await api.post<ApiResponse<AuthUser>>("/auth/register", input);
      if (!data.success) throw new Error(data.message);
      return data.data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.post("/auth/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(ME_QUERY_KEY, null);
      queryClient.clear();
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateProfileInput) => {
      const { data } = await api.patch<ApiResponse<AuthUser>>("/auth/profile", input);
      if (!data.success) throw new Error(data.message);
      return data.data;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(ME_QUERY_KEY, user);
    },
  });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: (input: ForgotPasswordInput) => api.post("/auth/forgot-password", input) });
}

export function useResetPassword() {
  return useMutation({ mutationFn: (input: ResetPasswordInput) => api.post("/auth/reset-password", input) });
}

export function useVerifyEmail() {
  return useMutation({ mutationFn: (input: VerifyEmailInput) => api.post("/auth/verify-email", input) });
}

export function useResendVerification() {
  return useMutation({ mutationFn: () => api.post("/auth/resend-verification") });
}

export function useDeleteAccount() {
  return useMutation({ mutationFn: (input: DeleteAccountInput) => api.delete("/auth/account", { data: input }) });
}

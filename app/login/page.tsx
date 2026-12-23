"use client";
import Image from "next/image";
import SocialButtons from "@/components/SocialButtons";
import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export default function LoginPage() {
  const { t, locale } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);

  const [connect, setConnect] = useState("");
  const [authError, setAuthError] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (code) queueMicrotask(() => setAuthError(code));
    if (params.has("connect")) {
      void fetch("/api/social").then(r => r.json()).then(data => {
        if (!data || data.purpose!=="connect") return setAuthError("SocialExpired");
        setConnect(data.provider === "google" ? "Google" : "NAVER");
        setEmail(data.email);
      }).catch(() => setAuthError("SocialExpired"));
    }
  }, []);
  const socialError = !authError ? "" : authError === "PendingApproval" ? t.login.errorPending
    : authError === "RejectedAccount" ? t.login.errorRejected
    : authError === "SocialConflict" ? (locale==="ko"?"이미 가입한 계정입니다. 처음 사용한 로그인 방법으로 다시 시도하세요.":"Use the sign-in method you originally chose.")
    : authError === "SocialEmail" ? (locale === "ko" ? "이메일 제공에 동의하고 다시 시도하세요." : "Allow email access and retry.")
    : (locale === "ko" ? "소셜 로그인을 완료하지 못했습니다. 다시 시작해 주세요." : "Social sign-in failed. Please try again.");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setAuthError("");
    setError("");

    try {
      const res = await signIn("credentials", { email, password, connect: connect ? "yes" : "no", redirect: false });

      if (res?.error) {
        if (res.error === "UserNotFound") setError(t.login.errorUserNotFound);
        else if (res.error === "IncorrectPassword") setError(t.login.errorIncorrectPassword);
        else if (res.error === "PendingApproval") setError(t.login.errorPending);
        else if (res.error === "RejectedAccount") setError(t.login.errorRejected);
        else if (res.error.startsWith("Social")) setAuthError(res.error);
        else setError(t.login.errorGeneral);
        setIsLoading(false);
      } else {
        // ✅ 최적화: 클라이언트에서 세션을 다시 fetch하지 않고 '/'로 이동하여 서버 사이드 리다이렉션 유도
        window.location.href = "/";
      }
    } catch {
      setError(t.login.errorGeneral);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center auth-surface auth-entry font-sans relative overflow-hidden px-4">
      <aside className="auth-story"><Image src="/scenes/meeting.webp" alt="" width={533} height={660} unoptimized /><h2>{locale==="ko"?<>다음 미팅이<br/>여기서 시작됩니다</>:<>Your next meeting<br/>starts here.</>}</h2><p>{locale==="ko"?"받은 제안과 확정된 일정을 확인하고 파트너와 대화를 이어가세요.":"Review invitations, check your schedule and pick up the conversation."}</p></aside>
      <div className="w-full max-w-md py-8">
        <div className="auth-panel bg-white overflow-hidden rounded-3xl border border-slate-200 shadow-sm">
          <div className="account-banner">
            <span>BizConnect</span>
            <h1>{t.login.title}</h1>
          </div>
          <div className="p-6 sm:p-9">
            {connect ? <div className="mb-4 rounded-xl bg-blue-50 p-3 text-sm">
              {locale === "ko" ? connect + " 계정을 연결하려면 기존 비밀번호를 확인해 주세요." : "Enter your existing password to link " + connect + "."}
              <button className="block mt-2 underline" onClick={() => setConnect("")}>{locale === "ko" ? "연결 취소" : "Cancel linking"}</button>
            </div> : <SocialButtons/>}
            {socialError && <p className="mb-4 text-rose-700 text-sm" role="alert">{socialError}</p>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="email" className="block text-sm font-bold text-slate-700">{t.common.email}</label>
                <input
                  id="email" readOnly={!!connect} autoComplete="username" type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-4 pr-12 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-medium"
                  placeholder={t.login.emailPlaceholder}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="password" className="block text-sm font-bold text-slate-700">{t.common.password}</label>
                <div className="relative">
                <input id="password" autoComplete="current-password"
                  type={visible ? "text" : "password"} required value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full p-4 pr-12 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all font-medium"
                  placeholder={t.login.passwordPlaceholder}
                />
                <button type="button" aria-pressed={visible} aria-label={locale === "ko" ? "비밀번호 표시" : "Show password"}
                  className="absolute inset-y-0 right-0 px-4 text-slate-600" onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
                </button>
                </div>
                <div className="flex justify-end pr-2">
                  <Link
                    href="/forgot-password"
                    className="text-sm font-bold text-slate-600 hover:text-blue-600 transition-colors"
                  >
                    {t.register.forgotPasswordLink}
                  </Link>
                </div>
              </div>

              {error && (
                <p role="alert" className="text-rose-700 text-sm font-bold">
                  {error}
                </p>
              )}

              <button
                type="submit" disabled={isLoading}
                className={`w-full py-4 rounded-2xl font-black text-white transition-all duration-300 shadow-xl flex items-center justify-center gap-3
                  ${isLoading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98]'}`}
              >
                {isLoading && (
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                <span>{isLoading ? t.login.loadingButton : connect ? (locale === "ko" ? "계정 연결 및 로그인" : "Link and sign in") : t.login.submitButton}</span>
              </button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 text-center">
              <p className="text-sm text-slate-600 font-bold">{t.login.noAccount}</p>
              <Link href="/register" className="text-blue-600 text-sm font-bold inline-block hover:underline underline-offset-4">
                {t.login.registerLink}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
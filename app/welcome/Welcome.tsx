"use client";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { BadgeCheck, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { createAccount, leaveAccount, deleteAccount } from "./actions";

function Continue({ ko }: { ko: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="w-full rounded-xl bg-blue-600 text-white py-3.5 font-bold disabled:opacity-50"
    >
      {pending ? (ko ? "계정을 만드는 중…" : "Creating account…") : ko ? "동의하고 가입 완료" : "Agree and create account"}
    </button>
  );
}

export default function Welcome({
  member,
  email,
  provider,
  role,
}: {
  member: boolean;
  email: string;
  provider: string;
  role: string | null;
}) {
  const ko = useI18n().locale === "ko";
  const label = provider === "google" ? "Google" : ko ? "네이버" : "NAVER";
  return (
    <div className="auth-surface min-h-[calc(100dvh-4rem)] grid place-items-center px-4 py-8">
      <section className="w-full max-w-md bg-white rounded-3xl overflow-hidden shadow-lg text-slate-900">
        <div className="account-banner">
          <span>BizConnect</span>
          <h1>
            {member
              ? ko
                ? "가입이 완료됐습니다"
                : "Your account is ready"
              : ko
                ? "계정을 만들어 볼까요?"
                : "Create your account"}
          </h1>
        </div>
        <div className="p-6 sm:p-8">
          <div className="flex gap-2 items-center font-semibold text-sm break-all">
            <BadgeCheck size={20} className="text-blue-600 shrink-0" />
            {label} · {email}
          </div>
          {member ? (
            <>
              <h2 className="mt-7 text-xl font-bold">
                {ko ? "매칭을 준비하세요" : "Get ready to match"}
              </h2>
              <p className="mt-2 mb-5 text-sm leading-6 text-slate-600">
                {ko
                  ? "기업 프로필을 등록하면 파트너를 찾고 미팅을 신청할 수 있습니다. 지금은 둘러보고 같은 계정으로 다시 로그인해도 됩니다."
                  : "Add a company profile to find partners and request meetings. You can return later with the same account."}
              </p>
              <Link
                className="flex justify-center items-center gap-2 rounded-xl bg-blue-600 text-white py-3.5 font-bold"
                href={"/register?social=1" + (role ? "&role=" + role : "")}
              >
                {ko ? "매칭 프로필 작성" : "Create matching profile"}
                <ArrowRight size={18} />
              </Link>
              <Link
                className="block text-center mt-3 rounded-xl bg-slate-100 py-3 font-semibold text-sm"
                href="/#guide"
              >
                {ko
                  ? "나중에 작성하고 이용 방법 보기"
                  : "Maybe later · See how it works"}
              </Link>
            </>
          ) : (
            <form
              action={(form) => {
                try {
                  form.set("role", sessionStorage.getItem("signup-role") ?? "");
                  sessionStorage.removeItem("signup-role");
                } catch {}
                return createAccount(form);
              }}
            >
              <p className="mt-6 text-sm text-slate-700 leading-6">
                {ko
                  ? "가입에는 소셜 계정 식별자와 이메일만 필요합니다. 선택한 참여 유형도 함께 저장합니다. 회사와 연락처는 매칭을 시작할 때 입력하세요."
                  : "We use your social account ID, email and selected role. Add company and contact details later, when you want to match."}
              </p>
              <p className="mt-4 mb-5 text-sm text-slate-600">
                <Link
                  className="text-blue-700 underline"
                  href="/privacy"
                  target="_blank"
                >
                  {ko ? "개인정보 처리방침" : "Privacy policy"}
                </Link>
                {ko
                  ? "에 따라 계정 관리에 필요한 정보를 탈퇴 시까지 보관합니다."
                  : " · We retain account information until you close your account."}
              </p>
              <input type="hidden" name="consent" value="yes" />
              <Continue ko={ko} />
            </form>
          )}
          <div className="mt-5 flex justify-between text-sm text-slate-600">
            <form action={leaveAccount}>
              <button>
                {member
                  ? ko
                    ? "로그아웃"
                    : "Sign out"
                  : ko
                    ? "취소"
                    : "Cancel"}
              </button>
            </form>
            {member && (
              <form
                action={deleteAccount}
                onSubmit={(e) => {
                  if (
                    !confirm(
                      ko
                        ? "가입 계정을 삭제할까요? 복구할 수 없습니다."
                        : "Delete your account permanently?",
                    )
                  )
                    e.preventDefault();
                }}
              >
                <button>{ko ? "계정 삭제" : "Delete account"}</button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

"use client";
import ServiceArt from "@/components/ServiceArt";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, ShieldCheck, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { price, product } from "@/lib/pass";
type Order = {
  id: string;
  status: string;
  sandbox: boolean;
  amount: number;
  createdAt: Date;
  validUntil: Date | null;
  owner: string;
  mine: boolean;
};
type Result = {
  status: string;
  sandbox: boolean;
  clientKey: string;
  orderId: string;
  amount: number;
  orderName: string;
};
async function send(body: object): Promise<Result> {
  const r = await fetch("/api/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error("Payment unavailable");
  return await r.json();
}
export default function Checkout({
  mode,
  orders,
  active,
  admin,
}: {
  mode: "off" | "test" | "live";
  orders: Order[];
  active: boolean;
  admin: boolean;
}) {
  const router = useRouter();
  const ko = useI18n().locale === "ko",
    t = (a: string, b: string) => (ko ? a : b);
  const [notice, show] = useState(""),
    [busy, setBusy] = useState(false);
  const attempted = useRef(false);
  const pending = orders.some(
    (o) =>
      o.mine && o.status === "CONFIRMING" && o.sandbox === (mode === "test"),
  );
  const statuses: Record<string, string> = {
    DONE: t("결제 완료", "Paid"),
    TEST: t(
      "테스트 결제 확인 완료 · 실제 청구 및 이용권 발급 없음",
      "Test payment confirmed · no charge or access granted",
    ),
    CONFIRMING: t("승인 확인 중", "Verifying payment"),
    CANCELED: t("결제 취소", "Canceled"),
    PARTIAL_CANCELED: t(
      "부분 취소 · 이용권 중지",
      "Partial refund · access paused",
    ),
    ABORTED: t("승인 실패", "Failed"),
    EXPIRED: t("결제 만료", "Expired"),
    CREATED: t("결제 대기", "Pending"),
    ERROR: t(
      "승인을 확인할 수 없습니다. 중복 결제하지 말고 아래에서 상태를 다시 확인하세요.",
      "Could not verify. Check the order below before trying again.",
    ),
    CLOSE: t(
      "결제창을 닫았거나 결제가 진행되지 않았습니다.",
      "Payment closed or interrupted.",
    ),
    OPEN: t(
      "결제창을 열 수 없습니다. 잠시 후 다시 시도하세요.",
      "Could not open checkout. Try again later.",
    ),
  };
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (attempted.current) return;
    const verified = orders.find(
      (o) => o.mine && o.id === params.get("verified"),
    );
    if (verified) {
      attempted.current = true;
      show(
        verified.sandbox && verified.status === "DONE"
          ? "TEST"
          : verified.status,
      );
      window.history.replaceState(null, "", "/billing");
      return;
    }
    if (!params.has("result")) return;
    attempted.current = true;
    window.history.replaceState(null, "", "/billing");
    if (params.get("result") !== "success") {
      show("CLOSE");
      return;
    }
    setBusy(true);
    show("CONFIRMING");
    send({
      action: "confirm",
      orderId: params.get("orderId"),
      amount: Number(params.get("amount")),
      paymentKey: params.get("paymentKey"),
    })
      .then(() =>
        window.location.replace(
          "/billing?verified=" +
            encodeURIComponent(params.get("orderId") ?? ""),
        ),
      )
      .catch(() => {
        show("ERROR");
        setBusy(false);
        router.refresh();
      });
  }, [router, orders]);
  async function refresh(o: Order) {
    setBusy(true);
    try {
      const r = await send({ action: "refresh", orderId: o.id });
      show(r.sandbox && r.status === "DONE" ? "TEST" : r.status);
    } catch {
      show("ERROR");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }
  async function pay() {
    if (busy || pending || active || mode === "off") return;
    setBusy(true);
    show("");
    try {
      const [{ loadTossPayments, ANONYMOUS }, o] = await Promise.all([
        import("@tosspayments/tosspayments-sdk"),
        send({ action: "start" }),
      ]);
      if (
        o.sandbox !== (mode === "test") ||
        o.amount !== price ||
        o.orderName !== product
      )
        throw Error();
      const toss = await loadTossPayments(o.clientKey);
      const urls = {
        orderId: o.orderId,
        orderName: o.orderName,
        successUrl: location.origin + "/billing?result=success",
        failUrl: location.origin + "/billing?result=fail",
      };
      if (o.sandbox && o.clientKey.startsWith("test_ck_")) {
        await toss
          .payment({ customerKey: ANONYMOUS })
          .requestPayment({
            ...urls,
            method: "CARD",
            amount: { currency: "KRW", value: o.amount },
          });
        return;
      }
      const widgets = toss.widgets({ customerKey: ANONYMOUS });
      await widgets.setAmount({ currency: "KRW", value: o.amount });
      const win = await widgets.renderPaymentWindow({ orderName: o.orderName });
      win.on("cancel", async () => {
        setBusy(false);
        show("CLOSE");
      });
      win.on("paymentRequest", async ({ paymentInfo }) => {
        if (paymentInfo.method !== "CARD") {
          await win.destroy();
          setBusy(false);
          show("CARD");
          return;
        }
        try {
          await widgets.requestPayment(urls);
        } catch {
          show("CLOSE");
          setBusy(false);
          await win.destroy();
        }
      });
    } catch {
      show("OPEN");
      setBusy(false);
    }
  }
  const disabled = mode === "off" || busy || active || pending;
  return (
    <div className="min-h-screen bg-[#f4f7fd] text-slate-900 px-4 py-8">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/hub?view=access"
          className="inline-flex gap-2 items-center font-semibold text-sm text-blue-700 mb-5"
        >
          <ArrowLeft size={16} />
          {t("내 계정", "My account")}
        </Link>
        <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="account-banner">
            <span>BizConnect AI</span>
            <h1>{t("AI 파트너 검색", "AI partner search")}</h1>
          </div>
          <div className="p-6 sm:p-9"><div className="float-right hidden sm:block"><ServiceArt kind="pass"/></div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <strong className="text-4xl tracking-tight">
                {price.toLocaleString("en-US")}
                {t("원", " KRW")}
              </strong>
              <span className="text-slate-600">
                {t("1인 · 30일", "1 person · 30 days")}
              </span>
            </div>
            <ul className="my-6 space-y-3 text-sm font-medium">
              {[
                t(
                  "자연어로 투자자와 스타트업 찾기",
                  "Search investors and startups in natural language",
                ),
                t(
                  "기업별 매칭 점수와 추천 이유 확인",
                  "Compare AI scores and match explanations",
                ),
                t(
                  "승인 시점부터 30일 · 자동 갱신 없음",
                  "30 days from approval · no automatic renewal",
                ),
              ].map((x) => (
                <li className="flex items-center gap-3" key={x}>
                  <Check size={18} className="text-blue-600" />
                  {x}
                </li>
              ))}
            </ul>
            {notice && (
              <p
                role="status"
                className="mb-4 rounded-xl p-4 text-sm bg-blue-50 text-blue-900"
              >
                {notice === "CARD"
                  ? t("카드를 선택해 주세요.", "Select card payment.")
                  : (statuses[notice] ?? statuses.ERROR)}
              </p>
            )}
            {mode === "test" && (
              <p className="rounded-xl bg-amber-50 text-amber-900 text-sm p-4 mb-4">
                {t(
                  "관리자 전용 테스트 · 실제 청구 및 AI 권한 부여 없음",
                  "Admin test mode · no charges or AI access",
                )}
              </p>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={pay}
              className="flex w-full justify-center items-center gap-2 bg-blue-600 rounded-xl py-4 text-white font-bold disabled:bg-slate-100 disabled:text-slate-600"
            >
              {busy
                ? t("처리 중…", "Processing…")
                : active
                  ? t("이용권 사용 중", "Active pass")
                  : pending
                    ? t("결제 확인 중", "Verifying payment")
                    : mode === "off"
                      ? t("온라인 결제 준비 중", "Online payments coming soon")
                      : mode === "test"
                        ? t("테스트 결제", "Test checkout")
                        : t("19,900원 카드 결제", "Pay KRW 19,900 by card")}
              {!disabled && <ArrowRight size={19} />}
            </button>
            <p className="text-sm text-slate-600 mt-4 leading-6 flex gap-2">
              <ShieldCheck size={19} className="shrink-0" />
              {t(
                "결제와 취소 문의는 주문번호와 함께 jh_kim@openhrd.com으로 보내주세요.",
                "For payment or cancellation inquiries, email jh_kim@openhrd.com with your order ID.",
              )}
            </p>
            <Link href="/privacy" className="text-sm text-blue-700">
              {t("개인정보 처리방침", "Privacy policy")}
            </Link>
          </div>
        </section>
        <h2 className="mt-8 text-xl font-bold">
          {admin
            ? t("전체 결제 내역", "All payments")
            : t("결제 내역", "Payment history")}
        </h2>
        {!orders.length && (
          <p className="mt-3 text-sm text-slate-500">
            {t("결제 내역이 없습니다.", "No payments yet.")}
          </p>
        )}
        {orders.map((o) => (
          <article
            key={o.id}
            className="bg-white rounded-2xl p-5 my-3 border border-slate-200 text-sm"
          >
            <div className="flex gap-3 justify-between flex-wrap">
              <strong>
                {o.sandbox ? "TEST · " : ""}
                {statuses[o.status] ?? o.status} ·{" "}
                {o.amount.toLocaleString("en-US")} KRW
              </strong>
              <span>{o.createdAt.toISOString().slice(0, 10)}</span>
            </div>
            {admin && <p>{o.owner}</p>}
            <p className="mt-1 break-all text-slate-600">{o.id}</p>
            {o.validUntil && (
              <p>
                {t("만료", "Expires")} ·{" "}
                {o.validUntil.toISOString().slice(0, 16).replace("T", " ")} UTC
              </p>
            )}
            {mode !== "off" &&
              o.sandbox === (mode === "test") &&
              ["DONE", "CONFIRMING", "PARTIAL_CANCELED"].includes(o.status) && (
                <button
                  type="button"
                  disabled={busy}
                  className="mt-3 text-blue-700 font-bold"
                  onClick={() => refresh(o)}
                >
                  {t("결제 상태 다시 확인", "Check payment status")}
                </button>
              )}
          </article>
        ))}
      </div>
    </div>
  );
}

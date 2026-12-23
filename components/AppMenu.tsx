"use client";
import { createPortal } from "react-dom";
import { Bell, Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { labels, type Kind } from "@/lib/noticeText";

type Notice = {
  id: number;
  kind: Kind;
  meetingId?: number;
  host?: string;
  time: string;
  url: string;
  read: boolean;
};
type InstallEvent = Event & { prompt(): Promise<void> };
type AlertMode = "all" | "invites" | "quiet";
const alertCache = "bizconnect-alerts-v1";
const settingPath = "/.bizconnect/alerts";
const post = (route: string, body: object) =>
  fetch(route, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
    signal: AbortSignal.timeout(10000),
  });
export async function stopPush() {
  if (!("serviceWorker" in navigator)) return;
  const worker = await navigator.serviceWorker.getRegistration();
  const sub = await worker?.pushManager?.getSubscription();
  if (sub) {
    await sub.unsubscribe();
    await post("/api/push", { endpoint: sub.endpoint, remove: true });
  }
}

export default function AppMenu({ signedIn }: { signedIn: boolean }) {
  const { locale } = useI18n();
  const ko = locale === "ko";
  const [install, setInstall] = useState<InstallEvent>();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<Notice>();
  const [mode, setMode] = useState<AlertMode>("all");
  const [until, setUntil] = useState(0);
  const [saving, setSaving] = useState(false);
  const [key, setKey] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [appleTab, setAppleTab] = useState(false);
  const [test, setTest] = useState<{
    testAt: string;
    testChat: string;
    testInvite: string;
  }>();
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const newest = useRef<number | null>(null);
  const panel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!signedIn || !("caches" in window)) return;
    let active = true;
    async function syncMode() {
      const cache = await caches.open(alertCache);
      const saved = await (await cache.match(settingPath))?.json();
      if (!active) return;
      setMode(saved?.mode === "invites" ? "invites" :
        saved?.mode === "quiet" && saved.until > Date.now() ? "quiet" : "all");
      setUntil(saved?.until || 0);
    }
    const refresh = () => { void syncMode().catch(() => {}); };
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, [signedIn, open]);

  useEffect(() => {
    if (mode !== "quiet") return;
    const timer = setTimeout(() => setMode("all"), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [mode, until]);

  async function changeMode(next: AlertMode) {
    setSaving(true);
    try {
      const expires = next === "quiet" ? Date.now() + 3600000 : 0;
      const cache = await caches.open(alertCache);
      await cache.put(settingPath, Response.json({ mode: next, until: expires }));
      setMode(next);
      setUntil(expires);
      setToast(undefined);
      setStatus("");
    } catch {
      setStatus(ko ? "이 기기에 설정을 저장하지 못했습니다." : "Could not save on this device.");
    } finally { setSaving(false); }
  }

  useEffect(() => {
    function offer(e: Event) {
      e.preventDefault();
      setInstall(e as InstallEvent);
    }
    window.addEventListener("beforeinstallprompt", offer);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    setStandalone(matchMedia("(display-mode: standalone)").matches || document.referrer.startsWith("android-app://com.bearplane.bizconnect/"));
    setAppleTab(
      (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) &&
        !matchMedia("(display-mode: standalone)").matches,
    );
    return () => window.removeEventListener("beforeinstallprompt", offer);
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let disposed = false;
    let busy = false,
      again = false;
    async function refresh() {
      if (busy) {
        again = true;
        return;
      }
      if (document.hidden) return;
      busy = true;
      try {
        const res = (() => {
          try {
            return localStorage.getItem("hide-presence") === "yes";
          } catch {
            return true;
          }
        })()
          ? await fetch("/api/notifications", {
              cache: "no-store",
              signal: AbortSignal.timeout(10000),
            })
          : await post("/api/notifications", { sync: true });
        if (!res.ok) return;
        const data = await res.json();
        if (disposed) return;
        setKey(data.publicKey ?? "");
        setItems(data.items);
        setUnread(data.unread);
        window.dispatchEvent(
          new CustomEvent("unreadChats", { detail: data.chats }),
        );
        const incoming: Notice[] = data.items.filter(
          (n: Notice) =>
            !n.read &&
            (newest.current === null
              ? Date.now() - Date.parse(n.time) < 60000
              : n.id > newest.current) &&
            (n.kind !== "instant" || n.host) &&
            !(
              n.kind === "message" &&
              document.querySelector(
                '[data-chat="' + n.meetingId + '"][data-bottom="true"]',
              )
            ),
        );
        const latest =
          incoming.find((n) => n.kind === "instant") ?? incoming[0];
        setToast((prev) => {
          const active =
            prev &&
            data.items.some(
              (n: Notice) =>
                n.id === prev.id && !n.read && (n.kind !== "instant" || n.host),
            )
              ? prev
              : undefined;
          if (active?.kind === "instant" && latest?.kind !== "instant")
            return active;
          return latest ?? active;
        });
        newest.current = data.items[0]?.id || 0;
      } catch {
        // Retry on the next refresh.
      } finally {
        busy = false;
        if (again && !disposed) {
          again = false;
          void refresh();
        }
      }
    }
    const events = ["messagesRead", "online", "chatMounted", "inboxRefresh"];
    events.forEach((e) => window.addEventListener(e, refresh));
    function onPush(event: MessageEvent) {
      if (event.data === "inboxRefresh") {
        void refresh();
        window.dispatchEvent(new Event("chatRefresh"));
      }
    }
    navigator.serviceWorker?.addEventListener("message", onPush);
    window.addEventListener("presence-change", refresh);
    void refresh();
    const timer = setInterval(refresh, 4000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      events.forEach((e) => window.removeEventListener(e, refresh));
      clearInterval(timer);
      navigator.serviceWorker?.removeEventListener("message", onPush);
      window.removeEventListener("presence-change", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [signedIn, open]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(undefined),
      toast.kind === "instant" ? 30000 : 6500,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!open || !signedIn || !key) return;
    let closed = false,
      timer: number;
    async function inspect() {
      clearTimeout(timer);
      if (document.hidden || closed) return;
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        const sub = await reg?.pushManager?.getSubscription();
        if (!sub || Notification.permission !== "granted") {
          if (!closed) {
            setSubscribed(false);
            setTest(undefined);
          }
          return;
        }
        const res = await post("/api/push/test", {
          endpoint: sub.endpoint,
          action: "status",
        });
        if (!res.ok) throw Error();
        const { device } = await res.json();
        if (closed) return;
        setSubscribed(!!device);
        setTest(device?.testAt ? device : undefined);
        if (device?.testAt && Date.now() - Date.parse(device.testAt) < 60000)
          timer = window.setTimeout(inspect, 4000);
      } catch {
        if (!closed)
          setStatus(
            ko
              ? "기기 연결을 확인하지 못했습니다. 알림함을 다시 열어 주세요."
              : "Reopen notifications to check the device connection.",
          );
      } finally {
        if (!closed) setChecking(false);
      }
    }
    setChecking(true);
    void inspect();
    document.addEventListener("visibilitychange", inspect);
    return () => {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", inspect);
    };
  }, [open, signedIn, key, pending, ko, subscribed]);

  async function startTest() {
    setBusy(true);
    setStatus("");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) throw Error();
      const res = await post("/api/push/test", {
        action: "start",
        endpoint: sub.endpoint,
        english: !ko,
      });
      if (!res.ok) throw Error();
      setStatus(
        ko
          ? "이제 화면을 잠그거나 앱을 닫으세요. 약 20초 뒤부터 두 알림이 차례로 도착합니다."
          : "Lock the screen or close the app now. Two samples start in about 20 seconds.",
      );
    } catch {
      setStatus(
        ko
          ? "테스트를 예약하지 못했습니다. 등록 상태를 확인하고 1분 뒤 다시 시도하세요."
          : "Check your subscription and retry in a minute.",
      );
    } finally {
      setPending((v) => !v);
      setBusy(false);
    }
  }
  const testAge = test ? Date.now() - Date.parse(test.testAt) : Infinity;
  function result(state: string) {
    switch (state) {
      case "shown":
        return ko ? "기기 표시 요청 성공" : "Device display request succeeded";
      case "accepted":
        return ko
          ? "푸시 서버 접수 · 표시 미확인"
          : "Provider accepted · display unconfirmed";
      case "failed":
        return ko ? "전송 실패" : "Send failed";
      case "blocked":
        return ko ? "기기 표시 실패" : "Display failed";
      default:
        return testAge > 60000
          ? ko
            ? "결과 미확인"
            : "Unconfirmed"
          : ko
            ? "전송 대기"
            : "Queued";
    }
  }
  async function enablePush() {
    setStatus("");
    setBusy(true);
    try {
      if (subscribed) {
        await stopPush();
        setTest(undefined);
        setSubscribed(false);
        return;
      }
      if (
        !("PushManager" in window) ||
        !("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted"
      ) {
        setStatus(
          /Android/i.test(navigator.userAgent)
            ? ko
              ? "휴대폰 설정 → 애플리케이션에서 BizConnect 알림을 허용하세요. 브라우저로 이용한다면 브라우저 알림과 사이트 알림도 확인하세요."
              : "Allow BizConnect notifications in Android settings. For web access, check browser and site permissions too."
            : ko
              ? "브라우저와 기기 설정에서 알림을 허용한 후 다시 시도하세요."
              : "Allow notifications in your browser and device settings, then try again.",
        );
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) await existing.unsubscribe();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(
          atob(
            key
              .replace(/-/g, "+")
              .replace(/_/g, "/")
              .padEnd(Math.ceil(key.length / 4) * 4, "="),
          ),
          (c) => c.charCodeAt(0),
        ),
      });
      const res = await post("/api/push", sub.toJSON());
      if (!res.ok) {
        await sub.unsubscribe();
        throw Error();
      }
      setSubscribed(true);
    } catch {
      setStatus(
        ko
          ? "알림 설정에 실패했습니다. 브라우저 권한을 확인하세요."
          : "Check notification permissions and retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function read(id: number, through = false) {
    const res = await post("/api/notifications", { id, through });
    if (res.ok) window.dispatchEvent(new Event("inboxRefresh"));
    if (res.ok && through) {
      setUnread(0);
      setItems(items.map((n) => ({ ...n, read: true })));
    }
  }
  const title = signedIn
    ? ko
      ? "알림"
      : "Notifications"
    : ko
      ? "앱 설치"
      : "Install app";
  return (
    <>
      <button
        aria-label={title}
        className="relative rounded-xl p-2 hover:bg-slate-100"
        onClick={() => {
          setStatus("");
          setOpen(true);
          setToast(undefined);
          panel.current?.showModal();
        }}
      >
        {signedIn ? <Bell size={19} /> : <Download size={19} />}
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-1 rounded-full bg-rose-600 text-white text-xs px-1.5 font-bold">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <dialog
        ref={panel}
        onClose={() => setOpen(false)}
        className="notice-panel m-auto w-[92vw] max-w-md max-h-[85dvh] rounded-2xl text-slate-900 backdrop:bg-slate-950/40 p-5 shadow-md"
      >
        <div className="notice-title flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <button
            aria-label={ko ? "닫기" : "Close"}
            onClick={() => panel.current?.close()}
            className="p-2"
          >
            <X size={20} />
          </button>
        </div>
        {signedIn && (
          <div className="mb-4">
            <div className="flex justify-between text-sm font-bold mb-2">
              {key ? (
                <button
                  disabled={busy || checking || appleTab}
                  onClick={enablePush}
                  className="text-blue-700"
                >
                  {subscribed
                    ? ko
                      ? "기기 알림 끄기"
                      : "Disable push"
                    : ko
                      ? "기기 알림 켜기"
                      : "Enable push"}
                </button>
              ) : (
                <span>{ko ? "앱 내 알림" : "In-app notifications"}</span>
              )}
              {unread > 0 && items[0] && (
                <button onClick={() => read(items[0].id, true)}>
                  {ko ? "모두 읽음" : "Mark all read"}
                </button>
              )}
            </div>
            {key && (
              <div className="text-xs leading-5 rounded-xl bg-slate-50 p-3 mb-2 text-slate-700">
                {appleTab ? (
                  ko ? (
                    "iPhone에서는 Safari 공유 → 홈 화면에 추가 후 홈 화면 아이콘으로 열어 주세요."
                  ) : (
                    "In Safari, use Share → Add to Home Screen, then launch the icon."
                  )
                ) : subscribed ? (
                  <>
                    <p>
                      {ko
                        ? "이 기기에만 새 채팅과 미팅 초대 테스트를 보냅니다. 로그아웃하지 마세요."
                        : "Send sample chat and invitation alerts to this device only. Stay signed in."}
                    </p>
                    <button
                      disabled={busy || checking || testAge < 60000}
                      className="my-2 py-2 px-3 rounded-lg bg-blue-700 text-white disabled:bg-slate-500 font-semibold"
                      onClick={startTest}
                    >
                      {ko ? "20초 후 알림 테스트" : "Test push in 20 seconds"}
                    </button>
                    {test && (
                      <div>
                        <time>
                          {new Date(test.testAt).toLocaleString(
                            ko ? "ko-KR" : "en-US",
                          )}
                        </time>
                        <p>
                          {ko ? "채팅" : "Chat"} · {result(test.testChat)}
                        </p>
                        <p>
                          {ko ? "미팅 초대" : "Invitation"} ·{" "}
                          {result(test.testInvite)}
                        </p>
                        <p>
                          {ko
                            ? "잠금화면에서 보였는지는 직접 확인해 주세요."
                            : "Check actual visibility on your lock screen."}
                        </p>
                      </div>
                    )}
                  </>
                ) : ko ? (
                  "이 기기에서 알림을 허용해 주세요. 차단했다면 브라우저와 휴대폰의 알림 설정을 확인하세요."
                ) : (
                  "Allow notifications in your browser and device settings."
                )}
              </div>
            )}
            <label className="block rounded-xl border border-slate-200 p-3 my-3 text-sm font-semibold">
              {ko ? "이 기기의 팝업과 알림음" : "Pop-ups and sounds on this device"}
              <select className="block w-full rounded-lg bg-slate-100 p-2 my-2 text-[#101458]"
                value={mode} disabled={saving} onChange={e => changeMode(e.target.value as AlertMode)}>
                <option value="all">{ko ? "모든 알림" : "All alerts"}</option>
                <option value="invites">{ko ? "화상 미팅 초대만" : "Video invitations only"}</option>
                <option value="quiet">{mode === "quiet" ? new Date(until).toLocaleTimeString(ko ? "ko" : "en", {hour:"numeric",minute:"2-digit"}) + (ko ? "까지 무음" : " · resume all") : ko ? "1시간 무음 후 전체 알림" : "Mute for 1 hour, then resume all"}</option>
              </select>
              <span className="block text-xs leading-5 font-normal text-slate-600">
                {ko ? "무음 알림도 알림함에 남습니다. 기기 팝업과 소리는 시스템 설정에 따라 달라집니다. 테스트 알림은 제외됩니다." : "Silent alerts stay in your inbox. System settings control banners and sounds. Tests bypass this filter."}
              </span>
            </label>
            <p role="status" className="text-sm">
              {status}
            </p>
            {!items.length && (
              <p className="text-sm py-5 text-slate-500">
                {ko ? "새 알림이 없습니다." : "No notifications yet."}
              </p>
            )}
            {open &&
              items.map((n) => (
                <a
                  key={n.id}
                  href={n.url}
                  onClick={() => {
                    if (n.kind !== "message") void read(n.id);
                  }}
                  className={`block border-b border-slate-100 py-3 text-sm ${n.read ? "text-slate-500" : "font-bold text-blue-800"}`}
                >
                  {n.host && n.host + " · "}
                  {labels[n.kind]?.[ko ? 0 : 1]}
                  <time className="block text-xs text-slate-500 mt-1">
                    {new Date(n.time).toLocaleString(ko ? "ko-KR" : "en-US")}
                  </time>
                </a>
              ))}
          </div>
        )}
        {standalone ? null : install ? (
          <button
            className="w-full bg-blue-700 text-white py-3 rounded-xl font-semibold"
            onClick={async () => {
              await install.prompt();
              setInstall(undefined);
            }}
          >
            {ko ? "BizConnect 앱 설치" : "Install BizConnect"}
          </button>
        ) : (
          <p className="text-sm text-slate-600">
            {ko
              ? "앱 설치는 브라우저 메뉴에서 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택하세요. iPhone에서는 Safari 공유 메뉴를 이용하세요."
              : "Choose Install app or Add to Home Screen in the browser menu. On iPhone, open Safari’s Share menu."}
          </p>
        )}
      </dialog>
      {!open &&
        toast &&
        (mode === "all" || (mode === "invites" && ["instant", "invitation"].includes(toast.kind))) &&
        createPortal(
          <div className="fixed right-[4vw] bottom-[max(20px,env(safe-area-inset-bottom))] z-[60] flex items-center max-w-[92vw] rounded-xl bg-[#101458] text-white shadow-md text-sm font-bold">
            <a
              role="status"
              href={toast.url}
              onClick={() => {
                if (toast.kind !== "message") void read(toast.id);
              }}
              className="p-4 break-words min-w-0"
            >
              <span className="block text-xs text-teal-200 mb-1">BizConnect</span>
              {toast.host && toast.host + " · "}
              {labels[toast.kind]?.[ko ? 0 : 1]} ↗
            </a>
            <button
              type="button"
              aria-label={ko ? "알림 닫기" : "Dismiss notification"}
              onClick={() => setToast(undefined)}
              className="shrink-0 grid place-items-center size-11 rounded-xl hover:bg-white/15"
            >
              <X size={17} />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

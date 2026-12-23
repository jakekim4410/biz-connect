"use client";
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
  const [key, setKey] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const newest = useRef<number | null>(null);
  const panel = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    function offer(e: Event) {
      e.preventDefault();
      setInstall(e as InstallEvent);
    }
    window.addEventListener("beforeinstallprompt", offer);
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js")
        .then(async (reg) => {
          const sub = await reg.pushManager?.getSubscription();
          setSubscribed(!!sub);
        })
        .catch(() => {});
    }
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

  async function enablePush() {
    setStatus("");
    setBusy(true);
    try {
      if (subscribed) {
        await stopPush();
        setSubscribed(false);
        return;
      }
      if (
        !("PushManager" in window) ||
        !("Notification" in window) ||
        (await Notification.requestPermission()) !== "granted"
      ) {
        setStatus(
          ko
            ? "홈 화면에 앱을 설치하고 기기 설정에서 알림을 허용하세요."
            : "Install to your home screen and allow notifications.",
        );
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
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
          setOpen(true);
          setToast(undefined);
          panel.current?.showModal();
        }}
      >
        {signedIn ? <Bell size={19} /> : <Download size={19} />}
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-1 rounded-full bg-rose-600 text-white text-[10px] px-1.5 font-bold">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <dialog
        ref={panel}
        onClose={() => setOpen(false)}
        className="m-auto w-[92vw] max-w-md max-h-[85dvh] rounded-2xl text-slate-900 backdrop:bg-slate-950/40 p-5 shadow-xl"
      >
        <div className="flex items-center justify-between mb-3">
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
                  disabled={busy}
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
        {install ? (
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
      {!open && toast && (
        <a
          role="status"
          href={toast.url}
          onClick={() => {
            if (toast.kind !== "message") void read(toast.id);
          }}
          className="fixed top-[72px] right-[4vw] w-fit max-w-[92vw] rounded-xl bg-[#101458] text-white p-4 shadow-xl text-sm font-bold"
        >
          {toast.host && toast.host + " · "}
          {labels[toast.kind]?.[ko ? 0 : 1]} ↗
        </a>
      )}
    </>
  );
}

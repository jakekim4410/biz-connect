"use client";
import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type FormEventHandler,
} from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function WorkDialog({
  title,
  close,
  children,
  actions,
  onSubmit,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  actions?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { locale } = useI18n();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const content = (
    <>
      <header>
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          aria-label={locale === "ko" ? "닫기" : "Close"}
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      <div className="work-body">{children}</div>
      {actions && <footer>{actions}</footer>}
    </>
  );
  return (
    <dialog
      ref={ref}
      className="work-dialog"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {onSubmit ? (
        <form onSubmit={onSubmit}>{content}</form>
      ) : (
        <div>{content}</div>
      )}
    </dialog>
  );
}

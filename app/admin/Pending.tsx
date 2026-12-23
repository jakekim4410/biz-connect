"use client";
import { useLinkStatus } from "next/link";
import s from "./operations.module.css";
export default function Pending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <i className={s.pending} role="status" aria-label="불러오는 중" />
  ) : null;
}

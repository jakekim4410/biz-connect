"use client";
import directory from "./directory.module.css";
import { minutesBetween } from "@/lib/meetingTime";
import DurationSelect from "@/components/DurationSelect";
import { useState, useMemo } from "react";
import {
  deleteUser,
  updateUserAdmin,
  deleteTimeSlot,
  updateTimeSlotLocation,
  updateMeetingStatus,
  updateMeetingLocation,
  updateMeetingDateTime,
  approveUserQuickly,
} from "./actions";
import {
  Trash2,
  MapPin,
  Save,
  X,
  Edit2,
  Search,
  RotateCcw,
  ShieldCheck,
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  Ban,
  Check,
  Download,
  Building2,
  Target,
  FileSearch,
  Award,
  Globe,
  Sparkles,
  TrendingUp,
  Lightbulb,
  Briefcase,
  FileText,
  Mail,
  Phone,
  User as UserIcon,
} from "lucide-react";

export default function AdminClient({
  activeTab,
  users,
  timeSlots,
  meetings,
}: any) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedOnePager, setSelectedOnePager] = useState<any>(null); // 원페이저 모달 상태

  // 필터 상태
  const [filterUser, setFilterUser] = useState("");
  const [slotSubFilter, setSlotSubFilter] = useState("ALL");
  const [slotDateFilter, setSlotDateFilter] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [filterBuyer, setFilterBuyer] = useState("");
  const [filterSeller, setFilterSeller] = useState("");
  const [matchStatusFilter, setMatchStatusFilter] = useState("ALL");

  const formatDate = (date: any) =>
    date ? new Date(date).toISOString().split("T")[0] : "";
  const formatTime = (date: any) =>
    date
      ? new Date(date).toLocaleTimeString("en-GB", {
          timeZone: "UTC",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  const pendingUsers = users.filter(
    (u: any) => u.approvalStatus === "PENDING",
  ).length;
  const [memberStatus, setMemberStatus] = useState("");
  const [memberRole, setMemberRole] = useState("");
  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u: any) =>
          (!memberStatus || memberStatus === u.approvalStatus) &&
          (!memberRole || memberRole === u.role) &&
          [u.companyName, u.name, u.email, u.phone].some((v) =>
            v?.toLowerCase().includes(filterUser.trim().toLowerCase()),
          ),
      ),
    [users, memberStatus, memberRole, filterUser],
  );

  const filteredSlots = useMemo(
    () =>
      timeSlots.filter((s: any) => {
        const d = formatDate(s.startTime);
        return (
          (slotDateFilter === "" || d === slotDateFilter) &&
          (slotSubFilter === "ALL" ||
            (slotSubFilter === "OPEN"
              ? s.status === "OPEN"
              : s.status === "MATCHED"))
        );
      }),
    [timeSlots, slotSubFilter, slotDateFilter],
  );

  const filteredMeetings = useMemo(
    () =>
      meetings.filter((m: any) => {
        const d = formatDate(m.timeSlot?.startTime);
        const dateMatch = filterDate === "" || d === filterDate;
        const buyerMatch =
          !filterBuyer || m.buyer?.companyName?.includes(filterBuyer);
        const sellerMatch =
          !filterSeller || m.seller?.companyName?.includes(filterSeller);

        let statusMatch = true;
        if (matchStatusFilter === "PENDING")
          statusMatch = m.status === "PENDING";
        if (matchStatusFilter === "CONFIRMED")
          statusMatch = m.status === "ACCEPTED" || m.status === "CONFIRMED";
        if (matchStatusFilter === "REJECTED")
          statusMatch = m.status === "REJECTED" || m.status === "CANCELLED";

        return dateMatch && buyerMatch && sellerMatch && statusMatch;
      }),
    [meetings, filterDate, filterBuyer, filterSeller, matchStatusFilter],
  );

  // --- 엑셀 다운로드 함수들 (한영 병기 및 URL 추가) ---
  const downloadUsersExcel = async () => {
    const XLSX = await import("xlsx");
    const data = filteredUsers.map((u: any) => ({
      "가입일 (Joined Date)": new Date(u.createdAt).toLocaleDateString(),
      "회사명 (Company Name)": u.companyName || "-",
      "이름 (Name)": u.name,
      "연락처 (Contact)": u.phone || "-",
      "이메일 (Email)": u.email,
      "직함 (Job Title)": u.jobTitle || "-",
      "계정 유형 (Role)": u.role,
      "승인 상태 (Status)": u.approvalStatus,
      "권한 (Permission)": u.isMaster ? "MASTER" : "MEMBER",
      "피치덱 링크 (Pitch Deck URL)": u.onePager?.pitchDeckUrl || "미등록",
      "웹사이트 (Website URL)": u.onePager?.websiteUrl || "미등록",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users_DB");
    XLSX.writeFile(wb, `Admin_Users_${formatDate(new Date())}.xlsx`);
  };

  const downloadSlotsExcel = async () => {
    const XLSX = await import("xlsx");
    const data = filteredSlots.map((s: any) => ({
      "날짜 (Date)": formatDate(s.startTime),
      "시간 (Time)": formatTime(s.startTime),
      "개설 기업 (Host Company)": (s.buyer ?? s.seller)?.companyName || "N/A",
      "개설 담당자 (Host Name)": (s.buyer ?? s.seller)?.name || "-",
      "지정 장소 (Location)": s.location || "미지정",
      "슬롯 상태 (Status)":
        s.status === "OPEN" ? "신청 가능 (OPEN)" : "매칭 완료 (MATCHED)",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Slots_DB");
    XLSX.writeFile(wb, `Admin_Slots_${formatDate(new Date())}.xlsx`);
  };

  const downloadMeetingsExcel = async () => {
    const XLSX = await import("xlsx");
    const data = filteredMeetings.map((m: any) => ({
      "미팅 일자 (Meeting Date)": formatDate(m.timeSlot?.startTime),
      "미팅 시간 (Meeting Time)": formatTime(m.timeSlot?.startTime),
      "셀러/신청자 (Seller Company)": m.seller?.companyName || "-",
      "바이어/수락자 (Buyer Company)": m.buyer?.companyName || "-",
      "확정 장소 (Location)": m.location || m.timeSlot?.location || "미지정",
      "미팅 상태 (Status)": m.status,
      "셀러 피치덱 링크 (Seller Pitch Deck URL)":
        m.seller?.onePager?.pitchDeckUrl || "미등록",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Meetings_DB");
    XLSX.writeFile(wb, `Admin_Meetings_${formatDate(new Date())}.xlsx`);
  };

  const startEditing = (item: any) => {
    setEditingId(item.id);
    setEditForm({
      ...item,
      duration: item.timeSlot
        ? minutesBetween(item.timeSlot.startTime, item.timeSlot.endTime)
        : 30,
      tempDate: formatDate(item.timeSlot?.startTime),
      tempTime: formatTime(item.timeSlot?.startTime),
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleUserUpdate = async (id: number) => {
    setIsProcessing(true);
    const res = await updateUserAdmin(id, editForm);
    setIsProcessing(false);
    if (res.success) {
      setEditingId(null);
      alert("회원 정보가 성공적으로 수정되었습니다.");
    } else alert(res.error);
  };

  const handleQuickApprove = async (id: number) => {
    if (!confirm("이 유저를 즉시 승인하시겠습니까?")) return;
    setIsProcessing(true);
    const res = await approveUserQuickly(id);
    setIsProcessing(false);
    if (res.success) alert("승인 처리가 완료되었습니다.");
    else alert("처리에 실패했습니다.");
  };

  const handleMeetingUpdate = async (id: number) => {
    try {
      if (editForm.timeSlotId) {
        const result = await updateMeetingDateTime(
          editForm.timeSlotId,
          editForm.tempDate,
          editForm.tempTime,
          editForm.duration,
        );
        if (!result.success) return alert(result.error);
      }
      const place=await updateMeetingLocation(id, editForm.location || "");
      if(!place.success)return alert(place.error);
      const state=await updateMeetingStatus(id, editForm.status);
      if(!state.success)return alert(state.error);
      setEditingId(null);
      alert("매칭 정보가 수정되었습니다.");
    } catch (error) {
      alert("수정 처리 중 오류가 발생했습니다.");
    }
  };

  const handleViewOnePager = (u: any) => {
    if (!u.onePager) {
      alert(
        "해당 스타트업(SELLER)은 아직 원페이저 프로필을 등록하지 않았습니다.",
      );
      return;
    }
    setSelectedOnePager({ ...u.onePager, user: u });
  };

  const statusTitles: Record<string, string> = {
    PENDING: "대기",
    ACCEPTED: "승인",
    CONFIRMED: "확정",
    REJECTED: "거절",
    CANCELLED: "취소",
  };

  return (
    <div
      className={`space-y-5 md:space-y-6 pb-20 font-pretendard text-[#121926] text-left relative ${isProcessing ? "opacity-50 pointer-events-none transition-opacity" : ""}`}
    >
      <section>
        {activeTab === "users" && (
          <div className={directory.list}>
            <header>
              <div>
                <h2>가입 회원 관리</h2>
                <p>
                  검색 결과 {filteredUsers.length}명 · 전체 승인 대기{" "}
                  {pendingUsers}명
                </p>
              </div>
              <button onClick={downloadUsersExcel}>
                <Download size={16} /> EXCEL 내보내기
              </button>
            </header>
            <div className={directory.search}>
              <input
                type="search"
                aria-label="회원 검색"
                placeholder="이름, 회사, 이메일, 전화번호 검색"
                value={filterUser}
                onChange={(e) => setFilterUser(e.target.value)}
              />
              <select
                aria-label="승인 상태"
                value={memberStatus}
                onChange={(e) => setMemberStatus(e.target.value)}
              >
                <option value="">모든 상태</option>
                <option value="APPROVED">승인 완료</option>
                <option value="PENDING">승인 대기</option>
                <option value="REJECTED">거절</option>
              </select>
              <select
                aria-label="회원 유형"
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value)}
              >
                <option value="">모든 유형</option>
                <option value="SELLER">셀러</option>
                <option value="BUYER">멘토 · 바이어</option>
                <option value="ADMIN">관리자</option>
              </select>
            </div>
            {!filteredUsers.length && (
              <p className="py-10 text-center">
                검색 조건에 맞는 회원이 없습니다.
              </p>
            )}
            {filteredUsers.map((u: any) =>
              editingId === u.id ? (
                <form
                  key={u.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleUserUpdate(u.id);
                  }}
                >
                  <label>
                    회사명
                    <input
                      value={editForm.companyName || ""}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          companyName: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label>
                    이름
                    <input
                      required
                      value={editForm.name || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, name: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    권한
                    <select
                      value={String(editForm.isMaster)}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          isMaster: e.target.value === "true",
                        })
                      }
                    >
                      <option value="true">대표 담당자</option>
                      <option value="false">일반 회원</option>
                    </select>
                  </label>
                  <label>
                    상태
                    <select
                      value={editForm.approvalStatus}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          approvalStatus: e.target.value,
                        })
                      }
                    >
                      <option value="APPROVED">승인 완료</option>
                      <option value="PENDING">승인 대기</option>
                      <option value="REJECTED">거절</option>
                    </select>
                  </label>
                  <label>
                    유형
                    <select
                      value={editForm.role}
                      onChange={(e) =>
                        setEditForm({ ...editForm, role: e.target.value })
                      }
                    >
                      <option value="SELLER">셀러</option>
                      <option value="BUYER">멘토 · 바이어</option>
                      <option value="ADMIN">관리자</option>
                    </select>
                  </label>
                  <div className={directory.actions}>
                    <button
                      type="submit"
                      disabled={isProcessing}
                      className={directory.primary}
                    >
                      저장
                    </button>
                    <button type="button" onClick={cancelEditing}>
                      취소
                    </button>
                  </div>
                </form>
              ) : (
                <article key={u.id}>
                  <div>
                    <strong>{u.name}</strong>
                    <p>{u.companyName}</p>
                  </div>
                  <div>
                    {u.email}
                    <p>{u.phone}</p>
                  </div>
                  <div>
                    {u.role === "BUYER"
                      ? "멘토 · 바이어"
                      : u.role === "ADMIN"
                        ? "관리자"
                        : "셀러"}
                    <p>{u.isMaster ? "대표 담당자" : "일반 회원"}</p>
                  </div>
                  <span data-state={u.approvalStatus}>
                    {u.approvalStatus === "PENDING"
                      ? "승인 대기"
                      : u.approvalStatus === "APPROVED"
                        ? "승인 완료"
                        : "거절"}
                  </span>
                  <div className={directory.actions}>
                    {u.approvalStatus === "PENDING" && (
                      <button
                        className={directory.primary}
                        onClick={() => handleQuickApprove(u.id)}
                      >
                        즉시 승인
                      </button>
                    )}
                    {u.role === "SELLER" && u.onePager && (
                      <button onClick={() => handleViewOnePager(u)}>
                        기업 소개
                      </button>
                    )}
                    <button onClick={() => startEditing(u)}>수정</button>
                    <button
                      className={directory.delete}
                      onClick={() =>
                        confirm(
                          u.name + " 회원 계정을 영구 삭제하시겠습니까?",
                        ) && deleteUser(u.id)
                      }
                    >
                      삭제
                    </button>
                  </div>
                </article>
              ),
            )}
          </div>
        )}
        {activeTab === "reservations" && (
          <div className={directory.list}>
            <header>
              <div>
                <h2>상담 슬롯 관리</h2>
                <p>시간대 UTC · {filteredSlots.length}건</p>
              </div>
              <button onClick={downloadSlotsExcel}>
                <Download size={16} /> EXCEL 내보내기
              </button>
            </header>
            <div className={directory.search}>
              <select
                aria-label="슬롯 상태"
                value={slotSubFilter}
                onChange={(e) => setSlotSubFilter(e.target.value)}
              >
                <option value="ALL">전체 상태</option>
                <option value="OPEN">신청 가능</option>
                <option value="MATCHED">매칭 완료</option>
              </select>
              <input
                aria-label="상담일"
                type="date"
                value={slotDateFilter}
                onChange={(e) => setSlotDateFilter(e.target.value)}
              />
              <button
                onClick={() => {
                  setSlotSubFilter("ALL");
                  setSlotDateFilter("");
                }}
              >
                초기화
              </button>
            </div>
            {filteredSlots.map((slot: any) => {
              const owner =
                slot.slotOwner === "SELLER" ? slot.seller : slot.buyer;
              return (
                <article key={slot.id} className={directory.slot}>
                  <div>
                    <strong>
                      {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                    </strong>
                    <p>{formatDate(slot.startTime)}</p>
                  </div>
                  <div>
                    {owner?.companyName}
                    <p>{owner?.name}</p>
                  </div>
                  <div>
                    <input
                      aria-label="슬롯 장소"
                      placeholder="장소 입력"
                      defaultValue={slot.location || ""}
                      onBlur={async (e) => {
                        if (e.target.value !== (slot.location || "")) {
                          const result = await updateTimeSlotLocation(
                            slot.id,
                            e.target.value,
                          );
                          if (!result.success)
                            alert("장소를 저장하지 못했습니다.");
                        }
                      }}
                    />
                  </div>
                  <span data-state={slot.status === "OPEN" ? "APPROVED" : ""}>
                    {slot.status === "OPEN"
                      ? "신청 가능"
                      : slot.status === "MATCHED"
                        ? "매칭 완료"
                        : slot.status === "CLOSED"
                          ? "마감"
                          : "취소"}
                  </span>
                  <div className={directory.actions}>
                    <button
                      className={directory.delete}
                      onClick={() =>
                        confirm("이 슬롯을 영구 삭제하시겠습니까?") &&
                        deleteTimeSlot(slot.id)
                      }
                    >
                      슬롯 삭제
                    </button>
                  </div>
                </article>
              );
            })}
            {!filteredSlots.length && (
              <p className="text-center py-10">조건에 맞는 슬롯이 없습니다.</p>
            )}
          </div>
        )}
        {activeTab === "matches" && (
          <div className={directory.list}>
            <header>
              <div>
                <h2>미팅 매칭 관리</h2>
                <p>시간대 UTC · {filteredMeetings.length}건</p>
              </div>
              <button onClick={downloadMeetingsExcel}>
                <Download size={16} /> EXCEL 내보내기
              </button>
            </header>
            <div className={directory.search + " " + directory.filters}>
              <input
                aria-label="바이어 검색"
                placeholder="바이어 검색"
                value={filterBuyer}
                onChange={(e) => setFilterBuyer(e.target.value)}
              />
              <input
                aria-label="셀러 검색"
                placeholder="셀러 검색"
                value={filterSeller}
                onChange={(e) => setFilterSeller(e.target.value)}
              />
              <input
                aria-label="미팅 일자"
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
              />
              <select
                aria-label="매칭 상태"
                value={matchStatusFilter}
                onChange={(e) => setMatchStatusFilter(e.target.value)}
              >
                <option value="ALL">전체 상태</option>
                <option value="PENDING">검토 중</option>
                <option value="CONFIRMED">승인 · 확정</option>
                <option value="REJECTED">거절 · 취소</option>
              </select>
              <button
                onClick={() => {
                  setFilterDate("");
                  setFilterBuyer("");
                  setFilterSeller("");
                  setMatchStatusFilter("ALL");
                }}
              >
                초기화
              </button>
            </div>
            {filteredMeetings.map((m: any) =>
              m.id === editingId ? (
                <form
                  key={m.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleMeetingUpdate(m.id);
                  }}
                >
                  {m.timeSlot && (
                    <>
                      <label>
                        날짜
                        <input
                          required
                          type="date"
                          value={editForm.tempDate}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              tempDate: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        시작 시간 (UTC)
                        <input
                          required
                          type="time"
                          value={editForm.tempTime}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              tempTime: e.target.value,
                            })
                          }
                        />
                      </label>
                      <DurationSelect
                        slot={editForm.timeSlot}
                        onChange={(duration) =>
                          setEditForm({ ...editForm, duration })
                        }
                      />
                    </>
                  )}
                  <label>
                    장소
                    <input
                      value={editForm.location || ""}
                      onChange={(e) =>
                        setEditForm({ ...editForm, location: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    상태
                    <select
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm({ ...editForm, status: e.target.value })
                      }
                    >
                      {Object.entries(statusTitles).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className={directory.actions}>
                    <button type="submit" className={directory.primary}>
                      저장
                    </button>
                    <button type="button" onClick={cancelEditing}>
                      취소
                    </button>
                  </div>
                </form>
              ) : (
                <article key={m.id} className={directory.slot}>
                  <div>
                    <strong>
                      {formatTime(m.timeSlot?.startTime) || "일정 미정"}
                    </strong>
                    <p>{formatDate(m.timeSlot?.startTime)}</p>
                  </div>
                  <div>
                    셀러 · {m.seller?.companyName}
                    <p>바이어 · {m.buyer?.companyName}</p>
                  </div>
                  <div>{m.location || m.timeSlot?.location || "장소 미정"}</div>
                  <span
                    data-state={
                      ["ACCEPTED", "CONFIRMED"].includes(m.status)
                        ? "APPROVED"
                        : m.status
                    }
                  >
                    {statusTitles[m.status] || m.status}
                  </span>
                  <div className={directory.actions}>
                    <button onClick={() => startEditing(m)}>매칭 수정</button>
                  </div>
                </article>
              ),
            )}
            {!filteredMeetings.length && (
              <p className="text-center py-10">조건에 맞는 매칭이 없습니다.</p>
            )}
          </div>
        )}
      </section>

      {/* --- 원페이저 상세 모달 (Admin 뷰어) --- */}
      {selectedOnePager && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 md:p-4 bg-slate-900/80 backdrop-blur-xl animate-in fade-in zoom-in-95 text-left">
          <div className="bg-white w-full max-w-5xl max-h-[98vh] md:max-h-[94vh] overflow-y-auto rounded-[30px] md:rounded-[50px] shadow-2xl relative scrollbar-hide border border-white/20">
            <div className="sticky top-0 bg-white/90 backdrop-blur-md px-5 py-4 md:px-8 md:py-6 border-b border-slate-100 flex justify-between items-center z-20">
              <div className="flex items-center gap-3 md:gap-4">
                <div className="p-2 md:p-3 bg-indigo-600 text-white rounded-[14px] md:rounded-2xl shadow-lg shadow-indigo-100">
                  <Award size={24} className="md:w-7 md:h-7" />
                </div>
                <div className="text-left">
                  <h3 className="text-lg md:text-2xl font-black text-slate-900 leading-none">
                    Business One-Pager (Admin View)
                  </h3>
                  <p className="text-[9px] md:text-xs font-black text-indigo-500 uppercase mt-1 md:mt-1.5 tracking-widest">
                    Detail Information View
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedOnePager(null)}
                className="p-2 md:p-3 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 rounded-full transition-all group"
              >
                <X size={20} className="md:w-6 md:h-6 group-active:scale-90" />
              </button>
            </div>

            <div className="p-6 md:p-12 space-y-10 md:space-y-12 text-left bg-slate-50/50">
              <div className="flex flex-col md:flex-row gap-6 md:gap-10 border-b border-slate-200/60 pb-10 md:pb-12">
                <div className="w-24 h-24 md:w-32 md:h-32 bg-slate-900 rounded-[24px] md:rounded-[40px] flex items-center justify-center text-white shrink-0 shadow-2xl">
                  <Building2 size={48} className="md:w-16 md:h-16" />
                </div>
                <div className="space-y-4 md:space-y-5 flex-1">
                  <div className="space-y-1">
                    <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight leading-tight">
                      {selectedOnePager.companyNameKr ||
                        selectedOnePager.user?.companyName}
                    </h2>
                    <p className="text-sm md:text-lg font-black text-slate-400 uppercase tracking-tighter">
                      {selectedOnePager.companyNameEn || "N/A"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-4 md:px-5 py-1.5 md:py-2 bg-indigo-600 text-white rounded-full text-[11px] md:text-xs font-black shadow-lg shadow-indigo-200">
                      {selectedOnePager.industrySector}
                    </span>
                    <span className="px-4 md:px-5 py-1.5 md:py-2 bg-slate-900 text-white rounded-full text-[11px] md:text-xs font-black shadow-lg shadow-slate-200">
                      {selectedOnePager.investmentStage}
                    </span>
                    <span className="px-4 md:px-5 py-1.5 md:py-2 bg-emerald-50 text-emerald-600 rounded-full text-[11px] md:text-xs font-black">
                      설립연도: {selectedOnePager.yearFounded || "-"}년
                    </span>
                    {selectedOnePager.ceoName && (
                      <span className="px-4 md:px-5 py-1.5 md:py-2 bg-amber-50 text-amber-600 rounded-full text-[11px] md:text-xs font-black">
                        대표: {selectedOnePager.ceoName}
                      </span>
                    )}
                  </div>
                  {selectedOnePager.websiteUrl && (
                    <a
                      href={selectedOnePager.websiteUrl}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 text-indigo-500 font-bold hover:text-indigo-700 hover:underline text-xs md:text-sm bg-indigo-50 px-3 py-1.5 rounded-lg w-fit transition-colors"
                    >
                      <Globe size={14} /> {selectedOnePager.websiteUrl}
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
                <div className="space-y-10">
                  <section className="bg-white p-6 md:p-8 rounded-[30px] shadow-sm border border-slate-100 space-y-4">
                    <h5 className="flex items-center gap-2 text-indigo-600 font-black text-xs md:text-sm uppercase tracking-widest border-b border-indigo-50 pb-3">
                      <Sparkles size={18} /> 주요 제품 및 서비스
                    </h5>
                    <p className="text-xl md:text-2xl font-black text-slate-800 leading-tight">
                      {selectedOnePager.productType}
                    </p>
                    <div className="bg-indigo-50/50 p-5 md:p-6 rounded-[20px] text-slate-600 text-sm leading-relaxed font-bold">
                      {selectedOnePager.solutionSummary}
                    </div>
                  </section>

                  <section className="bg-white p-6 md:p-8 rounded-[30px] shadow-sm border border-slate-100 space-y-4">
                    <h5 className="flex items-center gap-2 text-rose-500 font-black text-xs md:text-sm uppercase tracking-widest border-b border-rose-50 pb-3">
                      <Target size={18} /> 마켓 문제점 (Problem)
                    </h5>
                    <p className="text-[14px] md:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line font-medium">
                      {selectedOnePager.problem ||
                        "등록된 상세 정보가 없습니다."}
                    </p>
                  </section>
                </div>

                <div className="space-y-10">
                  <section className="bg-white p-6 md:p-8 rounded-[30px] shadow-sm border border-slate-100 space-y-4">
                    <h5 className="flex items-center gap-2 text-emerald-500 font-black text-xs md:text-sm uppercase tracking-widest border-b border-emerald-50 pb-3">
                      <TrendingUp size={18} /> 성과 및 지표 (Traction)
                    </h5>
                    <p className="text-[14px] md:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line font-medium">
                      {selectedOnePager.traction ||
                        "등록된 상세 정보가 없습니다."}
                    </p>
                  </section>

                  <section className="bg-white p-6 md:p-8 rounded-[30px] shadow-sm border border-slate-100 space-y-4">
                    <h5 className="flex items-center gap-2 text-amber-500 font-black text-xs md:text-sm uppercase tracking-widest border-b border-amber-50 pb-3">
                      <Lightbulb size={18} /> 해결 방안 (Solution)
                    </h5>
                    <p className="text-[14px] md:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line font-medium">
                      {selectedOnePager.solution ||
                        "등록된 상세 정보가 없습니다."}
                    </p>
                  </section>

                  <section className="bg-white p-6 md:p-8 rounded-[30px] shadow-sm border border-slate-100 space-y-4">
                    <h5 className="flex items-center gap-2 text-blue-500 font-black text-xs md:text-sm uppercase tracking-widest border-b border-blue-50 pb-3">
                      <Briefcase size={18} /> 비즈니스 모델 (Biz Model)
                    </h5>
                    <p className="text-[14px] md:text-[15px] text-slate-600 leading-relaxed whitespace-pre-line font-medium">
                      {selectedOnePager.bizModel ||
                        "등록된 상세 정보가 없습니다."}
                    </p>
                  </section>
                </div>
              </div>

              <div className="pt-8 md:pt-12 flex flex-col sm:flex-row gap-3 md:gap-4">
                {selectedOnePager.pitchDeckUrl && (
                  <a
                    href={selectedOnePager.pitchDeckUrl}
                    target="_blank"
                    className="flex-[2] flex items-center justify-center gap-2 bg-slate-900 text-white py-4 md:py-5 rounded-[20px] md:rounded-[24px] font-black text-sm md:text-base shadow-xl hover:bg-indigo-600 transition-all active:scale-[0.98]"
                  >
                    <FileText size={20} /> Pitch Deck (PDF) 다운로드
                  </a>
                )}
                <button
                  onClick={() => setSelectedOnePager(null)}
                  className="flex-1 py-4 md:py-5 bg-white border-2 border-slate-200 text-slate-600 rounded-[20px] md:rounded-[24px] font-black text-sm md:text-base hover:bg-slate-50 transition-all shadow-sm"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 스크롤바 CSS */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .custom-scrollbar::-webkit-scrollbar { height: 6px; width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f8fafc; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
      `,
        }}
      />
    </div>
  );
}

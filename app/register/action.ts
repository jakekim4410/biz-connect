"use server";

import { notify } from "@/lib/notify";
import { pendingSocial, clearSocial } from "@/lib/social";
import {activeDb,isPractice} from "@/lib/practice";
import bcrypt from "bcryptjs";
import { sendRegistrationReceivedEmail, sendJoinRequestEmail } from "@/lib/email";

// 1. 유사 회사명 존재 여부 확인 — 마스터 이름(한글/영문) + 회사 영문명 포함
export async function checkExistingCompanyAction(companyName: string) {
  const db=await activeDb();
  if (!companyName || companyName.length < 2) return [];
  try {
    const existingCompanies = await db.user.findMany({
      where: {
        companyName: { contains: companyName, mode: 'insensitive' },
        isMaster: true,
      },
      orderBy: { createdAt: 'asc' },
      select: {
        companyName: true,
        companyNameEn: true,
        name: true,
        nameEn: true,
        role: true,
        onePager: true,
        businessNumber: true,
      },
    });
    return Array.from(new Map(existingCompanies.map((item: any) => [item.companyName, item])).values());
  } catch (e) {
    console.error("회사 검색 에러:", e);
    return [];
  }
}

// 2. 사업자등록번호로 동일 회사 존재 여부 확인
export async function checkExistingBusinessNumberAction(businessNumber: string) {
  const db=await activeDb();
  if (!businessNumber || businessNumber.length < 5) return null;
  try {
    return await db.user.findFirst({
      where: { businessNumber },
      orderBy: { createdAt: 'asc' },
      select: { companyName: true, name: true, role: true },
    });
  } catch (e) {
    console.error("사업자 검색 에러:", e);
    return null;
  }
}

// 3. 이메일 중복 확인
export async function checkExistingEmailAction(email: string) {
  const db=await activeDb();
  if (!email) return false;
  try {
    const existingUser = await db.user.findUnique({ where: { email }, select: { id: true } });
    if(existingUser) return true;
    const account = await db.signupAccount.findUnique({where:{email:email.trim().toLowerCase()}});
    if(!account) return false;
    const session=await pendingSocial();
    return session?.purpose!=="member" || session.provider!==account.provider || session.subject!==account.subject;
  } catch (e) {
    console.error("이메일 중복 확인 에러:", e);
    return false;
  }
}

// 4. 회원가입 처리
export async function registerUserAction(formData: FormData) {
  const db=await activeDb();
  const email             = formData.get("email") as string;
  const phone             = formData.get("phone") as string;
  const password          = formData.get("password") as string;
  const name              = formData.get("name") as string;
  const nameEn            = formData.get("nameEn") as string || "";
  let   companyName       = formData.get("companyName") as string;
  const companyNameEn     = formData.get("companyNameEn") as string || "";
  const ceoNameKo         = formData.get("ceoNameKo") as string || "";
  const ceoNameEn         = formData.get("ceoNameEn") as string || "";
  const jobTitle          = formData.get("jobTitle") as string;
  const jobTitleEn        = formData.get("jobTitleEn") as string || "";   // ✅ 추가
  const role              = formData.get("role") as string;
  const userType          = formData.get("userType") as string;
  const userTypeDetail    = formData.get("userTypeDetail") as string;
  const preferredPartners = formData.get("preferredPartners") as string;
  const businessNumber    = formData.get("businessNumber") as string;
  const privacyConsent    = formData.get("privacyConsent") === "true";
  const isMasterFlow      = formData.get("isMasterFlow") === "true";
  const locale            = (formData.get("locale") as string) || "ko";
  const primaryRegion     = (formData.get("primaryRegion") as string) || null;
  const secondaryRegion   = (formData.get("secondaryRegion") as string) || null;

  // SELLER 전용 필드
  const industrySector    = formData.get("industrySector") as string || "";
  const primaryTech       = formData.get("primaryTech") as string || "";
  const investmentStage   = formData.get("investmentStage") as string || "";
  const yearFounded       = formData.get("yearFounded") as string || "";
  const linkedinUrl       = formData.get("linkedinUrl") as string || "";

  const linking = formData.get("social") === "yes";
  const social = linking ? await pendingSocial() : null;
  if (linking && (!social || social.purpose !== "member" || email !== social.email)) {
    return { error: locale === "ko" ? "인증이 만료되었습니다. 소셜 로그인을 다시 시작하세요." : "Please restart social sign-in." };
  }
  if (role !== "BUYER" && role !== "SELLER") return { error: "Invalid account type" };
  // 필수값 검사
  if (!email || !phone || (!social && !password) || !name || !companyName) {
    return { error: "필수 정보를 모두 입력해주세요." };
  }
  if (!social && password.length < 8) return {error:"비밀번호를 8자 이상 입력하세요. Use at least 8 characters."};
  if (!privacyConsent) {
    return { error: "개인정보 처리방침에 동의해주세요." };
  }
  if (role === "SELLER" && businessNumber === "" && formData.get("bizNumRequired") === "true") {
    return { error: "스타트업(SELLER)은 사업자등록번호를 반드시 입력해야 합니다." };
  }

  try {
    // 사업자번호로 기존 회사 조회
    let existingCompanyRecord = null;
    if (role === "SELLER" && businessNumber) {
      existingCompanyRecord = await db.user.findFirst({
        where: { businessNumber },
        orderBy: { createdAt: 'asc' },
      });
      if (existingCompanyRecord) companyName = existingCompanyRecord.companyName;
    }

    // 회사명으로 기존 회사 조회
    if (!existingCompanyRecord) {
      existingCompanyRecord = await db.user.findFirst({
        where: { companyName },
        orderBy: { createdAt: 'asc' },
      });
    }

    // 역할 충돌 검사
    if (existingCompanyRecord && existingCompanyRecord.role !== role) {
      const roleName = existingCompanyRecord.role === "BUYER" ? "투자자(BUYER)" : "스타트업(SELLER)";
      return { error: `[가입 불가] '${companyName}'은(는) 이미 ${roleName}로 등록된 회사입니다.` };
    }

    const hashedPassword = social ? "!social" : await bcrypt.hash(password, 10);

    // 마스터 유저 조회
    const masterUser = await db.user.findFirst({
      where: { companyName, isMaster: true },
      orderBy: { createdAt: 'asc' },
      include: { onePager: true },
    });
    const isFirstUser = !masterUser;

    // isMaster / approvalStatus 결정
    let isMaster = false;
    let approvalStatus = "PENDING";
    if (role === "SELLER") {
      isMaster = isFirstUser;
      approvalStatus = isFirstUser ? "APPROVED" : "PENDING";
    } else if (role === "BUYER") {
      isMaster = isFirstUser;
      approvalStatus = "PENDING";
    }

    // 회사 정보: 마스터면 직접 입력값, 멤버면 마스터 데이터 상속
    const finalCompanyNameEn = isMasterFlow ? companyNameEn : (masterUser?.companyNameEn ?? "");
    const finalCeoNameKo     = isMasterFlow ? ceoNameKo     : (masterUser?.ceoNameKo ?? "");
    const finalCeoNameEn     = isMasterFlow ? ceoNameEn     : (masterUser?.ceoNameEn ?? "");

    // 유저 생성
    const newUser = await db.$transaction(async tx => {
      if(!social && await tx.signupAccount.findUnique({where:{email:email.trim().toLowerCase()}}))throw new Error("SocialAccount");
      if(social) {
        const removed = await tx.signupAccount.deleteMany({where:{provider:social.provider,subject:social.subject,email}});
        if(removed.count !== 1) throw new Error("Signup expired");
      }
      const newUser = await tx.user.create({
        data: {
          email,
          password: isPractice(db)?'!test':hashedPassword,
          ...(social && { identities: { create: { provider: social.provider, subject: social.subject } } }),
          name,
          nameEn,
          companyName,
          companyNameEn: finalCompanyNameEn,
          ceoNameKo: finalCeoNameKo,
          ceoNameEn: finalCeoNameEn,
          businessNumber: businessNumber || null,
          jobTitle,
          jobTitleEn,        // ✅ 추가
          phone,
          privacyConsent,
          role,
          userType,
          userTypeDetail,
          preferredPartners,
          isMaster,
          approvalStatus,
          preferredLanguage: locale, primaryRegion, secondaryRegion,
          industrySector,
          primaryTech,
          investmentStage,
          yearFounded,
          linkedinUrl,
        },
      });

      // SELLER OnePager 자동 생성
      if (role === "SELLER") {
        if (masterUser?.onePager) {
          // 기존 마스터의 OnePager 데이터를 복사해서 신규 멤버 OnePager 생성
          await tx.onePager.create({
            data: {
              userId:          newUser.id,
              companyNameKr:   masterUser.onePager.companyNameKr   || "",
              companyNameEn:   masterUser.onePager.companyNameEn   || finalCompanyNameEn,
              ceoName:         masterUser.onePager.ceoName         || finalCeoNameKo,
              ceoNameEn:       masterUser.onePager.ceoNameEn       || finalCeoNameEn,
              picName:         name,
              picNameEn:       nameEn,
              picTitle:        jobTitle,
              picTitleEn:      jobTitleEn,   // ✅ 추가
              contactEmail:    email,
              productType:     masterUser.onePager.productType     || "",
              solutionSummary: masterUser.onePager.solutionSummary || "",
              problem:         masterUser.onePager.problem         || "",
              solution:        masterUser.onePager.solution        || "",
              traction:        masterUser.onePager.traction        || "",
              bizModel:        masterUser.onePager.bizModel        || "",
              primaryTech:     masterUser.onePager.primaryTech     || "",
              industrySector:  masterUser.onePager.industrySector  || "",
              yearFounded:     masterUser.onePager.yearFounded     || "",
              investmentStage: masterUser.onePager.investmentStage || "",
              monthlyRevenue:  masterUser.onePager.monthlyRevenue  || "",
              pitchDeckUrl:    masterUser.onePager.pitchDeckUrl    || "",
            },
          });
        } else {
          // 마스터 최초 가입 시 — 회원가입 입력값으로 OnePager 초기화
          await tx.onePager.create({
            data: {
              userId:         newUser.id,
              companyNameKr:  companyName,
              companyNameEn:  finalCompanyNameEn,
              ceoName:        finalCeoNameKo,
              ceoNameEn:      finalCeoNameEn,
              picName:        name,
              picNameEn:      nameEn,
              picTitle:       jobTitle,
              picTitleEn:     jobTitleEn,   // ✅ 추가
              contactEmail:   email,
              industrySector,
              primaryTech,
              investmentStage,
              yearFounded,
              linkedinUrl,
            },
          });
        }
      }

      return newUser;
    });

    // --- [추가] 가입 완료 및 승인 대기 안내 메일 전송 ---
    // (비동기로 진행하여 응답 속도에 영향을 주지 않도록 함 - 하지만 서버 액션 안정성을 위해 await 권장)
    await sendRegistrationReceivedEmail(newUser.email, newUser.name, newUser.role as any, locale);

    // --- [추가] 팀원 가입 시 마스터에게 알림 메일 전송 ---
    if (!isFirstUser && masterUser) {
      await sendJoinRequestEmail(
        masterUser.email, 
        masterUser.name, 
        newUser.name, 
        newUser.email, 
        (masterUser as any).preferredLanguage || "ko"
      );
    }

    if (social) await clearSocial();
    if (approvalStatus === "PENDING") notify("registration","admins");
    return { success: true, practice:isPractice(db), role: newUser.role, approvalStatus: newUser.approvalStatus };

  } catch (e: any) {
    console.error("DB 저장 에러:", e);
    if (e.message==="SocialAccount") return {error: locale==="ko"?"가입한 소셜 계정으로 로그인하세요.":"Use your social account to sign in."};
    if (e.code === 'P2002') return { error: "이미 가입된 이메일입니다." };
    return { error: "데이터 저장 중 오류가 발생했습니다." };
  }
}
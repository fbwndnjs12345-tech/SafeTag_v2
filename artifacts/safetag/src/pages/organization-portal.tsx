import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import {
  ArrowRight, Building2, GraduationCap, Loader2, Plus, RefreshCw,
  ShieldCheck, Users, MapPin, QrCode, Inbox, Boxes
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";

type Organization = {
  id: string;
  name: string;
  slug: string;
  organization_type: "business" | "school";
  status: "active" | "suspended" | "archived";
  created_at: string;
};
type Membership = {
  id: string;
  role: "owner" | "admin" | "manager" | "staff" | "member" | "viewer";
  organizations: Organization | null;
};

const roleLabels: Record<Membership["role"], string> = {
  owner: "최고 관리자", admin: "조직 관리자", manager: "현장 관리자",
  staff: "운영 담당자", member: "구성원", viewer: "조회 전용"
};

export default function OrganizationPortalPage() {
  const { user, loading: authLoading, onboardingCompleted } = useAuth();
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [organizationType, setOrganizationType] = useState<"business" | "school">("business");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadOrganizations = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorMessage("");
    const { data, error } = await supabase
      .from("organization_members")
      .select("id, role, organizations!inner(id, name, slug, organization_type, status, created_at)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("[SafeTag] Organization list load failed", error);
      setErrorMessage("조직 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
      setMemberships([]);
    } else {
      const rows = (data ?? []) as unknown as Membership[];
      setMemberships(rows.filter((row) => row.organizations?.status === "active"));
      setActiveOrganizationId((current) => current ?? rows[0]?.organizations?.id ?? null);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) void loadOrganizations();
  }, [user, loadOrganizations]);

  const activeMembership = useMemo(
    () => memberships.find((membership) => membership.organizations?.id === activeOrganizationId) ?? null,
    [memberships, activeOrganizationId]
  );
  const activeOrganization = activeMembership?.organizations ?? null;

  const createOrganization = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!organizationName.trim() || creating) return;
    setCreating(true);
    setErrorMessage("");
    setSuccessMessage("");
    const { data, error } = await supabase.rpc("create_organization", {
      p_name: organizationName.trim(),
      p_organization_type: organizationType
    });
    if (error || !data) {
      console.error("[SafeTag] Organization creation failed", error);
      setErrorMessage(error?.message?.includes("INVALID_ORGANIZATION_NAME")
        ? "조직 이름은 2~120자로 입력해 주세요."
        : "조직을 생성하지 못했습니다. 데이터베이스 마이그레이션 적용 여부를 확인해 주세요.");
      setCreating(false);
      return;
    }
    const createdId = String(data);
    setOrganizationName("");
    setSuccessMessage("조직이 생성되었습니다. 최고 관리자 권한이 부여되었습니다.");
    await loadOrganizations();
    setActiveOrganizationId(createdId);
    setCreating(false);
  };

  if (authLoading) {
    return <div className="min-h-screen grid place-items-center bg-[#F5F7FA]"><Loader2 className="h-6 w-6 animate-spin text-[#3182F6]" /></div>;
  }
  if (!user) return <Redirect to="/login?redirect=%2Forganizations" />;
  if (onboardingCompleted === false) return <Redirect to="/signup" />;
  if (onboardingCompleted === null) return <div className="min-h-screen grid place-items-center bg-[#F5F7FA] text-sm text-[#667085]">회원 정보를 확인하고 있습니다.</div>;

  return (
    <main className="min-h-screen bg-[#F5F7FA] px-4 py-8 text-[#172033] sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-5 border-b border-[#E5EAF1] pb-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#1769E8] text-white shadow-sm"><Boxes className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[.16em] text-[#7B8798]">SafeTag Platform</p>
              <h1 className="mt-0.5 text-2xl font-bold tracking-tight">조직 워크스페이스</h1>
            </div>
          </div>
          <a href="/home" className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-[#DDE4ED] bg-white px-4 text-sm font-semibold text-[#475467] transition hover:bg-[#F8FAFC] sm:self-auto">
            개인 SafeTag로 이동 <ArrowRight className="h-4 w-4" />
          </a>
        </header>

        <section className="grid gap-7 py-8 lg:grid-cols-[1.2fr_.8fr]">
          <div className="space-y-6">
            <div>
              <p className="text-sm font-semibold text-[#1769E8]">ORGANIZATION MANAGEMENT</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">조직의 분실물 운영을<br className="hidden sm:block" /> 한곳에서 관리하세요.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#667085]">기업과 학교를 위한 통합 분실물 관리 공간입니다. 조직을 만들거나 초대받은 조직을 선택해 시작할 수 있습니다.</p>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">내 조직</h3>
                <p className="mt-1 text-xs text-[#7B8798]">현재 계정에 연결된 조직 워크스페이스</p>
              </div>
              <button type="button" onClick={() => void loadOrganizations()} disabled={loading} className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#667085] hover:bg-white disabled:opacity-50">
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> 새로고침
              </button>
            </div>

            {errorMessage && <div role="alert" className="rounded-xl border border-[#F2C6C6] bg-[#FFF5F5] px-4 py-3 text-sm text-[#B42318]">{errorMessage}</div>}
            {successMessage && <div role="status" className="rounded-xl border border-[#B7E4CB] bg-[#F0FBF4] px-4 py-3 text-sm text-[#18794E]">{successMessage}</div>}

            {loading ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl border border-[#E5EAF1] bg-white" />)}
              </div>
            ) : memberships.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CDD6E2] bg-white/70 px-6 py-12 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#EEF4FF] text-[#1769E8]"><Building2 className="h-6 w-6" /></div>
                <h3 className="mt-4 text-base font-bold">아직 연결된 조직이 없습니다.</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#7B8798]">새 조직을 생성하거나, 추후 관리자가 발급한 초대 링크로 조직에 참여할 수 있습니다.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {memberships.map((membership) => {
                  const organization = membership.organizations;
                  if (!organization) return null;
                  const selected = organization.id === activeOrganizationId;
                  const isSchool = organization.organization_type === "school";
                  return (
                    <button key={membership.id} type="button" onClick={() => setActiveOrganizationId(organization.id)} className={`rounded-2xl border p-5 text-left transition ${selected ? "border-[#1769E8] bg-[#F1F6FF] shadow-[0_0_0_2px_rgba(23,105,232,.08)]" : "border-[#E5EAF1] bg-white hover:border-[#C7D5E8]"}`}>
                      <div className="flex items-start justify-between">
                        <div className={`grid h-10 w-10 place-items-center rounded-xl ${isSchool ? "bg-[#F3EEFF] text-[#7548C8]" : "bg-[#EAF4FF] text-[#1769E8]"}`}>
                          {isSchool ? <GraduationCap className="h-5 w-5" /> : <Building2 className="h-5 w-5" />}
                        </div>
                        {selected && <span className="rounded-full bg-[#DCEAFF] px-2.5 py-1 text-[11px] font-bold text-[#1769E8]">선택됨</span>}
                      </div>
                      <h4 className="mt-4 truncate text-base font-bold">{organization.name}</h4>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-xs text-[#667085]">{isSchool ? "학교" : "기업"} · {roleLabels[membership.role]}</span>
                        <ArrowRight className="h-4 w-4 text-[#98A2B3]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {activeOrganization && (
              <section className="rounded-2xl border border-[#E5EAF1] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1769E8]">ACTIVE WORKSPACE</p>
                    <h3 className="mt-1 text-xl font-bold">{activeOrganization.name}</h3>
                    <p className="mt-1 text-sm text-[#7B8798]">{activeOrganization.organization_type === "school" ? "학교 조직" : "기업 조직"} · {roleLabels[activeMembership?.role ?? "member"]}</p>
                  </div>
                  <span className="rounded-full bg-[#ECFDF3] px-3 py-1.5 text-xs font-semibold text-[#027A48]">운영 중</span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    { icon: Inbox, title: "업무 Inbox", detail: "신규 접수와 반환 요청 처리", section: "inbox" },
                    { icon: Boxes, title: "분실물 관리", detail: "접수부터 보관·반환까지 관리", section: "items" },
                    { icon: QrCode, title: "QR 관리", detail: "물품별·공간별 QR 발급", section: "qr" },
                    { icon: MapPin, title: "공간 관리", detail: "사업장·캠퍼스·건물 구성", section: "locations" }
                  ].map(({ icon: Icon, title, detail, section }) => (
                    <Link key={title} href={"/organizations/" + activeOrganization.id + "/" + section} className="flex gap-3 rounded-xl bg-[#F7F9FC] p-3.5 transition hover:bg-[#EEF4FF]">
                      <div className="mt-0.5 text-[#1769E8]"><Icon className="h-4 w-4" /></div>
                      <div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs leading-5 text-[#7B8798]">{detail}</p></div>
                      <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-[#98A2B3]" />
                    </Link>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-xs leading-5 text-[#7B8798]"><ShieldCheck className="h-4 w-4 shrink-0 text-[#12A66A]" /> 조직 데이터는 멤버십과 역할 기반 권한으로 분리됩니다.</p>
                  <Link href={"/organizations/" + activeOrganization.id} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#1769E8] px-4 text-sm font-semibold text-white">워크스페이스 열기 <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </section>
            )}
          </div>

          <aside className="h-fit rounded-2xl border border-[#E5EAF1] bg-white p-5 shadow-[0_8px_30px_rgba(16,24,40,.04)] sm:p-6">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#EEF4FF] text-[#1769E8]"><Plus className="h-5 w-5" /></div>
              <div><h3 className="font-bold">새 조직 만들기</h3><p className="mt-0.5 text-xs text-[#7B8798]">기업 또는 학교 워크스페이스 생성</p></div>
            </div>
            <form onSubmit={createOrganization} className="mt-6 space-y-5">
              <div>
                <label htmlFor="organization-name" className="mb-2 block text-sm font-semibold">조직 이름</label>
                <input id="organization-name" value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} maxLength={120} minLength={2} required placeholder="예: 세이프태그 대학교" className="h-12 w-full rounded-xl border border-[#DDE4ED] bg-white px-3.5 text-sm outline-none transition placeholder:text-[#A0A9B6] focus:border-[#1769E8] focus:ring-4 focus:ring-[#1769E8]/10" />
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">조직 유형</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setOrganizationType("business")} className={`flex min-h-24 flex-col items-start justify-between rounded-xl border p-3.5 text-left transition ${organizationType === "business" ? "border-[#1769E8] bg-[#F1F6FF]" : "border-[#E5EAF1] bg-white hover:bg-[#F8FAFC]"}`}>
                    <Building2 className={`h-5 w-5 ${organizationType === "business" ? "text-[#1769E8]" : "text-[#7B8798]"}`} />
                    <span><span className="block text-sm font-semibold">기업</span><span className="mt-0.5 block text-[11px] text-[#7B8798]">회사·사업장·지점</span></span>
                  </button>
                  <button type="button" onClick={() => setOrganizationType("school")} className={`flex min-h-24 flex-col items-start justify-between rounded-xl border p-3.5 text-left transition ${organizationType === "school" ? "border-[#7548C8] bg-[#F8F5FF]" : "border-[#E5EAF1] bg-white hover:bg-[#F8FAFC]"}`}>
                    <GraduationCap className={`h-5 w-5 ${organizationType === "school" ? "text-[#7548C8]" : "text-[#7B8798]"}`} />
                    <span><span className="block text-sm font-semibold">학교</span><span className="mt-0.5 block text-[11px] text-[#7B8798]">학교·캠퍼스·교육기관</span></span>
                  </button>
                </div>
              </div>
              <div className="rounded-xl bg-[#F7F9FC] p-3.5">
                <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-[#1769E8]" /> 생성 권한</div>
                <p className="mt-1.5 text-xs leading-5 text-[#7B8798]">조직을 생성한 계정은 최고 관리자(Owner)가 됩니다. 이후 관리자와 구성원을 초대해 권한을 나눌 수 있습니다.</p>
              </div>
              <button type="submit" disabled={creating || organizationName.trim().length < 2} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1769E8] px-4 text-sm font-bold text-white transition hover:bg-[#1258C7] disabled:cursor-not-allowed disabled:opacity-50">
                {creating ? <><Loader2 className="h-4 w-4 animate-spin" /> 생성 중...</> : <>조직 생성하기 <ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>
            <div className="mt-5 flex items-start gap-2 border-t border-[#EEF1F5] pt-4 text-xs leading-5 text-[#98A2B3]">
              <Users className="mt-0.5 h-4 w-4 shrink-0" /> 초대 링크·이메일을 통한 구성원 참여 기능은 다음 구현 단계에서 연결됩니다.
            </div>
          </aside>
        </section>
        <footer className="border-t border-[#E5EAF1] py-5 text-center text-xs text-[#98A2B3]">SafeTag Organization Platform · Personal SafeTag와 조직 데이터는 별도로 관리됩니다.</footer>
      </div>
    </main>
  );
}

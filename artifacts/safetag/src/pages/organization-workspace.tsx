import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import QRCode from "qrcode";
import {
  Activity, AlertCircle, Archive, ArrowDownToLine, ArrowLeft, BarChart3, Building2,
  CalendarClock, Check, CheckCircle2, ChevronDown, ChevronRight, Clock3, Download,
  FileImage, Filter, FolderTree, History, ImagePlus, LayoutDashboard, Loader2,
  Mail, MapPin, MoreHorizontal, Package, Plus, Printer, QrCode,
  Search, Settings2, ShieldCheck, Users, X, Ban, Menu, Pencil, Trash2
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";
import { compressImage, validateImageFile } from "@/lib/image";
import { exportToCsv } from "@/lib/admin-utils";
import { formatDateTime } from "@/lib/format-utils";

type ToastState = { id: number; kind: "success" | "error"; message: string } | null;
type DrawerKind = "item" | "task" | "location" | "invite" | "return" | "settings" | null;
const nav = [
  { id: "overview", label: "대시보드", icon: LayoutDashboard },
  { id: "operations", label: "분실물·반환 운영", icon: Package },
  { id: "spaces", label: "공간 및 QR 관리", icon: MapPin },
  { id: "members", label: "구성원 및 권한", icon: Users },
  { id: "settings", label: "조직 설정 및 감사 로그", icon: Settings2 },
] as const;
const oldRoutes: Record<string, string> = {
  inbox: "operations", items: "operations", returns: "operations",
  locations: "spaces", qr: "spaces", analytics: "overview",
  audit: "settings", settings: "settings"
};
const roleLabels: Record<string, string> = {
  owner: "최고 관리자", admin: "운영 관리자", manager: "현장 관리자",
  staff: "운영 담당자", member: "일반 구성원", viewer: "조회 전용"
};
const statusLabels: Record<string, string> = {
  reported: "분실 신고", found: "접수", stored: "보관 중",
  owner_verification: "소유자 확인", return_pending: "반환 요청",
  returned: "반환 완료", donated: "기증", disposed: "폐기", cancelled: "취소"
};
const requestLabels: Record<string, string> = {
  pending: "승인 대기", approved: "소유자 확인", rejected: "거절",
  handed_over: "인계 완료", cancelled: "취소"
};
const taskLabels: Record<string, string> = {
  open: "대기", in_progress: "진행 중", done: "완료", cancelled: "취소"
};
const field = "mt-1 h-11 w-full rounded-xl border border-[#DCE3EC] bg-white px-3 text-sm text-[#172033] outline-none transition focus:border-[#1769E8] focus:ring-2 focus:ring-[#1769E8]/10";
const primary = "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#1769E8] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1259C8] disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#DCE3EC] bg-white px-4 text-sm font-semibold text-[#344054] transition hover:bg-[#F8FAFC] disabled:opacity-50";
const panel = "rounded-2xl border border-[#E6EBF2] bg-white shadow-[0_2px_10px_rgba(16,24,40,.025)]";
const dateTime = (value?: string | null) => value ? formatDateTime(value) || "—" : "—";
const shortCode = (token: string) => "ST-ORG-" + token.replace(/-/g, "").slice(0, 4).toUpperCase();
const eventLabel = (action: string) => {
  const exact: Record<string, string> = {
    "invite accepted": "구성원이 초대를 수락했습니다",
    "organization created": "워크스페이스를 생성했습니다",
    "organization_members.insert": "구성원을 추가했습니다",
    "organization_members.update": "구성원 정보를 변경했습니다",
    "organization_members.delete": "구성원 접근 권한을 종료했습니다",
    "organization_lost_found_items.insert": "습득물 또는 분실 신고를 접수했습니다",
    "organization_lost_found_items.update": "분실물 정보를 변경했습니다",
    "organization_tasks.insert": "운영 업무를 등록했습니다",
    "organization_tasks.update": "업무 상태를 변경했습니다",
    "organization_locations.insert": "공간을 추가했습니다",
    "organization_locations.update": "공간 정보를 변경했습니다",
    "organization_qr_codes.insert": "QR 태그를 발급했습니다",
    "organization_return_requests.insert": "반환 요청이 접수되었습니다",
    "organization_return_requests.update": "반환 요청을 처리했습니다",
    "workspace.deactivation_requested": "워크스페이스 비활성화를 요청했습니다"
  };
  const normalized = String(action || "").trim().toLowerCase();
  if (exact[normalized]) return exact[normalized];
  if (normalized.includes("invite") && normalized.includes("accept")) return "구성원이 초대를 수락했습니다";
  if (normalized.includes("invite")) return "구성원 초대를 처리했습니다";
  if (normalized.includes("insert") || normalized.includes("create")) return "새 항목을 등록했습니다";
  if (normalized.includes("update") || normalized.includes("edit")) return "정보를 변경했습니다";
  if (normalized.includes("delete") || normalized.includes("remove")) return "항목을 삭제했습니다";
  if (normalized.includes("return") || normalized.includes("handover")) return "반환 처리를 진행했습니다";
  if (normalized.includes("qr")) return "QR 태그를 관리했습니다";
  if (normalized.includes("deactivat")) return "워크스페이스 비활성화를 요청했습니다";
  return "조직 활동을 기록했습니다";
};

export default function OrganizationWorkspacePage() {
  const { user, loading: authLoading } = useAuth();
  const [path, setPath] = useLocation();
  const match = path.match(/^\/organizations\/([^/]+)(?:\/([^/?]+))?/);
  const orgId = match?.[1] || "";
  const rawSection = match?.[2] || "overview";
  const section = oldRoutes[rawSection] || rawSection;
  const [org, setOrg] = useState<any>(null);
  const [role, setRole] = useState("member");
  const [orgChoices, setOrgChoices] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [qrs, setQrs] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [audit, setAudit] = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bulkLocationNames, setBulkLocationNames] = useState("");
  const [handoverName, setHandoverName] = useState("");
  const [handoverIdentifier, setHandoverIdentifier] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [itemIntakeMode, setItemIntakeMode] = useState<"tagged" | "untagged">("untagged");
  const [tagLookup, setTagLookup] = useState("");
  const [taggedItem, setTaggedItem] = useState<any>(null);
  const [tagLookupLoading, setTagLookupLoading] = useState(false);
  const [retentionDays, setRetentionDays] = useState(30);
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [search, setSearch] = useState("");
  const [operationTab, setOperationTab] = useState("all");
  const [period, setPeriod] = useState("30");
  const [settingsTab, setSettingsTab] = useState<"brand" | "audit">("brand");
  const [auditFilter, setAuditFilter] = useState("all");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [expandedLocations, setExpandedLocations] = useState<Record<string, boolean>>({});
  const [qrTargetType, setQrTargetType] = useState<"item" | "location">("location");
  const [qrTargetId, setQrTargetId] = useState("");
  const [qrQuantity, setQrQuantity] = useState(1);
  const [qrPreview, setQrPreview] = useState<Record<string, string>>({});
  const [qrSearch, setQrSearch] = useState("");
  const [reviewing, setReviewing] = useState<any>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [brand, setBrand] = useState({ name: "", color: "#1769E8", logoUrl: "" });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [itemDraft, setItemDraft] = useState({ title: "", record_type: "found", category: "기타", description: "", location_id: "", storage_location: "", assigned_to: "" });
  const [itemFile, setItemFile] = useState<File | null>(null);
  const [itemPreview, setItemPreview] = useState("");
  const [taskDraft, setTaskDraft] = useState({ title: "", description: "", priority: "normal", due_at: "", location_id: "", assigned_to: "" });
  const [locationDraft, setLocationDraft] = useState({ name: "", location_type: "building", parent_id: "", address: "", description: "" });
  const [inviteDraft, setInviteDraft] = useState({ email: "", role: "member", location_id: "" });
  const [deactivationReason, setDeactivationReason] = useState("");
  const [platformAdmin, setPlatformAdmin] = useState(false);

  const notify = (kind: "success" | "error", message: string) => setToast({ id: Date.now(), kind, message });
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => { document.title = "SafeTag Workspace - " + (org?.name || "조직"); }, [org?.name]);
  useEffect(() => { if (!sidebarOpen) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSidebarOpen(false); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [sidebarOpen]);
  useEffect(() => {
    if (rawSection !== section) setPath(section === "overview" ? `/organizations/${orgId}` : `/organizations/${orgId}/${section}`);
  }, [rawSection, section, orgId, setPath]);

  const load = useCallback(async () => {
    try {
    if (!user || !orgId) return;
    setLoading(true);
    const results = await Promise.all([
      supabase.from("organizations").select("id,name,organization_type,branding,settings").eq("id", orgId).single(),
      supabase.from("organization_lost_found_items").select("id,location_id,record_type,title,description,category,color,image_paths,status,storage_location,assigned_to,found_at,returned_at,created_at,updated_at").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("organization_locations").select("id,parent_id,location_type,name,description,address,is_active").eq("organization_id", orgId).order("created_at", { ascending: true }),
      supabase.from("organization_tasks").select("id,item_id,location_id,title,priority,status,assigned_to,due_at,created_at").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("organization_qr_codes").select("id,qr_type,item_id,location_id,token,status").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("organization_members").select("id,user_id,role,status,joined_at,users:users(email,full_name,avatar_url)").eq("organization_id", orgId).order("joined_at", { ascending: false }),
      supabase.from("organization_return_requests").select("id,item_id,claimant_name,status,created_at").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("organization_audit_logs").select("id,actor_id,action,resource_type,created_at,users:users(email,full_name)").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(150),
      supabase.from("organization_invites").select("id,email,role,scope_location_id,accepted_at,expires_at,created_at").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(100),
      supabase.from("organization_members").select("id,role,organizations!inner(id,name,organization_type,status)").eq("user_id", user.id).eq("status", "active")
    ]);
    const failed = results.find(result => result.error);
    if (failed?.error) notify("error", "일부 데이터를 불러오지 못했습니다: " + failed.error.message);
    const [o, i, l, t, q, m, r, a, iv, choices] = results;
    if (o.data) {
      setOrg(o.data);
      setBrand({ name: o.data.name, color: o.data.branding?.primaryColor || "#1769E8", logoUrl: o.data.branding?.logoUrl || "" });
      setRetentionDays([7,14,30,90].includes(Number(o.data.settings?.retentionDays)) ? Number(o.data.settings.retentionDays) : 30);
    }
    const itemRows = i.data || [];
    const privatePhotoPaths = itemRows.flatMap((item: any) => Array.isArray(item.image_paths)
      ? item.image_paths.filter((path: string) => path && !/^https?:\/\//i.test(path))
      : []);
    const signedPhotoResult = privatePhotoPaths.length
      ? await supabase.storage.from("organization-item-photos").createSignedUrls(privatePhotoPaths, 3600)
      : { data: [], error: null };
    const signedPhotoUrls = new Map((signedPhotoResult.data || []).map((entry: any) => [entry.path, entry.signedUrl]));
    setItems(itemRows.map((item: any) => {
      const firstImage = Array.isArray(item.image_paths) ? item.image_paths[0] : "";
      return { ...item, image_preview_url: firstImage ? (/^https?:\/\//i.test(firstImage) ? firstImage : signedPhotoUrls.get(firstImage) || "") : "" };
    }));
    setLocations(l.data || []);
    setTasks(t.data || []);
    setQrs(q.data || []);
    setMembers(m.data || []);
    setReturns(r.data || []);
    setAudit(a.data || []);
    setInvites(iv.data || []);
    setOrgChoices((choices.data || []).filter((entry: any) => entry.organizations?.status === "active"));
    setRole((m.data || []).find((entry: any) => entry.user_id === user.id)?.role || "member");
    setLoading(false);
  
    } catch (loadError) {
      notify("error", loadError instanceof Error ? loadError.message : "워크스페이스 데이터를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [user, orgId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let active = true;
    if (!user) { setPlatformAdmin(false); return; }
    void supabase.rpc("is_safetag_admin").then(({ data, error }) => {
      if (active) setPlatformAdmin(!error && data === true);
    }).catch(() => { if (active) setPlatformAdmin(false); });
    return () => { active = false; };
  }, [user?.id]);

  const admin = ["owner", "admin"].includes(role);
  const operator = ["owner", "admin", "manager"].includes(role);
  const activeItems = items.filter(item => !["returned", "donated", "disposed", "cancelled"].includes(item.status));
  const pendingReturns = returns.filter(request => request.status === "pending");
  const activeQrs = qrs.filter(qr => qr.status === "active");
  const completedItems = items.filter(item => item.status === "returned" && item.returned_at && item.found_at);
  const avgReturnDays = completedItems.length
    ? completedItems.reduce((sum, item) => sum + (new Date(item.returned_at).getTime() - new Date(item.found_at).getTime()) / 86400000, 0) / completedItems.length
    : null;
  const periodStart = period === "all" ? 0 : Date.now() - Number(period) * 86400000;
  const periodItems = items.filter(item => new Date(item.created_at).getTime() >= periodStart);
  const urgentTasks = tasks.filter(task => ["open", "in_progress"].includes(task.status) && (task.priority === "urgent" || task.priority === "high" || (task.due_at && new Date(task.due_at).getTime() < Date.now() + 86400000)));
  const locationName = (id?: string | null) => locations.find(location => location.id === id)?.name || "공간 미지정";
  const memberName = (id?: string | null) => {
    const member = members.find(entry => entry.user_id === id);
    return member?.users?.full_name || member?.users?.email || "담당자 미지정";
  };
  const filteredItems = items.filter(item => [item.title, item.category, item.description, item.storage_location].some(value => String(value || "").toLowerCase().includes(search.toLowerCase())))
    .filter(item => operationTab === "all" || (operationTab === "stored" && ["found", "stored", "owner_verification"].includes(item.status)) ||
      (operationTab === "pending" && (item.status === "return_pending" || returns.some(request => request.item_id === item.id && request.status === "pending"))) ||
      (operationTab === "returned" && item.status === "returned") ||
      (operationTab === "mine" && item.assigned_to === user?.id));
  const filteredAudit = audit.filter(entry => auditFilter === "all" || entry.action.toLowerCase().includes(auditFilter));
  const visibleTasks = tasks.filter(task => {
    if (operationTab === "all") return true;
    if (operationTab === "mine") return task.assigned_to === user?.id;
    const linkedItem = items.find(item => item.id === task.item_id);
    if (!linkedItem) return false;
    if (operationTab === "stored") return ["found", "stored", "owner_verification"].includes(linkedItem.status);
    if (operationTab === "pending") return linkedItem.status === "return_pending" || returns.some(request => request.item_id === linkedItem.id && request.status === "pending");
    if (operationTab === "returned") return linkedItem.status === "returned";
    return false;
  });
  const activeLocations = locations.filter(location => location.is_active);
  const retentionDaysLeft = (item: any) => Math.ceil((new Date(item.found_at || item.created_at).getTime() + retentionDays * 86400000 - Date.now()) / 86400000);
  const isRetentionExpired = (item: any) => !["returned","donated","disposed","cancelled"].includes(item.status) && retentionDaysLeft(item) <= 0;
  const retentionDueSoon = items.filter(item => !["returned","donated","disposed","cancelled"].includes(item.status) && retentionDaysLeft(item) > 0 && retentionDaysLeft(item) <= 7).length;
  const selectedQrTarget = qrTargetType === "item" ? items.find(item => item.id === qrTargetId) : locations.find(location => location.id === qrTargetId);
  const qrRows = qrs.filter(qr => qr.qr_type === qrTargetType && (qrTargetType === "item" ? qr.item_id : qr.location_id) === qrTargetId);

  const runAction = async (action: () => PromiseLike<{ error: any }>, success: string): Promise<boolean> => {
    setBusy(true);
    try {
      const result = await action();
      if (result.error) throw result.error;
      notify("success", success);
      await load();
      return true;
    } catch (error: any) {
      notify("error", error?.message || "요청을 처리하지 못했습니다.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const lookupTaggedItem = async () => {
    const code = tagLookup.trim();
    if (!code) { notify("error", "QR 토큰 또는 시리얼 코드를 입력해 주세요."); return; }
    setTagLookupLoading(true); setTaggedItem(null);
    try {
      const sticker = await supabase.rpc("get_public_qr_sticker_by_code", { p_code: code });
      if (sticker.error) throw sticker.error;
      const row = Array.isArray(sticker.data) ? sticker.data[0] : sticker.data;
      if (!row?.qr_token) throw new Error("등록된 실물 SafeTag QR을 찾을 수 없습니다.");
      if (row.product_type !== "sticker") throw new Error("조직 물품 등록에는 실물 스티커 QR만 사용할 수 있습니다.");
      if (row.status !== "delivered") throw new Error(row.status === "registered" ? "이미 다른 물품에 등록된 QR입니다." : "배송 완료된 조직용 QR만 등록할 수 있습니다.");
      setTaggedItem({ qr_token: row.qr_token, serial_code: row.serial_code, status: row.status });
      notify("success", "조직 물품에 연결할 수 있는 실물 QR을 확인했습니다.");
    } catch (error: any) { notify("error", error?.message || "QR 조회에 실패했습니다."); }
    finally { setTagLookupLoading(false); }
  };

  const saveItem = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !itemDraft.title.trim() || (itemIntakeMode === "tagged" && !taggedItem?.qr_token)) return;
    setBusy(true);
    let uploadedObjectPath: string | null = null;
    try {
      let imagePaths: string[] = [];
      if (itemFile) {
        const validationError = validateImageFile(itemFile);
        if (validationError) throw new Error(validationError);
        const optimizedFile = await compressImage(itemFile);
        if (optimizedFile.size > 2 * 1024 * 1024) throw new Error("사진을 2MB 이하로 줄이지 못했습니다. 더 작은 사진을 선택해 주세요.");
        const extension = optimizedFile.type === "image/png" ? "png" : optimizedFile.type === "image/webp" ? "webp" : "jpg";
        const objectPath = `${orgId}/${crypto.randomUUID()}.${extension}`;
        const uploaded = await supabase.storage.from("organization-item-photos").upload(objectPath, optimizedFile, { upsert: false, contentType: optimizedFile.type });
        if (uploaded.error) throw uploaded.error;
        uploadedObjectPath = objectPath;
        imagePaths = [objectPath];
      }
      if (itemIntakeMode === "tagged" && taggedItem?.qr_token) {
        const { error } = await supabase.rpc("organization_register_lost_found_item_with_sticker", {
          p_organization_id: orgId, p_qr_token: taggedItem.qr_token, p_title: itemDraft.title.trim(),
          p_record_type: itemDraft.record_type, p_category: itemDraft.category,
          p_description: itemDraft.description || null, p_location_id: itemDraft.location_id || null,
          p_storage_location: itemDraft.storage_location || null, p_assigned_to: itemDraft.assigned_to || null,
          p_image_paths: imagePaths
        });
        if (error) throw error;
        notify("success", "조직 물품 등록과 실물 QR 연결을 완료했습니다.");
      } else {
        const { error } = await supabase.from("organization_lost_found_items").insert({
          organization_id: orgId, title: itemDraft.title.trim(), record_type: itemDraft.record_type,
          status: itemDraft.record_type === "found" ? "found" : "reported", category: itemDraft.category,
          description: itemDraft.description || null, location_id: itemDraft.location_id || null,
          storage_location: itemDraft.storage_location || null, assigned_to: itemDraft.assigned_to || null,
          image_paths: imagePaths, reporter_id: user.id, found_at: itemDraft.record_type === "found" ? new Date().toISOString() : null
        });
        if (error) throw error;
        notify("success", "분실물 접수가 저장되었습니다.");
      }
      uploadedObjectPath = null; // The database now references this private photo path.
      setDrawer(null);
      setItemDraft({ title: "", record_type: "found", category: "기타", description: "", location_id: "", storage_location: "", assigned_to: "" });
      if (itemPreview.startsWith("blob:")) URL.revokeObjectURL(itemPreview);
      setItemFile(null); setItemPreview(""); setTaggedItem(null); setTagLookup(""); setItemIntakeMode("untagged");
      await load();
    } catch (error: any) {
      if (uploadedObjectPath) await supabase.storage.from("organization-item-photos").remove([uploadedObjectPath]);
      notify("error", error?.message || "분실물 저장에 실패했습니다.");
    } finally { setBusy(false); }
  };

  const saveTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !taskDraft.title.trim()) return;
    await runAction(async () => {
      const result = await supabase.from("organization_tasks").insert({
        organization_id: orgId, title: taskDraft.title.trim(), description: taskDraft.description || null,
        priority: taskDraft.priority, due_at: taskDraft.due_at ? new Date(taskDraft.due_at).toISOString() : null,
        location_id: taskDraft.location_id || null, assigned_to: taskDraft.assigned_to || null,
        task_type: "other", created_by: user.id
      });
      if (!result.error) { setDrawer(null); setTaskDraft({ title: "", description: "", priority: "normal", due_at: "", location_id: "", assigned_to: "" }); }
      return result;
    }, "운영 업무를 등록했습니다.");
  };

  const saveBulkLocations = async () => {
    if (!user || !bulkLocationNames.trim()) return;
    const names = [...new Set(bulkLocationNames.split(/\r?\n/).map(name => name.trim()).filter(Boolean))];
    if (!names.length) return;
    const saved = await runAction(() => supabase.from("organization_locations").insert(names.map(name => ({ organization_id: orgId, name, location_type: "room", parent_id: locationDraft.parent_id || selectedLocation || null, created_by: user.id }))), names.length + "개 공간을 일괄 등록했습니다.");
    if (saved) { setBulkLocationNames(""); setDrawer(null); }
  };
  const saveLocation = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !locationDraft.name.trim()) return;
    await runAction(async () => {
      const query = editingLocationId
        ? supabase.from("organization_locations").update({ ...locationDraft, parent_id: locationDraft.parent_id || null }).eq("id", editingLocationId).eq("organization_id", orgId)
        : supabase.from("organization_locations").insert({ ...locationDraft, parent_id: locationDraft.parent_id || null, organization_id: orgId, created_by: user.id });
      const result = await query;
      if (!result.error) { setDrawer(null); setEditingLocationId(null); setLocationDraft({ name: "", location_type: "building", parent_id: "", address: "", description: "" }); }
      return result;
    }, editingLocationId ? "공간 정보를 수정했습니다." : "공간을 추가했습니다.");
  };
  const editLocation = (location: any) => {
    setEditingLocationId(location.id);
    setLocationDraft({ name: location.name || "", location_type: location.location_type || "room", parent_id: location.parent_id || "", address: location.address || "", description: location.description || "" });
    setDrawer("location");
  };
  const deleteLocation = async (location: any) => {
    if (!admin) return;
    if (!window.confirm("‘" + location.name + "’ 공간을 삭제할까요? 연결된 장소 QR은 삭제되고 물품·하위 공간의 위치 연결은 해제될 수 있습니다.")) return;
    await runAction(() => supabase.from("organization_locations").delete().eq("id", location.id).eq("organization_id", orgId), "공간을 삭제했습니다.");
    if (selectedLocation === location.id) setSelectedLocation("");
  };

  const createQrBatch = async () => {
    if (!user || !qrTargetId || !selectedQrTarget) return;
    setBusy(true);
    try {
      const rows = Array.from({ length: Math.min(50, Math.max(1, qrQuantity)) }, () => ({
        organization_id: orgId, qr_type: qrTargetType, item_id: qrTargetType === "item" ? qrTargetId : null,
        location_id: qrTargetType === "location" ? qrTargetId : null, created_by: user.id
      }));
      const { error } = await supabase.from("organization_qr_codes").insert(rows);
      if (error) throw error;
      notify("success", `${rows.length}개의 QR 태그를 발급했습니다.`);
      await load();
    } catch (error: any) { notify("error", error?.message || "QR 발급에 실패했습니다."); }
    finally { setBusy(false); }
  };

  const ensureQrImage = async (qr: any) => {
    if (qrPreview[qr.id]) return qrPreview[qr.id];
    const dataUrl = await QRCode.toDataURL(window.location.origin + "/organization-scan/" + qr.token, { width: 720, margin: 2, errorCorrectionLevel: "H" });
    setQrPreview(current => ({ ...current, [qr.id]: dataUrl }));
    return dataUrl;
  };
  const downloadQr = async (qr: any) => {
    try {
      const dataUrl = await ensureQrImage(qr);
      const anchor = document.createElement("a");
      anchor.href = dataUrl; anchor.download = `${shortCode(qr.token)}.png`; anchor.click();
      notify("success", "PNG 파일을 저장했습니다.");
    } catch (error: any) { notify("error", error?.message || "QR 이미지 생성에 실패했습니다."); }
  };
  const printQr = async (qr: any) => {
    try {
      const dataUrl = await ensureQrImage(qr);
      const printWindow = window.open("", "_blank", "width=720,height=800");
      if (!printWindow) throw new Error("팝업이 차단되었습니다. 브라우저에서 팝업을 허용해 주세요.");
      const title = shortCode(qr.token);
      printWindow.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:Arial,sans-serif;margin:0;padding:28px}.label{width:280px;border:1px solid #d0d5dd;border-radius:16px;padding:20px;text-align:center;page-break-inside:avoid}.label img{width:220px;height:220px}.code{font-size:18px;font-weight:700;letter-spacing:2px;margin-top:12px}.name{font-size:13px;color:#475467;margin-top:6px}.instruction{font-size:13px;line-height:1.5;margin:14px 0 0;color:#344054}@media print{body{padding:0}.label{border:0}}</style></head><body><div class="label"><img src="${dataUrl}" alt="QR" loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}><div class="code">${title}</div><div class="name">${String(selectedQrTarget?.title || selectedQrTarget?.name || org?.name || "SafeTag").replace(/[<>&"]/g,"")}</div><p class="instruction">이 구역에서 분실물을 발견하셨나요? QR을 스캔해 알려주세요</p></div><script>window.onload=()=>window.print()<\/script></body></html>`);
      printWindow.document.close();
    } catch (error: any) { notify("error", error?.message || "인쇄 창을 열지 못했습니다."); }
  };

  const updateItemStatus = async (id: string, status: string) => runAction(
    () => supabase.from("organization_lost_found_items").update({ status, ...(status === "returned" ? { returned_at: new Date().toISOString() } : {}) }).eq("id", id),
    "물품 상태를 변경했습니다."
  );
  const updateTaskStatus = async (id: string, status: string) => runAction(
    () => supabase.from("organization_tasks").update({ status, completed_at: status === "done" ? new Date().toISOString() : null }).eq("id", id),
    "업무 상태를 변경했습니다."
  );
  const reviewReturn = async (id: string, decision: "approved" | "rejected") => {
    const saved = await runAction(() => supabase.rpc("organization_review_return_request", { p_request_id: id, p_decision: decision, p_note: reviewNote || null }), decision === "approved" ? "반환 요청을 승인했습니다." : "반환 요청을 거절했습니다.");
    if (saved) { setReviewing(null); setReviewNote(""); }
  };
  const completeHandover = async (id: string) => {
    if (!handoverName.trim()) { notify("error", "수령인 이름을 입력해 주세요."); return; }
    const evidence = [handoverName.trim(), handoverIdentifier.trim(), handoverNote.trim()].filter(Boolean).join(" · ");
    const saved = await runAction(() => supabase.rpc("organization_complete_handover", { p_request_id: id, p_note: [reviewNote, evidence].filter(Boolean).join(" / ") || null }), "인계 증빙을 기록하고 실물 인계를 완료했습니다.");
    if (saved) { setReviewing(null); setReviewNote(""); setHandoverName(""); setHandoverIdentifier(""); setHandoverNote(""); }
  };
  const inviteMember = async (event: FormEvent) => {
    event.preventDefault();
    if (!admin || !inviteDraft.email.trim()) return;
    setBusy(true);
    try {
      const result = await supabase.functions.invoke("organization-invite-email", {
        body: { organization_id: orgId, email: inviteDraft.email.trim(), role: inviteDraft.role, scope_location_id: inviteDraft.location_id || null, app_url: window.location.origin }
      });
      if (result.error) throw result.error;
      setInviteLink(result.data?.invite_url || "");
      setDrawer(null);
      notify("success", result.data?.delivery === "email" ? "초대 이메일을 발송했습니다." : "초대 링크를 생성했습니다.");
      await load();
    } catch (error: any) { notify("error", error?.message || "초대 생성에 실패했습니다."); }
    finally { setBusy(false); }
  };
  const copyFreshInviteLink = async (invite: any) => {
    if (!admin || !invite.email) { notify("error", "이메일이 등록된 초대만 새 링크를 발급할 수 있습니다."); return; }
    setBusy(true);
    try {
      const result = await supabase.functions.invoke("organization-invite-email", { body: { organization_id: orgId, email: invite.email, role: invite.role, scope_location_id: invite.scope_location_id || null, app_url: window.location.origin } });
      if (result.error) throw result.error;
      const url = result.data?.invite_url;
      if (!url) throw new Error("새 초대 링크를 응답에서 확인하지 못했습니다.");
      await navigator.clipboard.writeText(url);
      notify("success", "새 초대 링크를 발급하고 클립보드에 복사했습니다.");
      await load();
    } catch (error: any) { notify("error", error?.message || "초대 링크 복사에 실패했습니다."); }
    finally { setBusy(false); }
  };
  const resendInvite = async (invite: any) => {
    if (!admin || !invite.email) return;
    setBusy(true);
    try {
      const result = await supabase.functions.invoke("organization-invite-email", {
        body: { organization_id: orgId, email: invite.email, role: invite.role, scope_location_id: invite.scope_location_id || null, app_url: window.location.origin }
      });
      if (result.error) throw result.error;
      notify("success", result.data?.delivery === "email" ? "초대 이메일을 다시 발송했습니다." : "새 초대 링크를 생성했습니다.");
      await load();
    } catch (error: any) { notify("error", error?.message || "초대 재발송에 실패했습니다."); }
    finally { setBusy(false); }
  };
  const updateRole = async (memberId: string, nextRole: string) => {
    const member = members.find(entry => entry.id === memberId);
    if (!member || member.role === "owner" || member.user_id === user?.id) { notify("error", "최고 관리자 또는 본인 권한은 이 화면에서 변경할 수 없습니다."); return; }
    if (nextRole === "admin" && role !== "owner") { notify("error", "운영 관리자 지정은 최고 관리자만 할 수 있습니다."); return; }
    await runAction(() => supabase.rpc("organization_update_member_role", { p_member_id: memberId, p_role: nextRole }), "구성원 역할을 변경했습니다.");
  };
  const updateMemberStatus = async (memberId: string, status: string) => {
    const member = members.find(entry => entry.id === memberId);
    if (!member || member.role === "owner" || member.user_id === user?.id) { notify("error", "최고 관리자 또는 본인 계정은 제거·비활성화할 수 없습니다."); return; }
    await runAction(() => supabase.rpc("organization_set_member_status", { p_member_id: memberId, p_status: status }), status === "removed" ? "구성원을 제거했습니다." : status === "suspended" ? "구성원을 비활성화했습니다." : "구성원을 다시 활성화했습니다.");
  };
  const uploadLogo = async (file: File) => {
    if (!admin) return;
    if (file.size > 2 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      notify("error", "PNG, JPG, WEBP 형식의 2MB 이하 파일만 업로드할 수 있습니다."); return;
    }
    setLogoFile(file);
    setBusy(true);
    try {
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${orgId}/brand-${crypto.randomUUID()}.${extension}`;
      const result = await supabase.storage.from("organization-branding").upload(path, file, { upsert: false, contentType: file.type });
      if (result.error) throw result.error;
      setBrand(current => ({ ...current, logoUrl: supabase.storage.from("organization-branding").getPublicUrl(path).data.publicUrl }));
      notify("success", "로고를 업로드했습니다. 저장을 누르면 브랜드에 적용됩니다.");
    } catch (error: any) { notify("error", error?.message || "로고 업로드에 실패했습니다."); }
    finally { setBusy(false); }
  };
  const saveBrand = async (event: FormEvent) => {
    event.preventDefault();
    if (!admin || !/^#[0-9A-Fa-f]{6}$/.test(brand.color) || brand.name.trim().length < 2) {
      notify("error", "조직 이름과 올바른 HEX 색상을 입력해 주세요."); return;
    }
    await runAction(() => supabase.from("organizations").update({
      name: brand.name.trim(), branding: { ...(org.branding || {}), primaryColor: brand.color, logoUrl: brand.logoUrl || null }, settings: { ...(org.settings || {}), retentionDays }
    }).eq("id", orgId), "조직 브랜드 설정을 저장했습니다.");
  };
  const requestDeactivation = async (event: FormEvent) => {
    event.preventDefault();
    if (!admin || deactivationReason.trim().length < 5) return;
    await runAction(() => supabase.from("organization_audit_logs").insert({
      organization_id: orgId, actor_id: user?.id, action: "workspace.deactivation_requested",
      resource_type: "organizations", resource_id: orgId, details: { reason: deactivationReason.trim(), requested_at: new Date().toISOString() }
    }), "비활성화 요청을 기록했습니다. 플랫폼 운영팀의 검토가 필요합니다.");
    setDeactivationReason("");
  };

  const setItemPhoto = (file: File | null) => {
    if (itemPreview.startsWith("blob:")) URL.revokeObjectURL(itemPreview);
    if (!file) { setItemFile(null); setItemPreview(""); return; }
    const validationError = validateImageFile(file);
    if (validationError) { notify("error", validationError); setItemFile(null); setItemPreview(""); return; }
    setItemFile(file);
    setItemPreview(URL.createObjectURL(file));
  };
  const onDropItem = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) setItemPhoto(file);
  };
  const onDropLogo = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) void uploadLogo(file);
  };
  const openDrawer = (kind: DrawerKind) => {
    setDrawer(kind);
    if (kind === "item") setItemDraft(current => ({ ...current, location_id: selectedLocation || "" }));
    if (kind === "task") setTaskDraft(current => ({ ...current, location_id: selectedLocation || "" }));
  };

  if (authLoading || loading) return <div className="grid min-h-screen place-items-center bg-[#F5F7FA]"><Loader2 className="h-6 w-6 animate-spin text-[#1769E8]" /></div>;
  if (!user) return <Redirect to="/login" />;
  if (!org) return <main className="p-10"><h1 className="text-lg font-bold">워크스페이스를 찾을 수 없습니다.</h1><Link href="/organizations" className="mt-3 inline-block text-sm text-[#1769E8]">조직 목록으로 이동</Link></main>;
  if (!nav.some(entry => entry.id === section)) return <Redirect to={`/organizations/${orgId}`} />;

  const title = nav.find(entry => entry.id === section)?.label || "대시보드";
  const downloadQrCsv = () => exportToCsv("safetag-workspace-qr-tags.csv", ["태그 코드", "유형", "연결 대상", "상태"], qrs.map(qr => [shortCode(qr.token), qr.qr_type === "item" ? "물품" : "공간", qr.qr_type === "item" ? items.find(item => item.id === qr.item_id)?.title || "미지정" : locationName(qr.location_id), qr.status === "active" ? "활성" : qr.status === "disabled" ? "비활성" : "폐기"]));

  const downloadOperationsCsv = () => {
    const headers = ["물품명","유형","상태","공간","접수일","반환일","담당자"];
    const rows = items.map(item => [item.title,item.record_type,statusLabels[item.status] || item.status,locationName(item.location_id),item.created_at,item.returned_at || "",memberName(item.assigned_to)]);
    const csv = [headers,...rows].map(row => row.map(value => "\"" + String(value ?? "").replace(/"/g, "\"\"") + "\"").join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv],{type:"text/csv;charset=utf-8"}));
    const anchor = document.createElement("a"); anchor.href=url; anchor.download="safetag-operations.csv"; anchor.click(); URL.revokeObjectURL(url);
  };
  const locationTypeLabel = (type: string) => { const labels: Record<string,string> = {site:"사업장",campus:"캠퍼스",building:"건물",floor:"층",zone:"구역",room:"교실/부서",desk:"보관 장소",other:"기타"}; return labels[type] || "공간"; };
  const renderTree = (parentId: string | null, depth = 0): any => locations.filter(location => (location.parent_id || null) === parentId).map(location => {
    const children = locations.some(child => child.parent_id === location.id);
    const expanded = expandedLocations[location.id] ?? depth === 0;
    return (
      <div key={location.id}>
        <div className={`flex items-center rounded-xl transition ${selectedLocation === location.id ? "bg-[#EEF4FF]" : "hover:bg-[#F8FAFC]"}`}>
          <button type="button" onClick={() => { setSelectedLocation(location.id); setQrTargetType("location"); setQrTargetId(location.id); }} className="flex min-w-0 flex-1 items-center gap-2 py-2.5 text-left text-sm" style={{ paddingLeft: 12 + depth * 17 }}>
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${selectedLocation === location.id ? "bg-[#1769E8]" : "bg-[#C5CDD8]"}`} />
            <span className={`min-w-0 flex-1 truncate ${selectedLocation === location.id ? "font-semibold text-[#1769E8]" : "text-[#475467]"}`}>{location.name}</span><StatusPill label={locationTypeLabel(location.location_type)} />
            <span className="text-[10px] text-[#98A2B3]">{location.location_type}</span>
          </button>
          {children && <button type="button" aria-label={location.name + (expanded ? " 하위 공간 접기" : " 하위 공간 펼치기")} aria-expanded={expanded} onClick={() => setExpandedLocations(current => ({ ...current, [location.id]: !expanded }))} className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#98A2B3] hover:bg-white"><ChevronRight className={`h-4 w-4 transition-transform ${expanded ? "rotate-90" : ""}`} /></button>}
          {operator && <><button type="button" onClick={() => editLocation(location)} aria-label={location.name + " 수정"} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#667085] hover:bg-white"><Pencil className="h-3.5 w-3.5" /></button>{admin && <button type="button" onClick={() => void deleteLocation(location)} aria-label={location.name + " 삭제"} className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#B42318] hover:bg-white"><Trash2 className="h-3.5 w-3.5" /></button>}</>}
        </div>
        {children && expanded && <div>{renderTree(location.id, depth + 1)}</div>}
      </div>
    );
  });

  return <div className="min-h-screen bg-[#F5F7FA] text-[#172033]">
    <header className="sticky top-0 z-30 border-b border-[#E7EBF1] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-3 px-4 py-3">
        <div className="relative">
          <button type="button" aria-expanded={workspaceOpen} onClick={() => setWorkspaceOpen(value => !value)} className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-[#F7F9FC]">
            <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl text-white" style={{ background: org.branding?.primaryColor || "#1769E8" }}>
              {org.branding?.logoUrl ? <img src={org.branding.logoUrl} alt="" className="h-full w-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <Building2 className="h-5 w-5" />}
            </div>
            <span className="min-w-0"><span className="block text-[10px] font-bold tracking-[.14em] text-[#98A2B3]">SAFETAG WORKSPACE</span><span className="block max-w-[220px] truncate text-sm font-bold">{org.name}</span></span>
            <ChevronDown className="h-4 w-4 text-[#98A2B3]" />
          </button>
          {workspaceOpen && <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-[#E6EBF2] bg-white p-2 shadow-xl">
            <p className="px-3 py-2 text-[10px] font-bold tracking-widest text-[#98A2B3]">내 워크스페이스</p>
            {orgChoices.map(choice => <Link key={choice.organizations.id} href={`/organizations/${choice.organizations.id}`} onClick={() => setWorkspaceOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-[#F7F9FC]"><Building2 className="h-4 w-4 text-[#667085]" /><span className="min-w-0 flex-1 truncate">{choice.organizations.name}</span>{choice.organizations.id === orgId && <Check className="h-4 w-4 text-[#1769E8]" />}</Link>)}
            <Link href="/organizations" className="mt-1 flex items-center gap-2 border-t border-[#EEF1F5] px-3 py-3 text-xs font-semibold text-[#1769E8]"><Plus className="h-4 w-4" /> 워크스페이스 허브</Link>
          </div>}
        </div>
        <div className="flex items-center gap-2"><button type="button" onClick={() => setSidebarOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-[#E6EBF2] bg-white lg:hidden" aria-label="워크스페이스 메뉴 열기"><Menu className="h-5 w-5" /></button><span className="hidden rounded-full bg-[#F2F4F7] px-3 py-2 text-xs font-semibold text-[#667085] sm:inline-flex">{roleLabels[role]}</span></div>
      </div>
    </header>
    <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-6 lg:grid-cols-[248px_minmax(0,1fr)]">
      {sidebarOpen && <button type="button" aria-label="메뉴 닫기" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-[#101828]/40 lg:hidden" />}
      <aside className={`${sidebarOpen ? "fixed inset-y-0 left-0 z-50 w-[min(300px,85vw)] overflow-y-auto rounded-none shadow-2xl" : "hidden lg:sticky lg:top-[78px] lg:block"} h-fit rounded-2xl border border-[#E6EBF2] bg-white p-3`}>
        <p className="px-3 pb-3 pt-2 text-[10px] font-bold tracking-[.16em] text-[#98A2B3]">WORKSPACE</p>
        <div className="mb-2 flex items-center justify-between px-3 lg:hidden"><span className="text-xs font-bold text-[#667085]">워크스페이스 메뉴</span><button type="button" onClick={() => setSidebarOpen(false)} aria-label="메뉴 닫기"><X className="h-5 w-5" /></button></div><nav className="space-y-1">{nav.map(entry => {
          const Icon = entry.icon;
          return <Link key={entry.id} href={entry.id === "overview" ? `/organizations/${orgId}` : `/organizations/${orgId}/${entry.id}`} onClick={() => setSidebarOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] font-semibold transition ${section === entry.id ? "bg-[#EEF4FF] text-[#1769E8]" : "text-[#667085] hover:bg-[#F8FAFC] hover:text-[#344054]"}`}><Icon className="h-[17px] w-[17px]" />{entry.label}</Link>;
        })}</nav>
        <div className="mt-5 border-t border-[#EEF1F5] pt-3"><div className="rounded-xl bg-[#F7F9FC] px-3 py-3 text-xs text-[#667085]"><ShieldCheck className="mr-1 inline h-4 w-4 text-[#1769E8]" />{roleLabels[role]} 권한으로 접속 중</div><Link href="/dashboard" onClick={() => setSidebarOpen(false)} className="mt-2 block rounded-lg px-3 py-2 text-xs font-semibold text-[#475467] hover:bg-[#F8FAFC]">← SafeTag 개인 홈으로 돌아가기</Link>{platformAdmin && <Link href="/admin" onClick={() => setSidebarOpen(false)} className="block rounded-lg px-3 py-2 text-xs font-semibold text-[#475467] hover:bg-[#F8FAFC]">관리자 콘솔로 이동</Link>}</div>
      </aside>
      <main className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold tracking-[.16em] text-[#1769E8]">{org.organization_type === "school" ? "SCHOOL WORKSPACE" : "BUSINESS WORKSPACE"}</p><h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1><p className="mt-1 text-sm text-[#667085]">{section === "overview" ? "분실물 접수부터 소유자 반환까지 핵심 운영 지표를 확인합니다." : section === "operations" ? "분실물, 반환 요청, 담당 업무를 하나의 운영 보드에서 처리합니다." : section === "spaces" ? "공간 구조를 구성하고 실제 스캔 가능한 QR 태그를 발급합니다." : section === "members" ? "구성원 초대와 역할 및 접근 상태를 관리합니다." : "조직 브랜드 설정과 주요 활동 감사 기록을 관리합니다."}</p></div>
          {operator && <div className="flex flex-wrap gap-2">{section === "operations" && <><button type="button" className={secondary} onClick={() => openDrawer("task")}><Plus className="h-4 w-4" /> 업무 등록</button><button type="button" className={primary} onClick={() => openDrawer("item")}><Plus className="h-4 w-4" /> 습득물 등록</button></>}{section === "spaces" && <button type="button" className={primary} onClick={() => { setEditingLocationId(null); setLocationDraft({ name: "", location_type: "building", parent_id: selectedLocation || "", address: "", description: "" }); openDrawer("location"); }}><Plus className="h-4 w-4" /> 공간 추가</button>}{section === "members" && admin && <button type="button" className={primary} onClick={() => openDrawer("invite")}><Plus className="h-4 w-4" /> 구성원 초대</button>}</div>}
        </div>

        {section === "overview" && <>
          <div className="flex justify-end"><button type="button" onClick={downloadOperationsCsv} className={secondary}><Download className="h-4 w-4" /> 운영 실적 CSV 다운로드</button></div>
          {(locations.length === 0 || items.length === 0) && <section className={panel + " p-5"}><h2 className="font-bold">워크스페이스 시작 가이드</h2><p className="mt-1 text-xs text-[#667085]">초기 운영을 위한 세 단계를 완료하세요.</p><div className="mt-4 grid gap-2 md:grid-cols-3"><button type="button" onClick={() => { setPath(`/organizations/${orgId}/spaces`); openDrawer("location"); }} className="rounded-xl border p-4 text-left text-sm font-semibold">① 공간 구조 등록하기</button><button type="button" onClick={() => setPath(`/organizations/${orgId}/spaces`)} className="rounded-xl border p-4 text-left text-sm font-semibold">② 장소/물품 QR 발급하기</button><button type="button" onClick={() => { setPath(`/organizations/${orgId}/members`); openDrawer("invite"); }} className="rounded-xl border p-4 text-left text-sm font-semibold">③ 운영 관리자 초대하기</button></div></section>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "보관 중인 습득물", value: items.filter(item => ["found", "stored", "owner_verification"].includes(item.status)).length, hint: "현재 조직에서 보관 중", to: "operations", tab: "stored", icon: Archive },
              { label: "처리 대기 반환 요청", value: pendingReturns.length, hint: "검토가 필요한 요청", to: "operations", tab: "pending", icon: Clock3 },
              { label: "활성 QR 태그 수", value: activeQrs.length, hint: "현재 사용 가능한 태그", to: "spaces", tab: "all", icon: QrCode },
              { label: "보관 기한 임박", value: retentionDueSoon, hint: "기본 보관 기한 7일 이내", to: "operations", tab: "all", icon: CalendarClock },
              { label: "평균 반환 소요 시간", value: avgReturnDays === null ? "0시간" : (avgReturnDays * 24).toFixed(1) + "시간", hint: avgReturnDays === null ? "반환 이력 없음" : "접수부터 인계까지", to: "overview", tab: "all", icon: Activity }
            ].map(metric => { const Icon = metric.icon; return <button key={metric.label} type="button" onClick={() => { if (metric.to === "operations") setOperationTab(metric.tab); setPath(metric.to === "overview" ? `/organizations/${orgId}` : `/organizations/${orgId}/${metric.to}`); }} className={`${panel} p-5 text-left transition hover:-translate-y-0.5 hover:shadow-md`}><div className="flex items-center justify-between"><span className="text-sm font-medium text-[#667085]">{metric.label}</span><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EEF4FF] text-[#1769E8]"><Icon className="h-4 w-4" /></span></div><p className="mt-4 text-3xl font-bold tabular-nums">{metric.value}</p><p className="mt-1 text-xs text-[#98A2B3]">{metric.hint}</p></button>; })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-bold">운영 인사이트</h2><p className="mt-1 text-xs text-[#98A2B3]">접수 발생 위치와 처리 상태를 분석합니다.</p></div><div className="flex rounded-xl border border-[#E6EBF2] bg-white p-1">{[{id:"7",label:"최근 7일"},{id:"30",label:"최근 30일"},{id:"all",label:"전체"}].map(option => <button key={option.id} type="button" onClick={() => setPeriod(option.id)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${period === option.id ? "bg-[#EEF4FF] text-[#1769E8]" : "text-[#667085]"}`}>{option.label}</button>)}</div></div>
          <div className="grid gap-4 xl:grid-cols-2">
            <section className={panel + " flex min-h-[280px] flex-col p-5"}><h3 className="font-bold">공간별 분실물 발생 현황</h3><p className="mt-1 text-xs text-[#98A2B3]">선택 기간 내 등록된 물품 기준</p>{periodItems.length === 0 ? <div className="flex flex-1 items-center justify-center"><Empty icon={MapPin} title="표시할 접수 데이터가 없습니다" description="선택한 기간에 등록된 분실물이 없습니다." /></div> : locations.length === 0 ? <div className="flex flex-1 items-center justify-center"><Empty icon={MapPin} title="등록된 공간이 없습니다" description="공간을 등록하면 위치별 접수 현황을 확인할 수 있습니다." action={operator ? () => openDrawer("location") : undefined} actionLabel="첫 공간 만들기" /></div> : <div className="mt-5 flex-1 space-y-4">{locations.map(location => ({ ...location, count: periodItems.filter(item => item.location_id === location.id).length })).sort((a, b) => b.count - a.count).slice(0, 6).map(location => <div key={location.id}><div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="truncate font-medium">{location.name}</span><span className="tabular-nums text-[#667085]">{location.count}건</span></div><div className="h-2 overflow-hidden rounded-full bg-[#F0F2F5]"><div className="h-full rounded-full bg-[#1769E8]" style={{ width: Math.max(0, location.count / Math.max(1, periodItems.length) * 100) + "%" }} /></div></div>)}</div>}</section>
            <section className={panel + " flex min-h-[280px] flex-col p-5"}><h3 className="font-bold">처리 상태별 비율</h3><p className="mt-1 text-xs text-[#98A2B3]">선택 기간 내 접수 건 기준</p>{periodItems.length === 0 ? <div className="flex flex-1 items-center justify-center"><Empty icon={Activity} title="표시할 상태 데이터가 없습니다" description="분실물 접수 후 보관·반환 상태 비율이 표시됩니다." /></div> : <><div className="mt-6 flex h-4 overflow-hidden rounded-full bg-[#F0F2F5]">{[{key:"stored",count:periodItems.filter(item => ["found", "stored", "owner_verification"].includes(item.status)).length,color:"#1769E8"},{key:"pending",count:periodItems.filter(item => item.status === "return_pending" || returns.some(request => request.item_id === item.id && request.status === "pending")).length,color:"#F59E0B"},{key:"returned",count:periodItems.filter(item => item.status === "returned").length,color:"#12B76A"}].map(part => <div key={part.key} style={{ width: (part.count / Math.max(1, periodItems.length) * 100) + "%", background: part.color }} />)}</div><div className="mt-5 grid grid-cols-3 gap-3">{[{label:"보관 중",count:periodItems.filter(item => ["found", "stored", "owner_verification"].includes(item.status)).length,color:"#1769E8"},{label:"반환 대기",count:periodItems.filter(item => item.status === "return_pending" || returns.some(request => request.item_id === item.id && request.status === "pending")).length,color:"#F59E0B"},{label:"반환 완료",count:periodItems.filter(item => item.status === "returned").length,color:"#12B76A"}].map(part => <div key={part.label}><div className="flex items-center gap-1.5 text-xs text-[#667085]"><span className="h-2 w-2 rounded-full" style={{ background: part.color }} />{part.label}</div><p className="mt-2 text-2xl font-bold tabular-nums">{part.count}</p></div>)}</div></>}</section>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <section className={panel + " p-5"}><div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold">최근 접수된 분실물</h3><p className="mt-1 text-xs text-[#98A2B3]">가장 최근 등록된 항목</p></div><button type="button" onClick={() => setPath(`/organizations/${orgId}/operations`)} className="text-xs font-semibold text-[#1769E8]">전체 보기</button></div>{items.slice(0, 4).length ? items.slice(0, 4).map(item => <div key={item.id} className="flex items-center gap-3 border-t border-[#F0F2F5] py-3"><ItemThumb item={item} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs text-[#98A2B3]">{locationName(item.location_id)} · {dateTime(item.created_at)}</p></div><StatusPill label={statusLabels[item.status] || item.status} /></div>) : <Empty icon={Package} title="아직 접수된 분실물이 없습니다" description="첫 습득물을 등록하면 이곳에서 확인할 수 있습니다." action={operator ? () => openDrawer("item") : undefined} actionLabel="습득물 등록" />}</section>
            <section className={panel + " p-5"}><div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold">긴급 처리 필요 항목</h3><p className="mt-1 text-xs text-[#98A2B3]">반환 요청과 기한 임박 업무</p></div><button type="button" onClick={() => setPath(`/organizations/${orgId}/operations`)} className="text-xs font-semibold text-[#1769E8]">운영 보드</button></div>{pendingReturns.slice(0, 2).map(request => <div key={request.id} className="border-t border-[#F0F2F5] py-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{items.find(item => item.id === request.item_id)?.title || "물품 반환 요청"}</p><StatusPill label="반환 검토" tone="warning" /></div><p className="mt-1 text-xs text-[#667085]">{request.claimant_name} · {dateTime(request.created_at)}</p></div>)}{urgentTasks.slice(0, 2).map(task => <div key={task.id} className="border-t border-[#F0F2F5] py-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{task.title}</p><StatusPill label={task.priority === "urgent" ? "긴급" : "기한 임박"} tone="danger" /></div><p className="mt-1 text-xs text-[#667085]">{task.due_at ? "마감 " + dateTime(task.due_at) : "기한 미지정"} · {memberName(task.assigned_to)}</p></div>)}{pendingReturns.length === 0 && urgentTasks.length === 0 && <Empty icon={CheckCircle2} title="긴급 처리 항목이 없습니다" description="현재 우선 확인이 필요한 반환 요청이나 업무가 없습니다." action={operator ? () => openDrawer("task") : undefined} actionLabel="업무 등록" />}</section>
          </div>
        </>}

        {section === "operations" && <section className={panel + " overflow-hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F5] p-4"><div className="flex flex-wrap gap-2">{[{id:"all",label:"전체"},{id:"stored",label:"보관 중"},{id:"pending",label:"반환 요청 대기"},{id:"returned",label:"반환 완료"},{id:"mine",label:"내 담당 업무"}].map(tab => <button key={tab.id} type="button" onClick={() => setOperationTab(tab.id)} className={`rounded-xl px-4 py-2.5 text-xs font-semibold ${operationTab === tab.id ? "bg-[#EEF4FF] text-[#1769E8]" : "text-[#667085] hover:bg-[#F8FAFC]"}`}>{tab.label}</button>)}</div><div className="relative w-full sm:w-64"><Search className="absolute left-3 top-3 h-4 w-4 text-[#98A2B3]" /><input value={search} onChange={event => setSearch(event.target.value)} className="h-10 w-full rounded-xl border border-[#E6EBF2] pl-9 pr-3 text-sm outline-none focus:border-[#1769E8]" placeholder="물품·분류·공간 검색" /></div></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-[#FAFBFC] text-xs text-[#667085]"><tr>{["물품","분류","보관 공간","담당자","상태","연결 QR","처리"].map(label => <th key={label} className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#F0F2F5]">{filteredItems.map(item => {
            const qr = qrs.find(entry => entry.qr_type === "item" && entry.item_id === item.id && entry.status === "active");
            const pending = returns.find(request => request.item_id === item.id && ["pending", "approved"].includes(request.status));
            return <tr key={item.id} className="hover:bg-[#FCFDFE]"><td className="px-4 py-3"><div className="flex items-center gap-3"><ItemThumb item={item} /><div><p className="font-semibold">{item.title}</p><p className="mt-1 text-[11px] text-[#98A2B3]">{item.record_type === "lost" ? "분실 신고" : "습득 접수"} · {dateTime(item.created_at)}</p></div></div></td><td className="px-4 py-3 text-[#667085]">{item.category || "기타"}</td><td className="px-4 py-3 text-[#667085]">{locationName(item.location_id)}</td><td className="px-4 py-3 text-[#667085]">{memberName(item.assigned_to)}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-1"><StatusPill label={pending ? "반환 요청" : statusLabels[item.status] || item.status} tone={pending ? "warning" : "default"} />{isRetentionExpired(item) && <StatusPill label="보관 기한 만료" tone="warning" />}{!isRetentionExpired(item) && retentionDaysLeft(item) <= 7 && !["returned","donated","disposed","cancelled"].includes(item.status) && <StatusPill label={`보관 종료 D-${retentionDaysLeft(item)}`} tone="warning" />}</div></td><td className="px-4 py-3 font-mono text-xs text-[#667085]">{qr ? shortCode(qr.token) : "미발급"}</td><td className="px-4 py-3"><div className="flex items-center gap-2">{pending && <button type="button" onClick={() => { setReviewing(pending); setReviewNote(""); setDrawer("return"); }} className="rounded-lg bg-[#EEF4FF] px-3 py-2 text-xs font-semibold text-[#1769E8]">{pending.status === "approved" ? "인계 처리" : "요청 검토"}</button>}<select aria-label={item.title + " 상태"} value={item.status} onChange={event => void updateItemStatus(item.id, event.target.value)} disabled={!operator} className="h-9 max-w-32 rounded-lg border border-[#E6EBF2] bg-white px-2 text-xs disabled:opacity-60">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></td></tr>;
          })}{visibleTasks.map(task => <tr key={"task-" + task.id} className="bg-[#FAFBFC]"><td className="px-4 py-3"><p className="font-semibold">{task.title}</p><p className="mt-1 text-[11px] text-[#98A2B3]">운영 업무 · {task.due_at ? "마감 " + dateTime(task.due_at) : "기한 미지정"}</p></td><td className="px-4 py-3 text-[#667085]">업무</td><td className="px-4 py-3 text-[#667085]">{locationName(task.location_id)}</td><td className="px-4 py-3 text-[#667085]">{memberName(task.assigned_to)}</td><td className="px-4 py-3"><StatusPill label={taskLabels[task.status] || task.status} /></td><td className="px-4 py-3 text-xs text-[#98A2B3]">—</td><td className="px-4 py-3"><select aria-label={task.title + " 업무 상태"} value={task.status} onChange={event => void updateTaskStatus(task.id, event.target.value)} disabled={!operator} className="h-9 rounded-lg border border-[#E6EBF2] px-2 text-xs">{Object.entries(taskLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></td></tr>)}</tbody></table></div>
          {filteredItems.length === 0 && visibleTasks.length === 0 && <Empty icon={Package} title="조건에 맞는 항목이 없습니다" description="검색어나 상태 필터를 바꾸거나 새 습득물을 등록하세요." action={operator ? () => openDrawer("item") : undefined} actionLabel="습득물 등록" />}
                  </section>}

        {section === "spaces" && <div className="grid gap-4 xl:grid-cols-[minmax(280px,.82fr)_minmax(0,1.4fr)]">
          <section className={panel + " p-4"}><div className="mb-4 flex items-center justify-between"><div><h2 className="font-bold">공간 구조</h2><p className="mt-1 text-xs text-[#98A2B3]">캠퍼스·사업장부터 하위 공간까지</p></div><button type="button" onClick={() => { setEditingLocationId(null); setLocationDraft({ name: "", location_type: "building", parent_id: selectedLocation || "", address: "", description: "" }); openDrawer("location"); }} className="grid h-9 w-9 place-items-center rounded-xl border border-[#E6EBF2] text-[#1769E8]" aria-label="공간 추가"><Plus className="h-4 w-4" /></button></div>
            {locations.length ? <div className="space-y-1">{renderTree(null)}{locations.filter(location => location.parent_id && !locations.some(parent => parent.id === location.parent_id)).map(location => <div key={location.id}>{renderTree(location.parent_id)}</div>)}</div> : <Empty icon={FolderTree} title="공간 구조가 비어 있습니다" description="캠퍼스 또는 사업장을 만든 뒤 건물, 층, 교실을 하위 공간으로 추가하세요." action={operator ? () => openDrawer("location") : undefined} actionLabel="첫 공간 만들기" />}
            <div className="mt-5 border-t border-[#EEF1F5] pt-4"><h3 className="mb-2 text-xs font-bold text-[#667085]">공간 유형</h3><p className="text-xs leading-6 text-[#98A2B3]">사업장 / 캠퍼스 → 건물 → 층 → 구역 / 교실 / 부서</p></div>
          </section>
          <section className={panel + " min-w-0 p-5"}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">QR 발급 및 인쇄 센터</h2><p className="mt-1 text-xs text-[#98A2B3]">선택한 공간 또는 물품에 스캔 가능한 QR을 발급합니다.</p></div><div className="flex rounded-xl bg-[#F4F6F9] p-1">{[{id:"location",label:"장소 QR"},{id:"item",label:"물품 QR"}].map(option => <button key={option.id} type="button" onClick={() => { setQrTargetType(option.id as "item" | "location"); setQrTargetId(option.id === "location" ? selectedLocation : ""); }} className={`rounded-lg px-3 py-2 text-xs font-semibold ${qrTargetType === option.id ? "bg-white text-[#1769E8] shadow-sm" : "text-[#667085]"}`}>{option.label}</button>)}</div></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]"><label className="text-xs font-semibold text-[#667085]">발급 대상<select value={qrTargetId} onChange={event => setQrTargetId(event.target.value)} className={field}><option value="">대상을 선택하세요</option>{(qrTargetType === "location" ? activeLocations : items).map(target => <option key={target.id} value={target.id}>{target.name || target.title}</option>)}</select></label><label className="text-xs font-semibold text-[#667085]">발급 수량<input type="number" min={1} max={50} value={qrQuantity} onChange={event => setQrQuantity(Math.min(50, Math.max(1, Number(event.target.value) || 1)))} className={field} /></label></div>
            <button type="button" disabled={!operator || !qrTargetId || busy} onClick={() => void createQrBatch()} className={primary + " mt-3 w-full"}><QrCode className="h-4 w-4" />{busy ? "발급 중…" : "QR 발급하기"}</button>
            {qrTargetId && selectedQrTarget && <div className="mt-5 rounded-2xl bg-[#F7F9FC] p-4"><p className="text-sm font-semibold">{selectedQrTarget.name || selectedQrTarget.title}</p><p className="mt-1 text-xs text-[#98A2B3]">{qrRows.length}개 발급 · {qrRows.filter(qr => qr.status === "active").length}개 활성</p></div>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-bold">발급된 QR 태그</h3><div className="flex items-center gap-2"><button type="button" onClick={downloadQrCsv} disabled={qrs.length === 0} className={secondary + " h-9 px-3 text-xs"}><Download className="h-3.5 w-3.5" /> CSV</button><div className="relative w-48"><Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#98A2B3]" /><input value={qrSearch} onChange={event => setQrSearch(event.target.value)} placeholder="태그 코드 검색" className="h-9 w-full rounded-lg border border-[#E6EBF2] pl-8 pr-2 text-xs" /></div></div></div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">{qrs.filter(qr => (!qrTargetId || (qr.qr_type === qrTargetType && (qrTargetType === "item" ? qr.item_id : qr.location_id) === qrTargetId)) && shortCode(qr.token).toLowerCase().includes(qrSearch.toLowerCase())).map(qr => <QrCard key={qr.id} qr={qr} targetName={qr.qr_type === "item" ? items.find(item => item.id === qr.item_id)?.title : locationName(qr.location_id)} image={qrPreview[qr.id]} onImage={() => void ensureQrImage(qr)} onDownload={() => void downloadQr(qr)} onPrint={() => void printQr(qr)} onToggle={() => { const activating = qr.status !== "active"; if (!activating && !window.confirm("이 QR 태그를 비활성화할까요? 비활성화하면 스캔해도 조직 안내 페이지를 열 수 없습니다.")) return; void runAction(() => supabase.from("organization_qr_codes").update({ status: activating ? "active" : "disabled" }).eq("id", qr.id), activating ? "QR 태그를 다시 활성화했습니다." : "QR 태그를 비활성화했습니다."); }} />)}</div>
            {qrs.length === 0 && <p className="py-8 text-center text-sm text-[#98A2B3]">아직 발급된 QR 태그가 없습니다. 대상을 선택하고 QR을 발급하세요.</p>}
          </section>
        </div>}

        {section === "members" && <section className={panel + " overflow-hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F5] p-5"><div><h2 className="font-bold">조직 구성원</h2><p className="mt-1 text-xs text-[#98A2B3]">역할과 초대 상태를 한곳에서 관리합니다.</p></div><div className="flex items-center gap-2"><span className="text-xs text-[#667085]">{members.length}명</span>{admin && <button type="button" onClick={() => openDrawer("invite")} className={primary}><Plus className="h-4 w-4" /> 구성원 초대</button>}</div></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-[#FAFBFC] text-xs text-[#667085]"><tr><th className="px-5 py-3">구성원</th><th className="px-4 py-3">상태</th><th className="w-36 px-4 py-3">역할</th><th className="px-5 py-3 text-right">관리</th></tr></thead><tbody className="divide-y divide-[#F0F2F5]">{members.map(member => {
            const name = member.users?.full_name || member.users?.email || "이름 미등록";
            return <tr key={member.id}><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-[#EEF4FF] text-sm font-bold text-[#1769E8]">{member.users?.avatar_url ? <img src={member.users.avatar_url} alt="" className="h-full w-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : name.slice(0, 1).toUpperCase()}</div><div><p className="font-semibold">{name}</p><p className="mt-1 text-xs text-[#98A2B3]">{member.users?.email || "이메일 정보 없음"}</p></div></div></td><td className="px-4 py-4"><StatusPill label={member.status === "active" ? "활성" : member.status === "suspended" ? "비활성" : member.status === "invited" ? "초대 대기" : "제거됨"} tone={member.status === "active" ? "success" : "default"} /><p className="mt-1 text-[10px] text-[#98A2B3]">{member.joined_at ? "가입 " + dateTime(member.joined_at) : "초대 만료 정보는 초대 목록 참조"}</p></td><td className="px-4 py-4">{admin && member.role !== "owner" && member.user_id !== user.id ? <select value={member.role} onChange={event => void updateRole(member.id, event.target.value)} className="h-10 w-36 rounded-lg border border-[#E6EBF2] bg-white px-2 text-xs">{role === "owner" && <option value="admin">운영 관리자</option>}<option value="manager">현장 관리자</option><option value="staff">운영 담당자</option><option value="member">일반 구성원</option><option value="viewer">조회 전용</option></select> : <span className="text-xs font-semibold">{roleLabels[member.role] || member.role}</span>}</td><td className="px-5 py-4 text-right">{admin && member.role !== "owner" && member.user_id !== user.id && <select aria-label={name + " 구성원 관리"} defaultValue="" onChange={event => { if (event.target.value) void updateMemberStatus(member.id, event.target.value); event.target.value = ""; }} className="h-9 rounded-lg border border-[#E6EBF2] bg-white px-2 text-xs"><option value="" disabled>더보기</option><option value={member.status === "active" ? "suspended" : "active"}>{member.status === "active" ? "비활성화" : "다시 활성화"}</option><option value="removed">구성원 제거</option></select>}</td></tr>;
          })}</tbody></table></div>
          {members.length === 0 && <Empty icon={Users} title="아직 구성원이 없습니다" description="이메일로 초대해 조직 운영을 시작하세요." action={admin ? () => openDrawer("invite") : undefined} actionLabel="구성원 초대" />}
          {invites.some(invite => !invite.accepted_at) && <div className="border-t border-[#EEF1F5] p-5"><h3 className="mb-3 text-sm font-bold">대기·만료된 초대</h3><div className="space-y-2">{invites.filter(invite => !invite.accepted_at).map(invite => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAFBFC] px-3 py-3 text-xs"><div><p className="font-semibold">{invite.email || "이메일 미지정 초대"} · {roleLabels[invite.role]}</p><p className="mt-1 text-[#98A2B3]">{invite.accepted_at ? "수락됨" : new Date(invite.expires_at) < new Date() ? "만료됨" : "수락 대기"} · 만료 {dateTime(invite.expires_at)}</p></div>{!invite.accepted_at && admin && <div className="flex items-center gap-3">{invite.email && <button type="button" disabled={busy} onClick={() => void copyFreshInviteLink(invite)} className="font-semibold text-[#1769E8]">새 초대 링크 발급·복사</button>}{invite.email && <button type="button" disabled={busy} onClick={() => void resendInvite(invite)} className="font-semibold text-[#1769E8]">초대 재발송</button>}<button type="button" disabled={busy} onClick={() => void runAction(() => supabase.rpc("organization_revoke_invite", { p_invite_id: invite.id }), "초대를 취소했습니다.")} className="text-[#D92D20]">초대 취소</button></div>}</div>)}</div></div>}
        </section>}

        {section === "settings" && <section className={panel + " overflow-hidden"}>
          <div className="flex gap-1 border-b border-[#EEF1F5] px-5 pt-4"><button type="button" onClick={() => setSettingsTab("brand")} className={`border-b-2 px-3 py-3 text-sm font-semibold ${settingsTab === "brand" ? "border-[#1769E8] text-[#1769E8]" : "border-transparent text-[#667085]"}`}>일반 및 브랜딩</button><button type="button" onClick={() => setSettingsTab("audit")} className={`border-b-2 px-3 py-3 text-sm font-semibold ${settingsTab === "audit" ? "border-[#1769E8] text-[#1769E8]" : "border-transparent text-[#667085]"}`}>감사 로그</button></div>
          {settingsTab === "brand" ? admin ? <form onSubmit={saveBrand} className="grid gap-5 p-5 lg:grid-cols-2"><div className="space-y-4"><label className="block text-sm font-semibold">조직명<input className={field} value={brand.name} onChange={event => setBrand({ ...brand, name: event.target.value })} maxLength={120} required /></label><div><p className="text-sm font-semibold">브랜드 컬러</p><div className="mt-2 flex flex-wrap items-center gap-2"><input type="color" value={brand.color} onChange={event => setBrand({ ...brand, color: event.target.value })} className="h-11 w-14 rounded-lg border p-1" /><input value={brand.color} onChange={event => setBrand({ ...brand, color: event.target.value })} className={field + " max-w-36 font-mono uppercase"} />{["#1769E8","#6941C6","#0E9384","#D97706","#344054"].map(color => <button type="button" key={color} onClick={() => setBrand({ ...brand, color })} className="h-8 w-8 rounded-full border" style={{background:color}} aria-label={color} />)}</div></div><div onDragOver={event => event.preventDefault()} onDrop={onDropLogo} className="rounded-2xl border-2 border-dashed border-[#D0D5DD] p-5"><p className="text-sm font-semibold">로고 드래그 앤 드롭 또는 파일 선택</p><input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {const file=event.target.files?.[0];if(file)void uploadLogo(file);}} className="mt-2 block w-full text-xs" /></div><label className="block text-sm font-semibold">기본 분실물 보관 기한<select value={retentionDays} onChange={event => setRetentionDays(Number(event.target.value))} className={field}><option value={7}>7일</option><option value={14}>14일</option><option value={30}>30일</option><option value={90}>90일</option></select></label><button type="submit" disabled={busy} className={primary}>{busy ? "저장 중…" : "브랜딩 저장"}</button></div><div className="rounded-2xl border border-[#E6EBF2] bg-[#F7F9FC] p-4"><p className="text-xs font-bold text-[#667085]">실시간 습득자 화면 미리보기</p><div className="mt-3 rounded-xl bg-white p-5"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl text-white" style={{background:brand.color}}>{brand.logoUrl ? <img src={brand.logoUrl} alt="" className="h-full w-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <Building2 />}</div><b>{brand.name || org.name}</b></div><h3 className="mt-5 text-lg font-bold">이 물품의 주인을 찾습니다</h3><p className="mt-2 text-xs text-[#667085]">발견한 물품 정보를 확인하고 소유자에게 전달해 주세요.</p><button type="button" className="mt-4 h-10 w-full rounded-lg text-white" style={{background:brand.color}}>분실물 정보 확인</button></div></div></form> : <div className="p-6 text-sm text-[#667085]">조직 관리자만 브랜딩 설정을 변경할 수 있습니다.</div> : <div className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">조직 활동 기록</h3><p className="mt-1 text-xs text-[#98A2B3]">누가 언제 어떤 변경을 수행했는지 확인합니다.</p></div><select value={auditFilter} onChange={event => setAuditFilter(event.target.value)} className="h-10 rounded-xl border border-[#E6EBF2] bg-white px-3 text-xs"><option value="all">모든 활동</option><option value="insert">등록</option><option value="update">수정</option><option value="delete">삭제</option><option value="return">반환</option><option value="invite">초대</option></select></div>
            {filteredAudit.length ? <div className="divide-y divide-[#F0F2F5]">{filteredAudit.map(entry => <div key={entry.id} className="flex items-start gap-3 py-4"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F2F4F7] text-[#667085]"><History className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{entry.users?.full_name || entry.users?.email || (entry.actor_id ? "조직 구성원" : "시스템 / 관리자")}</p><p className="mt-1 text-sm text-[#475467]">{eventLabel(entry.action)}</p><p className="mt-1 text-xs text-[#98A2B3]">{entry.resource_type === "organization_lost_found_items" ? "분실물" : entry.resource_type === "organization_return_requests" ? "반환 요청" : entry.resource_type === "organization_locations" ? "공간" : entry.resource_type === "organization_qr_codes" ? "QR 태그" : entry.resource_type === "organization_members" ? "구성원" : "조직 활동"} · {dateTime(entry.created_at)}</p></div></div>)}</div> : <Empty icon={History} title="감사 로그가 없습니다" description="조직에서 발생한 주요 활동이 이곳에 기록됩니다." />}
          </div>}
        </section>}
      </main>
    </div>

    {drawer && <div className="fixed inset-0 z-50"><button type="button" aria-label="닫기" className="absolute inset-0 bg-[#101828]/40 backdrop-blur-[2px]" onClick={() => setDrawer(null)} /><aside role="dialog" aria-modal="true" className="absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-white shadow-2xl"><div className="flex items-center justify-between border-b border-[#EEF1F5] px-6 py-5"><div><p className="text-[10px] font-bold tracking-widest text-[#1769E8]">SAFETAG WORKSPACE</p><h2 className="mt-1 text-lg font-bold">{drawer === "item" ? "습득물 / 분실 신고 등록" : drawer === "task" ? "운영 업무 등록" : drawer === "location" ? (editingLocationId ? "공간 수정" : "공간 추가") : drawer === "invite" ? "구성원 초대" : "반환 요청 검토"}</h2></div><button type="button" onClick={() => { setDrawer(null); if (drawer === "location") setEditingLocationId(null); }} className="grid h-9 w-9 place-items-center rounded-xl hover:bg-[#F2F4F7]"><X className="h-5 w-5" /></button></div>
      <div className="flex-1 overflow-y-auto p-6">
        {drawer === "settings" && <form id="settings-form" onSubmit={saveBrand} className="space-y-5">
          <label className="block text-sm font-semibold">조직 이름<input className={field} value={brand.name} onChange={event => setBrand({ ...brand, name: event.target.value })} maxLength={120} required /></label>
          <div><p className="text-sm font-semibold">브랜드 컬러</p><div className="mt-2 flex flex-wrap items-center gap-2"><input type="color" aria-label="브랜드 컬러 선택" value={/^#[0-9A-Fa-f]{6}$/.test(brand.color) ? brand.color : "#1769E8"} onChange={event => setBrand({ ...brand, color: event.target.value })} className="h-11 w-14 cursor-pointer rounded-lg border border-[#E6EBF2] bg-white p-1" /><input value={brand.color} onChange={event => setBrand({ ...brand, color: event.target.value })} maxLength={7} className={field + " max-w-36 font-mono uppercase"} />{["#1769E8", "#6941C6", "#0E9384", "#D97706", "#344054"].map(color => <button type="button" key={color} onClick={() => setBrand({ ...brand, color })} className="h-8 w-8 rounded-full border border-black/10" style={{ background: color }} aria-label={color} />)}</div></div>
          <div><p className="text-sm font-semibold">조직 로고</p><div role="button" tabIndex={0} onClick={() => document.getElementById("workspace-logo-input")?.click()} onKeyDown={event => { if (event.key === "Enter") document.getElementById("workspace-logo-input")?.click(); }} onDragOver={event => event.preventDefault()} onDrop={onDropLogo} className="mt-2 cursor-pointer rounded-2xl border-2 border-dashed border-[#D0D5DD] bg-[#FAFBFC] p-7 text-center hover:border-[#1769E8]"><ImagePlus className="mx-auto h-7 w-7 text-[#667085]" /><p className="mt-2 text-sm font-semibold">로고를 끌어다 놓거나 클릭해 선택</p><p className="mt-1 text-xs text-[#98A2B3]">PNG, JPG, WEBP · 최대 2MB</p><input id="workspace-logo-input" hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={event => { const file = event.target.files?.[0]; if (file) void uploadLogo(file); event.currentTarget.value = ""; }} /></div></div>
          <aside className="rounded-2xl border border-[#E6EBF2] bg-[#F7F9FC] p-4"><p className="text-[10px] font-bold tracking-widest text-[#667085]">LIVE SCAN PREVIEW</p><div className="mt-3 overflow-hidden rounded-2xl border border-[#E6EBF2] bg-white"><div className="flex items-center gap-3 border-b border-[#EEF1F5] p-4"><div className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl text-white" style={{ background: brand.color }}>{brand.logoUrl ? <img src={brand.logoUrl} alt="" className="h-full w-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <Building2 className="h-5 w-5" />}</div><span className="text-sm font-bold">{brand.name || org.name}</span></div><div className="p-5"><p className="text-[10px] font-bold tracking-widest text-[#1769E8]">SAFETAG LOST & FOUND</p><h3 className="mt-2 text-lg font-bold">이 물품의 주인을 찾습니다</h3><p className="mt-2 text-xs leading-5 text-[#667085]">습득한 물품 정보를 확인하고 소유자라면 반환 요청을 제출할 수 있습니다.</p><div className="mt-4 rounded-xl bg-[#F7F9FC] p-3"><p className="text-xs font-semibold">물품명</p><p className="mt-1 text-sm">무선 이어폰 케이스</p></div><button type="button" className="mt-4 h-10 w-full rounded-xl text-sm font-semibold text-white" style={{ background: brand.color }}>소유자 확인 및 반환 요청</button></div></div></aside>
          <div className="rounded-2xl border border-[#FECACA] bg-[#FFF9F8] p-4"><div className="flex items-center gap-2 text-sm font-bold text-[#B42318]"><Ban className="h-4 w-4" /> 위험 구역</div><p className="mt-1 text-xs leading-5 text-[#7B8798]">비활성화 요청은 소유자 확인 및 플랫폼 운영팀 검토 후 처리됩니다. 이 요청만으로 워크스페이스가 즉시 중단되지는 않습니다.</p><label className="mt-3 block text-xs font-semibold text-[#475467]">요청 사유<textarea value={deactivationReason} onChange={event => setDeactivationReason(event.target.value)} className="mt-1 min-h-20 w-full rounded-xl border border-[#E6EBF2] bg-white p-3 text-sm" placeholder="비활성화가 필요한 사유를 입력하세요." /></label><button type="button" onClick={() => { const form = document.getElementById("deactivation-request-form") as HTMLFormElement | null; form?.requestSubmit(); }} className="mt-3 inline-flex h-9 items-center rounded-lg border border-[#F2B8B5] px-3 text-xs font-semibold text-[#B42318]">워크스페이스 비활성화 요청</button><form id="deactivation-request-form" onSubmit={requestDeactivation} className="hidden"><button type="submit" /></form></div>
        </form>}
        {drawer === "item" && <form id="item-form" onSubmit={saveItem} className="space-y-4">
          <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => { setItemIntakeMode("tagged"); setTaggedItem(null); }} className={`rounded-xl border p-3 text-xs font-semibold ${itemIntakeMode === "tagged" ? "border-[#1769E8] bg-[#EEF4FF] text-[#1769E8]" : "border-[#E6EBF2]"}`}>QR 부착 물품</button><button type="button" onClick={() => { setItemIntakeMode("untagged"); setTaggedItem(null); }} className={`rounded-xl border p-3 text-xs font-semibold ${itemIntakeMode === "untagged" ? "border-[#1769E8] bg-[#EEF4FF] text-[#1769E8]" : "border-[#E6EBF2]"}`}>일반 미부착 분실물</button></div>
          {itemIntakeMode === "tagged" && <section className="rounded-xl border border-[#E6EBF2] p-4"><label className="block text-sm font-semibold">SafeTag QR 토큰 / 시리얼 코드<input value={tagLookup} onChange={event => setTagLookup(event.target.value)} className={field + " mt-2"} placeholder="UUID 또는 ST-XXXXXXXX" /></label><button type="button" disabled={tagLookupLoading || !tagLookup.trim()} onClick={() => void lookupTaggedItem()} className={secondary + " mt-2 w-full"}>{tagLookupLoading ? "조회 중…" : "QR 물품 조회"}</button>{taggedItem && <div className="mt-3 rounded-lg bg-[#ECFDF3] p-3 text-sm"><p className="font-semibold text-[#027A48]">등록 가능한 실물 QR 확인 완료</p><p className="mt-1 font-mono text-xs">{taggedItem.serial_code || taggedItem.qr_token}</p><p className="mt-1 text-xs text-[#667085]">접수하면 이 QR이 해당 조직 물품에 직접 연결됩니다.</p></div>}</section>}
          <div><label className="text-sm font-semibold">물품 사진</label><div onDragOver={event => event.preventDefault()} onDrop={onDropItem} onClick={() => document.getElementById("item-photo-input")?.click()} className="mt-2 cursor-pointer rounded-2xl border-2 border-dashed border-[#D0D5DD] bg-[#FAFBFC] p-5 text-center">{itemPreview ? <img src={itemPreview} alt="업로드 미리보기" className="mx-auto max-h-48 rounded-xl object-contain"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <><FileImage className="mx-auto h-8 w-8 text-[#98A2B3]" /><p className="mt-2 text-sm font-semibold">사진을 끌어 놓거나 클릭해 업로드</p><p className="mt-1 text-xs text-[#98A2B3]">PNG, JPG, WEBP</p></>}<input id="item-photo-input" hidden type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; if (file) setItemPhoto(file); event.currentTarget.value = ""; }} /></div></div>
          <label className="block text-sm font-semibold">접수 유형<select className={field} value={itemDraft.record_type} onChange={event => setItemDraft({ ...itemDraft, record_type: event.target.value })}><option value="found">습득물</option><option value="lost">분실 신고</option></select></label>
          <label className="block text-sm font-semibold">물품명<input required maxLength={160} className={field} value={itemDraft.title} onChange={event => setItemDraft({ ...itemDraft, title: event.target.value })} placeholder="예: 검은색 무선 이어폰" /></label>
          <label className="block text-sm font-semibold">분류<select className={field} value={itemDraft.category} onChange={event => setItemDraft({ ...itemDraft, category: event.target.value })}>{["전자기기", "지갑/카드", "가방", "의류", "기타"].map(value => <option key={value}>{value}</option>)}</select></label>
          <label className="block text-sm font-semibold">등록 공간<select className={field} value={itemDraft.location_id} onChange={event => setItemDraft({ ...itemDraft, location_id: event.target.value })}><option value="">공간 선택</option>{activeLocations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
          <label className="block text-sm font-semibold">보관 상세 위치<input className={field} value={itemDraft.storage_location} onChange={event => setItemDraft({ ...itemDraft, storage_location: event.target.value })} placeholder="예: 행정실 보관함 A-2" /></label>
          <label className="block text-sm font-semibold">담당자<select className={field} value={itemDraft.assigned_to} onChange={event => setItemDraft({ ...itemDraft, assigned_to: event.target.value })}><option value="">담당자 미지정</option>{members.filter(member => member.status === "active").map(member => <option key={member.user_id} value={member.user_id}>{member.users?.full_name || member.users?.email || "구성원"}</option>)}</select></label>
          <label className="block text-sm font-semibold">설명<textarea className={field + " min-h-24 py-3"} value={itemDraft.description} onChange={event => setItemDraft({ ...itemDraft, description: event.target.value })} placeholder="색상, 특징, 발견 상황 등을 기록하세요." /></label>
        </form>}
        {drawer === "task" && <form id="task-form" onSubmit={saveTask} className="space-y-4"><label className="block text-sm font-semibold">업무명<input required className={field} value={taskDraft.title} onChange={event => setTaskDraft({ ...taskDraft, title: event.target.value })} /></label><label className="block text-sm font-semibold">상세 내용<textarea className={field + " min-h-24 py-3"} value={taskDraft.description} onChange={event => setTaskDraft({ ...taskDraft, description: event.target.value })} /></label><label className="block text-sm font-semibold">우선순위<select className={field} value={taskDraft.priority} onChange={event => setTaskDraft({ ...taskDraft, priority: event.target.value })}><option value="normal">보통</option><option value="high">높음</option><option value="urgent">긴급</option><option value="low">낮음</option></select></label><label className="block text-sm font-semibold">마감 일시<input type="datetime-local" className={field} value={taskDraft.due_at} onChange={event => setTaskDraft({ ...taskDraft, due_at: event.target.value })} /></label><label className="block text-sm font-semibold">공간<select className={field} value={taskDraft.location_id} onChange={event => setTaskDraft({ ...taskDraft, location_id: event.target.value })}><option value="">공간 미지정</option>{activeLocations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label><label className="block text-sm font-semibold">담당자<select className={field} value={taskDraft.assigned_to} onChange={event => setTaskDraft({ ...taskDraft, assigned_to: event.target.value })}><option value="">담당자 미지정</option>{members.filter(member => member.status === "active").map(member => <option key={member.user_id} value={member.user_id}>{member.users?.full_name || member.users?.email || "구성원"}</option>)}</select></label></form>}
        {drawer === "location" && <div className="space-y-4"><form id="location-form" onSubmit={saveLocation} className="space-y-4"><label className="block text-sm font-semibold">공간 이름<input required maxLength={120} className={field} value={locationDraft.name} onChange={event => setLocationDraft({ ...locationDraft, name: event.target.value })} placeholder="예: 본관 2층 도서관" /></label><label className="block text-sm font-semibold">공간 유형<select className={field} value={locationDraft.location_type} onChange={event => setLocationDraft({ ...locationDraft, location_type: event.target.value })}>{[{v:"site",l:"사업장"},{v:"campus",l:"캠퍼스"},{v:"building",l:"건물"},{v:"floor",l:"층"},{v:"zone",l:"구역"},{v:"room",l:"교실 / 부서"},{v:"desk",l:"보관 장소"},{v:"other",l:"기타"}].map(option => <option key={option.v} value={option.v}>{option.l}</option>)}</select></label><label className="block text-sm font-semibold">상위 공간<select className={field} value={locationDraft.parent_id} onChange={event => setLocationDraft({ ...locationDraft, parent_id: event.target.value })}><option value="">최상위 공간</option>{locations.map(location => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label><label className="block text-sm font-semibold">주소<input className={field} value={locationDraft.address} onChange={event => setLocationDraft({ ...locationDraft, address: event.target.value })} /></label><label className="block text-sm font-semibold">설명<textarea className={field + " min-h-20 py-3"} value={locationDraft.description} onChange={event => setLocationDraft({ ...locationDraft, description: event.target.value })} /></label></form><section className="rounded-2xl border border-[#E6EBF2] p-4"><h3 className="text-sm font-bold">공간 일괄 등록</h3><p className="mt-1 text-xs text-[#667085]">교실·부서 이름을 한 줄에 하나씩 입력하세요.</p><textarea value={bulkLocationNames} onChange={event => setBulkLocationNames(event.target.value)} rows={5} className={field + " py-3"} placeholder={"강의실 101\n강의실 102\n행정팀"} /><button type="button" disabled={busy || !bulkLocationNames.trim()} onClick={() => void saveBulkLocations()} className={primary + " mt-3 w-full"}>공간 일괄 등록</button></section></div>}
        {drawer === "invite" && <form id="invite-form" onSubmit={inviteMember} className="space-y-4"><label className="block text-sm font-semibold">이메일<input required type="email" className={field} value={inviteDraft.email} onChange={event => setInviteDraft({ ...inviteDraft, email: event.target.value })} placeholder="member@company.com" /></label><label className="block text-sm font-semibold">역할<select className={field} value={inviteDraft.role} onChange={event => setInviteDraft({ ...inviteDraft, role: event.target.value })}><option value="manager">현장 관리자</option><option value="staff">운영 담당자</option><option value="member">일반 구성원</option><option value="viewer">조회 전용</option>{role === "owner" && <option value="admin">운영 관리자</option>}</select></label><label className="block text-sm font-semibold">접근 범위<select className={field} value={inviteDraft.location_id} onChange={event => setInviteDraft({ ...inviteDraft, location_id: event.target.value })}><option value="">조직 전체</option>{activeLocations.map(location => <option key={location.id} value={location.id}>{location.name} 이하</option>)}</select></label></form>}
        {drawer === "return" && reviewing && <div className="space-y-4"><div className="rounded-2xl bg-[#F7F9FC] p-4"><p className="text-xs text-[#667085]">반환 요청 물품</p><h3 className="mt-1 font-bold">{items.find(item => item.id === reviewing.item_id)?.title || "등록된 물품"}</h3><p className="mt-3 text-sm font-semibold">{reviewing.claimant_name}</p><p className="mt-1 text-sm text-[#667085]">{reviewing.claimant_contact}</p><p className="mt-3 whitespace-pre-wrap text-sm leading-6">{reviewing.claim_message || "소유권 증빙 설명이 제출되지 않았습니다."}</p><p className="mt-3 text-xs text-[#98A2B3]">요청 접수 {dateTime(reviewing.created_at)}</p></div><div className="rounded-xl border border-[#E6EBF2] p-4"><p className="text-sm font-bold">인계 증빙 정보</p><label className="mt-3 block text-sm font-semibold">수령인 이름<input className={field} value={handoverName} onChange={event => setHandoverName(event.target.value)} placeholder="실제 수령인 이름" /></label><label className="mt-3 block text-sm font-semibold">학번 / 사번<input className={field} value={handoverIdentifier} onChange={event => setHandoverIdentifier(event.target.value)} placeholder="선택 입력" /></label><label className="mt-3 block text-sm font-semibold">인계 메모<textarea className={field + " min-h-20 py-3"} value={handoverNote} onChange={event => setHandoverNote(event.target.value)} placeholder="인계 일시, 확인 사항 등" /></label></div><label className="block text-sm font-semibold">검토 메모<textarea className={field + " min-h-24 py-3"} value={reviewNote} onChange={event => setReviewNote(event.target.value)} placeholder="증빙 확인 결과와 인계 안내를 기록하세요." /></label><div className="flex gap-2"><button type="button" disabled={busy} onClick={() => void reviewReturn(reviewing.id, "rejected")} className="h-11 flex-1 rounded-xl border border-[#FECACA] text-sm font-semibold text-[#B42318]">거절</button><button type="button" disabled={busy} onClick={() => void reviewReturn(reviewing.id, "approved")} className={primary + " flex-1"}>승인 및 소유자 확인</button></div>{reviewing.status === "approved" && <button type="button" disabled={busy} onClick={() => void completeHandover(reviewing.id)} className="h-11 w-full rounded-xl bg-[#039855] text-sm font-semibold text-white">승인 및 인계 완료</button>}</div>}
      </div>
      {drawer !== "return" && <div className="flex gap-2 border-t border-[#EEF1F5] p-5"><button type="button" className={secondary + " flex-1"} onClick={() => { setDrawer(null); if (drawer === "location") setEditingLocationId(null); }}>취소</button><button type="submit" form={drawer === "settings" ? "settings-form" : drawer === "item" ? "item-form" : drawer === "task" ? "task-form" : drawer === "location" ? "location-form" : "invite-form"} disabled={busy || (drawer === "item" && itemIntakeMode === "tagged" && !taggedItem)} className={primary + " flex-1"}>{busy ? "저장 중…" : drawer === "invite" ? "초대 발송" : drawer === "settings" ? "변경사항 저장" : drawer === "location" && editingLocationId ? "공간 수정" : "저장"}</button></div>}
    </aside></div>}
    {toast && <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] flex max-w-[min(420px,calc(100vw-40px))] items-center gap-3 rounded-xl border border-[#E6EBF2] bg-white px-4 py-3 text-sm shadow-[0_12px_40px_rgba(16,24,40,.18)]"><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${toast.kind === "success" ? "bg-[#ECFDF3] text-[#039855]" : "bg-[#FEF3F2] text-[#D92D20]"}`}>{toast.kind === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}</span><span className="flex-1">{toast.message}</span><button type="button" onClick={() => setToast(null)} aria-label="알림 닫기"><X className="h-4 w-4 text-[#98A2B3]" /></button></div>}
  </div>;
}

function Empty({ icon: Icon, title, description, action, actionLabel }: { icon: any; title: string; description: string; action?: () => void; actionLabel?: string }) {
  return <div className="flex min-h-[190px] flex-col items-center justify-center px-5 py-8 text-center"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#F2F4F7] text-[#667085]"><Icon className="h-5 w-5" /></span><p className="mt-3 text-sm font-semibold">{title}</p><p className="mt-1 max-w-sm text-xs leading-5 text-[#98A2B3]">{description}</p>{action && <button type="button" onClick={action} className="mt-4 text-xs font-semibold text-[#1769E8]">{actionLabel || "시작하기"}</button>}</div>;
}
function StatusPill({ label, tone = "default" }: { label: string; tone?: "default" | "success" | "warning" | "danger" }) {
  const style = tone === "success" ? "bg-[#ECFDF3] text-[#027A48]" : tone === "warning" ? "bg-[#FFFAEB] text-[#B54708]" : tone === "danger" ? "bg-[#FEF3F2] text-[#B42318]" : "bg-[#F2F4F7] text-[#475467]";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${style}`}>{label}</span>;
}
function ItemThumb({ item }: { item: any }) {
  const image = item.image_preview_url || (Array.isArray(item.image_paths) && /^https?:\/\//i.test(item.image_paths[0] || "") ? item.image_paths[0] : "");
  return <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#F2F4F7] text-[#98A2B3]">{image ? <img src={image} alt="" className="h-full w-full object-cover"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <Package className="h-5 w-5" />}</div>;
}
function QrCard({ qr, targetName, image, onImage, onDownload, onPrint, onToggle }: { qr: any; targetName?: string; image?: string; onImage: () => void; onDownload: () => void; onPrint: () => void; onToggle: () => void }) {
  return <article className="rounded-2xl border border-[#E6EBF2] p-3"><div className="flex items-start gap-3"><div className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-[#FAFBFC]">{image ? <img src={image} alt="QR 코드" className="h-full w-full object-contain"  loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}/> : <button type="button" onClick={onImage} className="flex flex-col items-center gap-1 text-xs text-[#667085]"><QrCode className="h-8 w-8" />미리보기</button>}</div><div className="min-w-0 flex-1"><p className="font-mono text-sm font-bold">{shortCode(qr.token)}</p><p className="mt-1 truncate text-xs text-[#667085]">{targetName || (qr.qr_type === "item" ? "물품 QR" : "공간 QR")}</p><div className="mt-2"><StatusPill label={qr.status === "active" ? "활성" : qr.status === "disabled" ? "비활성" : "폐기"} tone={qr.status === "active" ? "success" : "default"} /></div></div></div><div className="mt-3 grid grid-cols-3 gap-1.5"><button type="button" onClick={onDownload} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#E6EBF2] text-[11px] font-semibold"><Download className="h-3.5 w-3.5" />PNG</button><button type="button" onClick={onPrint} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#E6EBF2] text-[11px] font-semibold"><Printer className="h-3.5 w-3.5" />인쇄</button><button type="button" onClick={onToggle} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-[#E6EBF2] text-[11px] font-semibold">{qr.status === "active" ? <Ban className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}{qr.status === "active" ? "비활성화" : "활성화하기"}</button></div></article>;
}

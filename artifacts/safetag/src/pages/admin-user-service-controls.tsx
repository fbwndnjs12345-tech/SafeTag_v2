import { Link, useRoute } from "wouter"
import AdminLayout from "@/components/admin/admin-layout"
import UserServiceOverrides from "@/components/admin/user-service-overrides"
export default function AdminUserServiceControls(){const[,params]=useRoute("/admin/users/:id/service-controls");if(!params?.id)return <AdminLayout><p className="p-6 text-sm text-muted-foreground">사용자를 찾을 수 없습니다.</p></AdminLayout>;return <AdminLayout><div className="space-y-5"><Link href={`/admin/users/${params.id}`} className="text-sm text-muted-foreground">← 사용자 상세</Link><div><h1 className="text-2xl font-bold">사용자 서비스 제어</h1><p className="mt-1 text-sm text-muted-foreground">특정 사용자에게만 기능 제한을 적용합니다.</p></div><UserServiceOverrides userId={params.id}/></div></AdminLayout>}

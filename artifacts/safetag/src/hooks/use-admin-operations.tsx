import { useCallback, useEffect, useState } from "react"
import { supabase } from "@/lib/supabase"

export type AdminReport = { id:string; report_type:string; email:string; message:string; page_url:string|null; conversation_id:string|null; conversation_blocked:boolean; status:string; admin_note:string|null; created_at:string; updated_at:string; resolved_at:string|null }
export type AuditLog = { id:number; actor_id:string|null; actor_email:string|null; action:string; target_type:string|null; target_id:string|null; summary:string; metadata:Record<string,unknown>; created_at:string }

async function rpc<T>(name:string,args:Record<string,unknown>={}){const {data,error}=await supabase.rpc(name,args);if(error)throw new Error(error.message);return (data??[]) as T}

export function useAdminOperationsSummary(){const[data,setData]=useState<Record<string,number>>({});const[loading,setLoading]=useState(true);const[error,setError]=useState<Error|null>(null);const reload=useCallback(async()=>{setLoading(true);try{setData(await rpc<Record<string,number>>("admin_get_operations_summary"));setError(null)}catch(e){setError(e as Error)}finally{setLoading(false)}},[]);useEffect(()=>{void reload()},[reload]);return{data,loading,error,reload}}


export function useAdminReports(search="",status=""){const[data,setData]=useState<AdminReport[]>([]);const[loading,setLoading]=useState(true);const[error,setError]=useState<Error|null>(null);const reload=useCallback(async()=>{setLoading(true);try{setData(await rpc<AdminReport[]>("admin_list_reports",{p_search:search,p_status:status,p_limit:100,p_offset:0}));setError(null)}catch(e){setError(e as Error)}finally{setLoading(false)}},[search,status]);useEffect(()=>{void reload()},[reload]);return{data,loading,error,reload}}
export async function updateAdminReport(id:string,status:string,note:string){return rpc<Record<string,unknown>>("admin_update_report",{p_id:id,p_status:status,p_admin_note:note||null})}

export function useAdminAuditLogs(search=""){const[data,setData]=useState<AuditLog[]>([]);const[loading,setLoading]=useState(true);const[error,setError]=useState<Error|null>(null);const reload=useCallback(async()=>{setLoading(true);try{setData(await rpc<AuditLog[]>("admin_list_audit_logs",{p_search:search,p_limit:100,p_offset:0}));setError(null)}catch(e){setError(e as Error)}finally{setLoading(false)}},[search]);useEffect(()=>{void reload()},[reload]);return{data,loading,error,reload}}

import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { supabase } from "../../lib/supabase";
import { fetchOwnerConversations } from "../../lib/data";
import type { OwnerConversation } from "../../types";

export default function MessagesScreen() {
  const [rows, setRows] = useState<OwnerConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setRows(await fetchOwnerConversations()); }
    catch (e) { setError(e instanceof Error ? e.message : "메시지를 불러오지 못했습니다."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => {
    void load();
    const channel = supabase.channel("mobile-message-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [load]);
  return <ScrollView style={s.page} contentContainerStyle={s.content}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}>
    <Text style={s.eyebrow}>MESSAGES</Text><Text style={s.title}>메시지</Text>
    <Text style={s.sub}>QR을 스캔한 발견자와 안전하게 대화하세요.</Text>
    {loading ? <ActivityIndicator color="#2563EB" style={{ marginTop: 30 }} /> :
      error ? <View style={s.empty}><Text style={s.errorTitle}>메시지를 불러오지 못했습니다</Text><Text style={s.emptyText}>{error}</Text><Pressable onPress={() => void load()} style={s.retry}><Text style={s.retryText}>다시 시도</Text></Pressable></View> :
      rows.length === 0 ? <View style={s.empty}><Text style={s.emptyTitle}>아직 대화가 없습니다</Text><Text style={s.emptyText}>발견자가 QR을 스캔하고 메시지를 보내면 이곳에서 확인할 수 있습니다.</Text></View> :
      rows.map(r => <Pressable key={r.conversationId} style={s.card}
        onPress={() => router.push({ pathname: "/conversation/[id]", params: { id: r.conversationId, itemName: r.itemName } })}>
        <View style={s.avatar}><Text style={s.avatarText}>S</Text></View>
        <View style={{ flex: 1 }}><View style={s.row}><Text style={s.name}>{r.itemName}</Text><Text style={s.date}>{new Date(r.latestMessageAt).toLocaleDateString("ko-KR")}</Text></View><Text numberOfLines={1} style={s.message}>{r.latestMessage}</Text></View>
        {r.unreadCount > 0 ? <View style={s.badge}><Text style={s.badgeText}>{r.unreadCount}</Text></View> : null}
      </Pressable>)}
  </ScrollView>;
}
const s = StyleSheet.create({
  page:{flex:1,backgroundColor:"#F7F8FA"},content:{padding:20,paddingTop:28,paddingBottom:40},
  eyebrow:{fontSize:10,letterSpacing:1.4,color:"#2563EB",fontWeight:"800"},title:{fontSize:25,fontWeight:"900",color:"#111827",marginTop:6},
  sub:{fontSize:12,color:"#6B7280",marginTop:7,marginBottom:20},card:{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:"#FFF",borderRadius:17,padding:14,marginBottom:9,borderWidth:1,borderColor:"#E9EDF2"},
  avatar:{width:42,height:42,borderRadius:15,backgroundColor:"#EFF6FF",alignItems:"center",justifyContent:"center"},avatarText:{fontWeight:"900",color:"#2563EB"},
  row:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},name:{fontSize:13,fontWeight:"800",color:"#111827",flex:1},date:{fontSize:10,color:"#9CA3AF"},
  message:{fontSize:11,color:"#6B7280",marginTop:6},badge:{backgroundColor:"#2563EB",borderRadius:10,minWidth:20,alignItems:"center",paddingHorizontal:6,paddingVertical:3},badgeText:{color:"#FFF",fontSize:10,fontWeight:"800"},
  empty:{backgroundColor:"#FFF",borderRadius:18,padding:24,alignItems:"center"},emptyTitle:{fontSize:14,fontWeight:"800",color:"#374151"},errorTitle:{fontSize:14,fontWeight:"800",color:"#B91C1C"},emptyText:{fontSize:12,color:"#9CA3AF",textAlign:"center",lineHeight:18,marginTop:8},
  retry:{marginTop:16,backgroundColor:"#EFF6FF",paddingHorizontal:16,paddingVertical:10,borderRadius:10},retryText:{fontSize:12,color:"#2563EB",fontWeight:"800"}
});

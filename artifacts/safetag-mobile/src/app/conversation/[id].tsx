import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { fetchOwnerMessages, markConversationRead, sendOwnerMessage } from "../../lib/data";
import type { OwnerMessage } from "../../types";

export default function ConversationScreen() {
  const { id, itemName } = useLocalSearchParams<{ id: string; itemName?: string }>();
  const [rows, setRows] = useState<OwnerMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) { setError("대화 정보를 찾을 수 없습니다."); setLoading(false); return; }
    try {
      const messages = await fetchOwnerMessages(id);
      setRows(messages);
      setError(null);
      try { await markConversationRead(id); } catch (readError) { console.warn("Message read state update failed", readError); }
    } catch (e) {
      setError(e instanceof Error ? e.message : "대화 내용을 불러오지 못했습니다.");
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 12000);
    return () => clearInterval(timer);
  }, [load]);

  const send = async () => {
    if (!id || !draft.trim() || sending) return;
    setSending(true);
    try {
      await sendOwnerMessage(id, draft);
      setDraft("");
      await load();
    } catch (e) {
      Alert.alert("전송 실패", e instanceof Error ? e.message : "메시지를 보내지 못했습니다.");
    } finally { setSending(false); }
  };

  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <View style={s.header}><Pressable onPress={() => router.back()}><Text style={s.back}>‹ 뒤로</Text></Pressable><Text style={s.title}>{itemName || "대화"}</Text><Text style={s.caption}>SafeTag 안심 메시지</Text></View>
    {loading ? <ActivityIndicator color="#2563EB" style={{ flex: 1 }} /> :
      error ? <View style={s.errorState}><Text style={s.errorTitle}>대화를 불러오지 못했습니다</Text><Text style={s.errorBody}>{error}</Text><Pressable onPress={() => { setLoading(true); void load(); }} style={s.retry}><Text style={s.retryText}>다시 시도</Text></Pressable></View> :
      <FlatList data={rows} keyExtractor={x => x.id} contentContainerStyle={s.list}
        ListEmptyComponent={<Text style={s.empty}>아직 메시지가 없습니다. 첫 메시지를 보내보세요.</Text>}
        renderItem={({ item }) => <View style={[s.bubble, item.senderType === "owner" ? s.mine : s.theirs]}>
          <Text style={[s.message, item.senderType === "owner" ? { color: "#FFF" } : { color: "#111827" }]}>{item.message}</Text>
          <Text style={[s.time, item.senderType === "owner" ? { color: "#DBEAFE" } : { color: "#9CA3AF" }]}>{new Date(item.createdAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</Text>
        </View>} />}
    <View style={s.composer}><TextInput value={draft} onChangeText={setDraft} placeholder="메시지를 입력하세요" maxLength={1000} multiline style={s.input} accessibilityLabel="메시지 입력" /><Pressable onPress={() => void send()} disabled={sending || !draft.trim()} style={[s.send, (sending || !draft.trim()) && { opacity: .5 }]}><Text style={s.sendText}>{sending ? "전송 중" : "전송"}</Text></Pressable></View>
  </KeyboardAvoidingView>;
}
const s = StyleSheet.create({
  page:{flex:1,backgroundColor:"#F7F8FA"},header:{paddingHorizontal:20,paddingTop:24,paddingBottom:16,backgroundColor:"#FFF",borderBottomWidth:1,borderBottomColor:"#E9EDF2"},
  back:{fontSize:13,color:"#2563EB",fontWeight:"700"},title:{fontSize:18,fontWeight:"900",color:"#111827",marginTop:12},caption:{fontSize:11,color:"#9CA3AF",marginTop:4},
  list:{padding:16,gap:10,flexGrow:1},bubble:{maxWidth:"85%",padding:13,borderRadius:16},mine:{alignSelf:"flex-end",backgroundColor:"#2563EB",borderBottomRightRadius:4},theirs:{alignSelf:"flex-start",backgroundColor:"#FFF",borderBottomLeftRadius:4,borderWidth:1,borderColor:"#E9EDF2"},
  message:{fontSize:13,lineHeight:19},time:{fontSize:9,alignSelf:"flex-end",marginTop:6},composer:{flexDirection:"row",alignItems:"flex-end",gap:8,padding:12,backgroundColor:"#FFF",borderTopWidth:1,borderTopColor:"#E9EDF2"},
  input:{flex:1,minHeight:44,maxHeight:100,backgroundColor:"#F7F8FA",borderRadius:14,paddingHorizontal:13,paddingVertical:10,fontSize:13},send:{height:44,paddingHorizontal:18,backgroundColor:"#2563EB",borderRadius:13,alignItems:"center",justifyContent:"center"},sendText:{color:"#FFF",fontSize:12,fontWeight:"800"},
  errorState:{flex:1,alignItems:"center",justifyContent:"center",padding:28},errorTitle:{fontSize:15,fontWeight:"800",color:"#B91C1C"},errorBody:{fontSize:12,color:"#6B7280",textAlign:"center",marginTop:8},retry:{backgroundColor:"#EFF6FF",borderRadius:10,paddingHorizontal:16,paddingVertical:10,marginTop:16},retryText:{fontSize:12,color:"#2563EB",fontWeight:"800"},empty:{textAlign:"center",color:"#9CA3AF",fontSize:12,marginTop:40}
});

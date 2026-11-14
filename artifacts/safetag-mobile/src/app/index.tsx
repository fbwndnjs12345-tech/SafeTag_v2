import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect } from "expo-router";
import { useEffect } from "react";
import { supabase } from "../lib/supabase";
import { assertOwnerServiceFeatureEnabled } from "../lib/data";
import { router } from "expo-router";

export default function EntryScreen() {
  const [session, setSession] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(!!next));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === null) return <View style={s.center}><ActivityIndicator color="#2563EB" /></View>;
  if (session) return <Redirect href="/(tabs)" />;
  const signIn = async () => {
    if (!email.trim() || !password) return Alert.alert("로그인", "이메일과 비밀번호를 입력해주세요.");
    setBusy(true);
    try { await assertOwnerServiceFeatureEnabled("login_email"); } catch (error) { setBusy(false); return Alert.alert("로그인 일시 중지", error instanceof Error ? error.message : "잠시 후 다시 시도해주세요."); }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) Alert.alert("로그인 실패", "계정 정보를 확인하거나 기존 SafeTag 웹에서 로그인 상태를 확인해주세요.");
  };
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <View style={s.brand}><View style={s.logo}><Text style={s.logoText}>S</Text></View><Text style={s.brandName}>SafeTag</Text><Text style={s.caption}>분실물 관리의 새로운 기준</Text></View>
    <View style={s.card}><Text style={s.heading}>내 물건을 관리하세요</Text><Text style={s.sub}>기존 SafeTag 계정으로 로그인하세요.</Text>
      <Text style={s.label}>이메일</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="name@example.com" style={s.input}/>
      <Text style={s.label}>비밀번호</Text><TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="비밀번호 입력" style={s.input}/>
      <Pressable disabled={busy} onPress={signIn} style={[s.button, busy && { opacity: .6 }]}>{busy ? <ActivityIndicator color="#FFF"/> : <Text style={s.buttonText}>로그인</Text>}</Pressable>
      <View style={{flexDirection:"row",justifyContent:"center",gap:20,marginTop:18}}><Pressable onPress={()=>router.push("/signup")}><Text style={{fontSize:12,color:"#2563EB",fontWeight:"800"}}>회원가입</Text></Pressable><Pressable onPress={()=>router.push("/forgot-password")}><Text style={{fontSize:12,color:"#6B7280",fontWeight:"700"}}>비밀번호 찾기</Text></Pressable></View>
    </View>
  </KeyboardAvoidingView>;
}
const s=StyleSheet.create({page:{flex:1,justifyContent:"center",padding:24,backgroundColor:"#F7F8FA"},center:{flex:1,alignItems:"center",justifyContent:"center"},brand:{alignItems:"center",marginBottom:30},logo:{width:54,height:54,borderRadius:18,backgroundColor:"#2563EB",alignItems:"center",justifyContent:"center"},logoText:{color:"#FFF",fontSize:28,fontWeight:"800"},brandName:{fontSize:27,fontWeight:"800",color:"#111827",marginTop:12},caption:{fontSize:13,color:"#6B7280",marginTop:5},card:{backgroundColor:"#FFF",borderRadius:24,padding:22,borderWidth:1,borderColor:"#E8EBF0"},heading:{fontSize:21,fontWeight:"800",color:"#111827"},sub:{fontSize:13,color:"#6B7280",marginTop:7,marginBottom:24},label:{fontSize:13,fontWeight:"700",color:"#374151",marginBottom:8,marginTop:12},input:{height:50,borderWidth:1,borderColor:"#E5E7EB",borderRadius:13,paddingHorizontal:14,fontSize:15,color:"#111827"},button:{height:52,backgroundColor:"#2563EB",borderRadius:14,alignItems:"center",justifyContent:"center",marginTop:24},buttonText:{color:"#FFF",fontWeight:"800",fontSize:15},foot:{fontSize:11,color:"#9CA3AF",textAlign:"center",lineHeight:17,marginTop:18}});

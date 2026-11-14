import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "../lib/supabase";

type LegalDocument = { title: string; content: string; version: string; effective_date: string };

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const documentType = doc === "privacy" ? "privacy" : "terms";
  const [document, setDocument] = useState<LegalDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: queryError } = await supabase.from("legal_documents")
        .select("title,content,version,effective_date")
        .eq("document_type", documentType)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (queryError) throw queryError;
      if (!data) throw new Error("현재 게시된 문서를 찾을 수 없습니다.");
      setDocument(data as LegalDocument);
    } catch (e) {
      setError(e instanceof Error ? e.message : "문서를 불러오지 못했습니다.");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [documentType]);

  const renderLine = (line: string, index: number) => {
    const value = line.trim();
    if (!value) return null;
    if (value.startsWith("## ")) return <Text key={index} style={s.section}>{value.slice(3)}</Text>;
    if (value.startsWith("# ")) return <Text key={index} style={s.heading}>{value.slice(2)}</Text>;
    if (/^[-*]\s/.test(value)) return <Text key={index} style={s.bullet}>•  {value.slice(2)}</Text>;
    if (/^\d+[.)]\s/.test(value)) return <Text key={index} style={s.bullet}>{value}</Text>;
    return <Text key={index} style={s.body}>{value}</Text>;
  };

  return <View style={s.page}>
    <View style={s.header}><Pressable onPress={() => router.back()}><Text style={s.back}>‹ 가입으로 돌아가기</Text></Pressable></View>
    {loading ? <ActivityIndicator color="#2563EB" style={{ marginTop: 40 }} /> :
      error ? <View style={s.errorState}><Text style={s.errorTitle}>문서를 불러오지 못했습니다</Text><Text style={s.errorBody}>{error}</Text><Pressable onPress={() => void load()} style={s.retry}><Text style={s.retryText}>다시 시도</Text></Pressable></View> :
      document ? <ScrollView contentContainerStyle={s.content}>
        <Text style={s.eyebrow}>SAFETAG LEGAL</Text>
        <Text style={s.title}>{document.title}</Text>
        <Text style={s.meta}>버전 {document.version} · 시행일 {document.effective_date}</Text>
        <View style={s.divider}/>
        {document.content.split("\n").map(renderLine)}
        <Pressable onPress={() => void Linking.openURL(documentType === "privacy" ? "https://safetag.kr/privacy" : "https://safetag.kr/terms")} style={s.webLink}>
          <Text style={s.webLinkText}>웹에서 원문 열기</Text>
        </Pressable>
      </ScrollView> : null}
  </View>;
}

const s = StyleSheet.create({
  page:{flex:1,backgroundColor:"#F7F8FA"},header:{paddingHorizontal:20,paddingTop:24,paddingBottom:12,backgroundColor:"#FFF"},
  back:{fontSize:13,color:"#2563EB",fontWeight:"700"},content:{padding:22,paddingBottom:48},
  eyebrow:{fontSize:10,color:"#2563EB",fontWeight:"800",letterSpacing:1.4},title:{fontSize:23,fontWeight:"900",color:"#111827",marginTop:8},
  meta:{fontSize:10,color:"#9CA3AF",marginTop:8},divider:{height:1,backgroundColor:"#E5E7EB",marginVertical:18},
  heading:{fontSize:18,fontWeight:"900",color:"#111827",marginTop:18,marginBottom:8},
  section:{fontSize:14,fontWeight:"800",color:"#1F2937",marginTop:16,marginBottom:6},
  body:{fontSize:12,color:"#4B5563",lineHeight:20,marginBottom:8},
  bullet:{fontSize:12,color:"#4B5563",lineHeight:20,marginLeft:8,marginBottom:5},
  webLink:{marginTop:22,padding:13,borderRadius:12,backgroundColor:"#EFF6FF",alignItems:"center"},
  webLinkText:{fontSize:12,color:"#2563EB",fontWeight:"800"},
  errorState:{flex:1,alignItems:"center",justifyContent:"center",padding:25},errorTitle:{fontSize:15,color:"#B91C1C",fontWeight:"800"},
  errorBody:{fontSize:12,color:"#6B7280",marginTop:8,textAlign:"center"},retry:{marginTop:16,padding:12,backgroundColor:"#EFF6FF",borderRadius:10},retryText:{fontSize:12,color:"#2563EB",fontWeight:"800"}
});

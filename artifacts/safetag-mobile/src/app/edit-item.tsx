import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { fetchOwnerItems, updateOwnerItemDetails } from "../lib/data";

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    let active = true;
    fetchOwnerItems().then((items) => {
      const item = items.find((entry) => entry.id === id);
      if (!active) return;
      if (!item) {
        Alert.alert("물건을 찾을 수 없습니다", "목록을 새로고침한 뒤 다시 시도해주세요.", [{ text: "확인", onPress: () => router.back() }]);
        return;
      }
      setName(item.name);
      setCategory(item.category);
      setDescription(item.description);
    }).catch((error) => {
      if (active) Alert.alert("불러오기 실패", error instanceof Error ? error.message : "물건 정보를 불러오지 못했습니다.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const save = async () => {
    if (!id || saving) return;
    setSaving(true);
    try {
      await updateOwnerItemDetails(id, { name, category, description });
      Alert.alert("저장 완료", "물건 정보가 수정되었습니다.", [{ text: "확인", onPress: () => router.back() }]);
    } catch (error) {
      Alert.alert("저장 실패", error instanceof Error ? error.message : "물건 정보를 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#2563EB" /></View>;
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()}><Text style={s.back}>‹  내 물건</Text></Pressable>
      <Text style={s.eyebrow}>ITEM SETTINGS</Text>
      <Text style={s.title}>물건 정보 수정</Text>
      <Text style={s.subtitle}>변경한 정보는 물건 상세 정보와 연결된 화면에 반영됩니다.</Text>
      <View style={s.field}><Text style={s.label}>물건 이름</Text><TextInput value={name} onChangeText={setName} maxLength={80} placeholder="예: 검정색 무선 이어폰" style={s.input} /></View>
      <View style={s.field}><Text style={s.label}>분류</Text><TextInput value={category} onChangeText={setCategory} maxLength={40} placeholder="예: 전자기기" style={s.input} /></View>
      <View style={s.field}><Text style={s.label}>설명</Text><TextInput value={description} onChangeText={setDescription} maxLength={500} multiline textAlignVertical="top" placeholder="특징이나 식별 정보를 입력해주세요." style={[s.input, s.multiline]} /><Text style={s.counter}>{description.length}/500</Text></View>
      <Pressable disabled={saving} onPress={() => void save()} style={[s.save, saving && s.disabled]}><Text style={s.saveText}>{saving ? "저장 중..." : "변경사항 저장"}</Text></Pressable>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F7F8FA" }, center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F7F8FA" },
  content: { padding: 22, paddingTop: 24, paddingBottom: 48 }, back: { color: "#2563EB", fontSize: 14, fontWeight: "700", marginBottom: 28 },
  eyebrow: { color: "#2563EB", fontSize: 10, fontWeight: "800", letterSpacing: 1.4 }, title: { color: "#111827", fontSize: 25, fontWeight: "900", marginTop: 8 },
  subtitle: { color: "#6B7280", fontSize: 12, lineHeight: 19, marginTop: 8, marginBottom: 28 },
  field: { marginBottom: 20 }, label: { color: "#374151", fontSize: 12, fontWeight: "800", marginBottom: 8 },
  input: { backgroundColor: "#FFF", borderColor: "#E5E7EB", borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, color: "#111827", fontSize: 14 },
  multiline: { minHeight: 130 }, counter: { color: "#9CA3AF", textAlign: "right", fontSize: 10, marginTop: 6 },
  save: { backgroundColor: "#2563EB", borderRadius: 13, paddingVertical: 15, alignItems: "center", marginTop: 8 }, disabled: { opacity: 0.55 },
  saveText: { color: "#FFF", fontSize: 14, fontWeight: "800" }
});

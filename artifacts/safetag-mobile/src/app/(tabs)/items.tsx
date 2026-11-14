import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { deleteOwnerItem, fetchOwnerItems, updateOwnerItemStatus, updateOwnerQrState } from "../../lib/data";
import type { OwnerItem } from "../../types";

const statusLabel = (status: OwnerItem["status"]) => status === "lost" ? "분실" : status === "recovered" ? "찾음" : "등록됨";

export default function ItemsScreen() {
  const [items, setItems] = useState<OwnerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    setError(null);
    try {
      setItems(await fetchOwnerItems());
    } catch (e) {
      setError(e instanceof Error ? e.message : "물건 목록을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = async (item: OwnerItem, status: "active" | "lost" | "recovered") => {
    setWorking(item.id);
    try {
      await updateOwnerItemStatus(item.id, status);
      await load();
    } catch (e) {
      Alert.alert("변경 실패", e instanceof Error ? e.message : "상태 변경에 실패했습니다.");
    } finally {
      setWorking(null);
    }
  };

  const changeStatus = (item: OwnerItem) => Alert.alert("물건 상태 변경", "변경할 상태를 선택하세요.", [
    { text: "등록됨", onPress: () => void update(item, "active") },
    { text: "분실", onPress: () => void update(item, "lost") },
    { text: "찾음", onPress: () => void update(item, "recovered") },
    { text: "취소", style: "cancel" },
  ]);

  const toggleQr = async (item: OwnerItem) => {
    setWorking(item.id);
    try {
      await updateOwnerQrState(item.id, !item.qrActive);
      await load();
    } catch (e) {
      Alert.alert("변경 실패", e instanceof Error ? e.message : "QR 상태 변경에 실패했습니다.");
    } finally {
      setWorking(null);
    }
  };

  const remove = (item: OwnerItem) => Alert.alert(
    "물건 삭제",
    "이 물건을 삭제하면 연결된 QR과 관련 데이터 접근에 영향을 줄 수 있습니다. 삭제할까요?",
    [
      { text: "취소", style: "cancel" },
      { text: "삭제", style: "destructive", onPress: () => void (async () => {
        setWorking(item.id);
        try { await deleteOwnerItem(item.id); await load(); }
        catch (e) { Alert.alert("삭제 실패", e instanceof Error ? e.message : "물건을 삭제하지 못했습니다."); }
        finally { setWorking(null); }
      })() },
    ],
  );

  return (
    <ScrollView
      style={s.page}
      contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor="#1D4ED8" />}
    >
      <Text style={s.eyebrow}>MY INVENTORY</Text>
      <View style={s.headingRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>내 물건</Text>
          <Text style={s.sub}>등록한 물건과 QR 연결 상태를 관리합니다.</Text>
        </View>
        <Pressable style={s.add} onPress={() => router.push("/scan-qr")}><Text style={s.addText}>＋ 등록</Text></Pressable>
      </View>
      <View style={s.summary}><Text style={s.summaryValue}>{loading ? "—" : items.length}</Text><Text style={s.summaryLabel}>등록된 물건</Text></View>

      {error ? (
        <View style={s.errorCard}>
          <Text style={s.errorTitle}>물건 목록을 불러오지 못했습니다</Text>
          <Text style={s.errorText}>{error}</Text>
          <Pressable onPress={() => void load(true)} style={s.retry}><Text style={s.retryText}>다시 시도</Text></Pressable>
        </View>
      ) : null}

      {loading ? <ActivityIndicator color="#1D4ED8" style={{ marginTop: 32 }} /> :
        !error && items.length === 0 ? (
          <View style={s.empty}>
            <View style={s.emptyIcon}><Text style={s.emptyGlyph}>▦</Text></View>
            <Text style={s.emptyTitle}>아직 등록된 물건이 없습니다</Text>
            <Text style={s.emptyText}>배송 완료된 SafeTag QR 스티커를 스캔해 첫 물건을 등록하세요.</Text>
            <Pressable style={s.addLarge} onPress={() => router.push("/scan-qr")}><Text style={s.addText}>QR 스티커 스캔</Text></Pressable>
          </View>
        ) : !error ? items.map(item => (
          <View key={item.id} style={s.card}>
            <View style={s.row}>
              {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={s.thumbnail} /> :
                <View style={s.thumbnailPlaceholder}><Text style={s.placeholderGlyph}>▦</Text></View>}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={s.name}>{item.name}</Text>
                <Text style={s.meta}>{item.category} · {new Date(item.createdAt).toLocaleDateString("ko-KR")}</Text>
                <Text style={s.statusText}>상태: {statusLabel(item.status)}</Text>
              </View>
              <View style={[s.pill, item.qrActive ? s.pillActive : s.pillInactive]}>
                <Text style={[s.pillText, item.qrActive ? s.pillTextActive : s.pillTextInactive]}>QR {item.qrActive ? "활성" : "중지"}</Text>
              </View>
            </View>
            {item.description ? <Text style={s.desc}>{item.description}</Text> : null}
            <View style={s.line} />
            {working === item.id ? <ActivityIndicator color="#1D4ED8" /> : (
              <View style={s.actions}>
                <Pressable onPress={() => changeStatus(item)} style={s.action}><Text style={s.actionText}>상태 변경</Text></Pressable>
                <Pressable onPress={() => router.push({ pathname: "/edit-item", params: { id: item.id } })} style={s.action}><Text style={s.actionText}>정보 수정</Text></Pressable>
                <Pressable onPress={() => void toggleQr(item)} style={s.action}><Text style={s.actionText}>QR {item.qrActive ? "중지" : "활성화"}</Text></Pressable>
                <Pressable onPress={() => remove(item)} style={s.actionDanger}><Text style={s.actionDangerText}>삭제</Text></Pressable>
              </View>
            )}
          </View>
        )) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F7FB" },
  content: { padding: 20, paddingTop: 28, paddingBottom: 42 },
  eyebrow: { fontSize: 10, letterSpacing: 1.5, color: "#2457C5", fontWeight: "800" },
  headingRow: { flexDirection: "row", alignItems: "center", marginTop: 7, marginBottom: 18, gap: 12 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.7, color: "#172033" },
  sub: { fontSize: 12, color: "#657188", marginTop: 6, lineHeight: 18 },
  add: { backgroundColor: "#2457C5", paddingHorizontal: 15, paddingVertical: 12, borderRadius: 12 },
  addLarge: { backgroundColor: "#2457C5", paddingHorizontal: 17, paddingVertical: 13, borderRadius: 12, marginTop: 17 },
  addText: { fontSize: 12, color: "#FFF", fontWeight: "800" },
  summary: { flexDirection: "row", alignItems: "baseline", gap: 7, backgroundColor: "#EAF1FF", borderRadius: 13, paddingHorizontal: 14, paddingVertical: 11, marginBottom: 14 },
  summaryValue: { fontSize: 19, fontWeight: "900", color: "#1D4ED8" },
  summaryLabel: { fontSize: 11, color: "#50658B", fontWeight: "700" },
  errorCard: { backgroundColor: "#FFF1F2", borderWidth: 1, borderColor: "#FECDD3", borderRadius: 15, padding: 15, marginBottom: 14 },
  errorTitle: { fontSize: 12, color: "#9F1239", fontWeight: "800" },
  errorText: { fontSize: 11, color: "#881337", lineHeight: 17, marginTop: 5 },
  retry: { alignSelf: "flex-start", backgroundColor: "#FFFFFF", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 9, marginTop: 11 },
  retryText: { color: "#1D4ED8", fontSize: 11, fontWeight: "800" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 17, padding: 15, marginBottom: 11, borderWidth: 1, borderColor: "#E5EAF2", shadowColor: "#14213D", shadowOpacity: 0.035, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 11 },
  thumbnail: { width: 58, height: 58, borderRadius: 12, backgroundColor: "#EEF1F6" },
  thumbnailPlaceholder: { width: 58, height: 58, borderRadius: 12, backgroundColor: "#F0F3F8", alignItems: "center", justifyContent: "center" },
  placeholderGlyph: { color: "#8A96A9", fontSize: 22 },
  name: { fontSize: 14, fontWeight: "800", color: "#172033" },
  meta: { fontSize: 10, color: "#8A95A7", marginTop: 4 },
  statusText: { fontSize: 10, color: "#657188", marginTop: 5 },
  pill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 },
  pillActive: { backgroundColor: "#E7F8EF" },
  pillInactive: { backgroundColor: "#F0F2F5" },
  pillText: { fontSize: 10, fontWeight: "800" },
  pillTextActive: { color: "#087443" },
  pillTextInactive: { color: "#697386" },
  desc: { fontSize: 11, color: "#657188", marginTop: 12, lineHeight: 18 },
  line: { height: 1, backgroundColor: "#EDF0F4", marginVertical: 13 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  action: { backgroundColor: "#EFF4FF", paddingHorizontal: 11, paddingVertical: 9, borderRadius: 9 },
  actionText: { fontSize: 10, color: "#2457C5", fontWeight: "800" },
  actionDanger: { backgroundColor: "#FFF1F2", paddingHorizontal: 11, paddingVertical: 9, borderRadius: 9 },
  actionDangerText: { fontSize: 10, color: "#B4233D", fontWeight: "800" },
  empty: { backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: "#E5EAF2", padding: 25, alignItems: "center" },
  emptyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: "#EFF4FF", alignItems: "center", justifyContent: "center" },
  emptyGlyph: { color: "#2457C5", fontSize: 24 },
  emptyTitle: { fontSize: 14, fontWeight: "800", color: "#263247", marginTop: 15 },
  emptyText: { fontSize: 11, color: "#8490A3", textAlign: "center", lineHeight: 18, marginTop: 7 },
});

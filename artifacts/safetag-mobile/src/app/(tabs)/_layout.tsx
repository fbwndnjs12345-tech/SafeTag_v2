import { Tabs } from "expo-router";
import { Text } from "react-native";
const icon = (label: string) => ({ title: label, tabBarLabel: label, tabBarStyle: { height: 64, paddingTop: 7, paddingBottom: 8, borderTopColor: "#E8EBF0", backgroundColor: "#FFF" }, tabBarActiveTintColor: "#2563EB", tabBarInactiveTintColor: "#9CA3AF", headerShown: false });
export default function TabLayout() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: "#2563EB", tabBarInactiveTintColor: "#9CA3AF", tabBarStyle: { height: 64, paddingTop: 7, paddingBottom: 8, borderTopColor: "#E8EBF0", backgroundColor: "#FFF" } }}>
    <Tabs.Screen name="index" options={{ ...icon("홈"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>⌂</Text> }} />
    <Tabs.Screen name="items" options={{ ...icon("내 물건"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>▣</Text> }} />
    <Tabs.Screen name="messages" options={{ ...icon("메시지"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>◌</Text> }} />
    <Tabs.Screen name="notifications" options={{ ...icon("알림"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>♧</Text> }} />
  </Tabs>;
}

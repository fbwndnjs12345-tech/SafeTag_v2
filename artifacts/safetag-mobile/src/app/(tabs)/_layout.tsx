import { Tabs } from "expo-router";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const glyphs: Record<string, string> = {
  index: "⌂",
  items: "▦",
  messages: "▤",
  notifications: "◉",
};

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", marginTop: 2 },
        tabBarActiveTintColor: "#1D4ED8",
        tabBarInactiveTintColor: "#8993A4",
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 7,
          paddingBottom: Math.max(7, insets.bottom),
          borderTopWidth: 1,
          borderTopColor: "#E7EBF2",
          backgroundColor: "#FFFFFF",
          elevation: 0,
        },
        tabBarIcon: ({ focused, color }) => (
          <View style={{
            width: 34,
            height: 27,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: focused ? "#EAF1FF" : "transparent",
          }}>
            <Text style={{ color, fontSize: 20, lineHeight: 24, fontWeight: "700" }}>
              {glyphs[route.name] ?? "•"}
            </Text>
          </View>
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: "홈", tabBarLabel: "홈" }} />
      <Tabs.Screen name="items" options={{ title: "내 물건", tabBarLabel: "내 물건" }} />
      <Tabs.Screen name="messages" options={{ title: "메시지", tabBarLabel: "메시지" }} />
      <Tabs.Screen name="notifications" options={{ title: "알림", tabBarLabel: "알림" }} />
    </Tabs>
  );
}

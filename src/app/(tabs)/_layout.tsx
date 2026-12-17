import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import React from "react";
import type { ColorValue } from "react-native";

import { InboxButton } from "@/components/InboxButton";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function icon(name: IconName, activeName: IconName) {
  return ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <Ionicons name={focused ? activeName : name} size={size} color={color} />
  );
}

// Landlords only get Lease and Profile.
export default function TabsLayout() {
  const { user } = useAuth();
  const isLandlord = user?.onboardingType === "landlord";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.placeholder,
        headerTitleStyle: { color: colors.text, fontWeight: "700" },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        sceneStyle: { backgroundColor: colors.background },
        headerRight: () => <InboxButton />,
      }}
    >
      <Tabs.Protected guard={!isLandlord}>
        <Tabs.Screen
          name="index"
          options={{
            title: "Services",
            headerShown: false,
            tabBarIcon: icon("briefcase-outline", "briefcase"),
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="lease"
        options={{ title: "Lease", tabBarIcon: icon("business-outline", "business") }}
      />
      <Tabs.Protected guard={!isLandlord}>
        <Tabs.Screen
          name="roommate"
          options={{ title: "Roommate", tabBarIcon: icon("people-outline", "people") }}
        />
        <Tabs.Screen
          name="market"
          options={{ title: "Market", tabBarIcon: icon("bag-handle-outline", "bag-handle") }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: icon("person-outline", "person") }}
      />
    </Tabs>
  );
}

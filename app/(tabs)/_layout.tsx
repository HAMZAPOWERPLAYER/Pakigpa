import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Calculator, Home, LineChart, Settings } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';

export default function TabsLayout() {
  const theme = useTheme();

  // The tab bar already extends into the bottom safe area (React Navigation
  // adds the inset to its height), so screens never need to pad around it.
  const tabBarBackground =
    Platform.OS === 'ios'
      ? () => (
          <BlurView
            tint={theme.isDark ? 'systemMaterialDark' : 'systemMaterialLight'}
            intensity={55}
            style={StyleSheet.absoluteFill}
          />
        )
      : undefined;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accent,
        // textSecondary clears AA contrast for the 11px labels in both themes.
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarAllowFontScaling: true,
        tabBarStyle: {
          backgroundColor:
            Platform.OS === 'ios'
              ? theme.isDark
                ? 'rgba(27, 29, 41, 0.82)'
                : 'rgba(255, 255, 255, 0.86)'
              : theme.colors.tabBar,
          borderTopColor: theme.colors.tabBarBorder,
          borderTopWidth: StyleSheet.hairlineWidth,
          // Keep the bar compact; the navigator adds the bottom safe inset.
          paddingTop: 4,
        },
        tabBarBackground,
        tabBarLabelStyle: {
          fontFamily: theme.fonts.medium,
          fontSize: 11,
          lineHeight: 14,
          marginTop: 2,
        },
        tabBarItemStyle: {
          minHeight: 44,
        },
        sceneStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} strokeWidth={2.1} />,
          tabBarAccessibilityLabel: 'Home, semesters and cumulative CGPA',
        }}
      />
      <Tabs.Screen
        name="planner"
        options={{
          title: 'Planner',
          tabBarIcon: ({ color, size }) => <Calculator size={size} color={color} strokeWidth={2.1} />,
          tabBarAccessibilityLabel: 'What-if GPA planner',
        }}
      />
      <Tabs.Screen
        name="trends"
        options={{
          title: 'Trends',
          tabBarIcon: ({ color, size }) => <LineChart size={size} color={color} strokeWidth={2.1} />,
          tabBarAccessibilityLabel: 'GPA trends and semester comparison',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Settings size={size} color={color} strokeWidth={2.1} />,
          tabBarAccessibilityLabel: 'Settings, programs, scales, backup and support',
        }}
      />
    </Tabs>
  );
}

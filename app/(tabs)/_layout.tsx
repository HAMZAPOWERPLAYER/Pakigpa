import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BlurView } from 'expo-blur';
import { Calculator, Home, LineChart, Settings } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';

export default function TabsLayout() {
  const theme = useTheme();

  const tabBarBackground = Platform.OS === 'ios'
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
        tabBarInactiveTintColor: theme.colors.textTertiary,
        tabBarStyle: {
          backgroundColor: Platform.OS === 'ios'
            ? theme.isDark ? 'rgba(31, 32, 51, 0.82)' : 'rgba(255, 255, 255, 0.82)'
            : theme.colors.tabBar,
          borderTopColor: theme.colors.tabBarBorder,
        },
        tabBarBackground,
        tabBarLabelStyle: { fontFamily: theme.fonts.medium, fontSize: 11 },
        sceneStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
          tabBarAccessibilityLabel: 'Home, semesters and CGPA',
        }}
      />
      <Tabs.Screen
        name="planner"
        options={{
          title: 'Planner',
          tabBarIcon: ({ color, size }) => <Calculator size={size} color={color} />,
          tabBarAccessibilityLabel: 'What-if grade planner',
        }}
      />
      <Tabs.Screen
        name="trends"
        options={{
          title: 'Trends',
          tabBarIcon: ({ color, size }) => <LineChart size={size} color={color} />,
          tabBarAccessibilityLabel: 'GPA trend chart',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Settings size={size} color={color} />,
          tabBarAccessibilityLabel: 'Settings and support',
        }}
      />
    </Tabs>
  );
}

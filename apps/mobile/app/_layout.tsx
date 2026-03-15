import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "../store/useAuthStore";
import "../global.css";

const queryClient = new QueryClient();

function RootNavigator() {
  const { user, loading, initialize } = useAuthStore();

  useEffect(() => { initialize(); }, []);

  useEffect(() => {
    if (!loading) {
      router.replace(user ? "/(tabs)/home" : "/(auth)/sign-in");
    }
  }, [user, loading]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <RootNavigator />
    </QueryClientProvider>
  );
}

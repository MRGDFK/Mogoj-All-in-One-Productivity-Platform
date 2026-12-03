import { HQDashboard } from "@/components/dashboard/HQDashboard";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const { section } = await searchParams;
  return <HQDashboard section={section ?? null} />;
}

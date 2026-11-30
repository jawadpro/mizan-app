import Dashboard from "@/components/Dashboard";
import MonthlyStrip from "@/components/MonthlyStrip";
import SavingsStrip from "@/components/SavingsStrip";
import RamadanNotice from "@/components/RamadanNotice";
import { DEFAULT_PREFS } from "@/lib/preferences";
import { getPrefs } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function Page() {
  const prefs = await getPrefs().catch(() => DEFAULT_PREFS);
  return (
    <Dashboard
      space="app"
      defaultPreset={prefs.defaultRange}
      showBalance
      savedOrder={prefs.dashboardOrder}
      extras={{ monthly: <MonthlyStrip />, savings: <SavingsStrip /> }}
      notices={prefs.ramadanNotice && <RamadanNotice />}
    />
  );
}

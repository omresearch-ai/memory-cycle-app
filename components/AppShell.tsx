"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScenarioToolbar } from "@/components/panels/ScenarioToolbar";
import { SupplyPanel } from "@/components/panels/SupplyPanel";
import { DemandPanel } from "@/components/panels/DemandPanel";
import { BalancePanel } from "@/components/panels/BalancePanel";
import { ASPPanel } from "@/components/panels/ASPPanel";
import { PnLPanel } from "@/components/panels/PnLPanel";
import { ValuationPanel } from "@/components/panels/ValuationPanel";
import { SensitivityPanel } from "@/components/panels/SensitivityPanel";
import { VisualizationsPanel } from "@/components/panels/VisualizationsPanel";
import { EVCard } from "@/components/panels/EVCard";
import { MonteCarloPanel } from "@/components/panels/MonteCarloPanel";
import { CollabPanel } from "@/components/panels/CollabPanel";
import { CalibrationPanel } from "@/components/panels/CalibrationPanel";
import { CalibrationHealthBadge } from "@/components/panels/CalibrationHealthBadge";
import { SankeyView } from "@/components/panels/SankeyView";
import { CyclePhaseDiagram } from "@/components/panels/CyclePhaseDiagram";
import { ASPCurveEditor } from "@/components/panels/ASPCurveEditor";
import { SurfacePanel } from "@/components/panels/SurfacePanel";
import { DiffViewer } from "@/components/panels/DiffViewer";
import { OnboardingTour } from "@/components/panels/OnboardingTour";
import { CadencePanel } from "@/components/panels/CadencePanel";
import { TrackersPanel } from "@/components/panels/TrackersPanel";
import { BenchmarksPanel } from "@/components/panels/BenchmarksPanel";
import { MemoPanel } from "@/components/panels/MemoPanel";

export function AppShell() {
  return (
    <main className="container py-4 sm:py-6 space-y-3 sm:space-y-4 px-3 sm:px-6">
      <OnboardingTour />
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Memory Cycle Model
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            MU + SK Hynix bottoms-up supply / demand / ASP / valuation. Anchored
            to Davidson, UBS, Bernstein, Melius, JPM, HSBC.
          </p>
        </div>
        <CalibrationHealthBadge />
      </header>

      <ScenarioToolbar />

      <Tabs defaultValue="valuation">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="valuation">Valuation</TabsTrigger>
          <TabsTrigger value="ev">EV PT</TabsTrigger>
          <TabsTrigger value="mc">Monte Carlo</TabsTrigger>
          <TabsTrigger value="collab">Collab</TabsTrigger>
          <TabsTrigger value="calib">Calibration</TabsTrigger>
          <TabsTrigger value="cadence">Cadence</TabsTrigger>
          <TabsTrigger value="trackers">Trackers</TabsTrigger>
          <TabsTrigger value="benchmarks">Benchmarks</TabsTrigger>
          <TabsTrigger value="memo">Memo</TabsTrigger>
          <TabsTrigger value="cycle">Cycle</TabsTrigger>
          <TabsTrigger value="sankey">Sankey</TabsTrigger>
          <TabsTrigger value="surface">Surface</TabsTrigger>
          <TabsTrigger value="aspedit">ASP Edit</TabsTrigger>
          <TabsTrigger value="diff">Diff</TabsTrigger>
          <TabsTrigger value="viz">Visualizations</TabsTrigger>
          <TabsTrigger value="sensitivity">Sensitivity</TabsTrigger>
          <TabsTrigger value="pnl">P&L</TabsTrigger>
          <TabsTrigger value="asp">ASP</TabsTrigger>
          <TabsTrigger value="balance">Balance</TabsTrigger>
          <TabsTrigger value="demand">Demand</TabsTrigger>
          <TabsTrigger value="supply">Supply</TabsTrigger>
        </TabsList>
        <TabsContent value="valuation">
          <ValuationPanel />
        </TabsContent>
        <TabsContent value="ev">
          <EVCard />
        </TabsContent>
        <TabsContent value="mc">
          <MonteCarloPanel />
        </TabsContent>
        <TabsContent value="collab">
          <CollabPanel />
        </TabsContent>
        <TabsContent value="calib">
          <CalibrationPanel />
        </TabsContent>
        <TabsContent value="cadence">
          <CadencePanel />
        </TabsContent>
        <TabsContent value="trackers">
          <TrackersPanel />
        </TabsContent>
        <TabsContent value="benchmarks">
          <BenchmarksPanel />
        </TabsContent>
        <TabsContent value="memo">
          <MemoPanel />
        </TabsContent>
        <TabsContent value="cycle">
          <CyclePhaseDiagram />
        </TabsContent>
        <TabsContent value="sankey">
          <SankeyView />
        </TabsContent>
        <TabsContent value="surface">
          <SurfacePanel />
        </TabsContent>
        <TabsContent value="aspedit">
          <ASPCurveEditor />
        </TabsContent>
        <TabsContent value="diff">
          <DiffViewer />
        </TabsContent>
        <TabsContent value="viz">
          <VisualizationsPanel />
        </TabsContent>
        <TabsContent value="sensitivity">
          <SensitivityPanel />
        </TabsContent>
        <TabsContent value="pnl">
          <PnLPanel />
        </TabsContent>
        <TabsContent value="asp">
          <ASPPanel />
        </TabsContent>
        <TabsContent value="balance">
          <BalancePanel />
        </TabsContent>
        <TabsContent value="demand">
          <DemandPanel />
        </TabsContent>
        <TabsContent value="supply">
          <SupplyPanel />
        </TabsContent>
      </Tabs>
    </main>
  );
}

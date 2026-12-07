import { useState } from "react";
import { SourceVMs } from "./pages/SourceVMs";
import { Migrations } from "./pages/Migrations";

// Pages are added here as milestones land (next: KubeVirt VMs).
const PAGES = {
  source: { label: "vCenter VMs", component: SourceVMs },
  migrations: { label: "Migrations", component: Migrations },
} as const;

type PageKey = keyof typeof PAGES;

export function App() {
  const [page, setPage] = useState<PageKey>("source");
  const Page = PAGES[page].component;

  return (
    <div className="app">
      <header>
        <h1>VM Migrator</h1>
        <nav>
          {(Object.keys(PAGES) as PageKey[]).map((k) => (
            <button key={k} className={k === page ? "active" : ""} onClick={() => setPage(k)}>
              {PAGES[k].label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        <Page />
      </main>
    </div>
  );
}

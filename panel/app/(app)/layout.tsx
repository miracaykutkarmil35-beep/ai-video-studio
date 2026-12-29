import { TabBar } from "@/components/TabBar";

export const dynamic = "force-dynamic";

const AppLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <main className="shell">{children}</main>
    <TabBar />
  </>
);
export default AppLayout;

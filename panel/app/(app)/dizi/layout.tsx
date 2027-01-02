import { DiziNav } from "@/components/DiziNav";

const DiziLayout = ({ children }: { children: React.ReactNode }) => (
  <>
    <DiziNav />
    {children}
  </>
);
export default DiziLayout;

import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DemoButton, OutboxSync, ToastBridge } from '@/components/demo';
import { Launcher } from './Launcher';
import { MobileApp } from '@/mobile/MobileApp';
import { WebApp } from '@/web/WebApp';

/** Hash routing so the build runs from a single static folder (and inside the artifact viewer). */
export default function App() {
  return (
    <TooltipProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Launcher />} />
          <Route path="/m/*" element={<MobileApp />} />
          <Route path="/web/*" element={<WebApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <DemoButton />
        <ToastBridge />
        <OutboxSync />
      </HashRouter>
    </TooltipProvider>
  );
}

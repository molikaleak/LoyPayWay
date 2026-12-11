import "./globals.css";
import Link from "next/link";
import { MerchantSessionProvider } from "../components/merchant-session";
import { ShellHeader } from "../components/shell-header";
import { SidebarNav } from "../components/sidebar-nav";
import { ThemeProvider } from "../components/theme-provider";
import { VoiceProvider } from "../components/voice-provider";

export const metadata = {
  title: "Loy Payway Dashboard",
  description: "Merchant dashboard for Loy Payway middleware.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="light">
      <body>
        <ThemeProvider>
          <MerchantSessionProvider>
            <VoiceProvider>
              <div className="shell">
                <aside className="sidebar">
                  <div className="brand-card">
                    <p className="eyebrow">KHQR Payment Gateway</p>
                    <h1>Loy Payway</h1>
                  </div>
                  <SidebarNav />
                </aside>
                <main className="main">
                  <ShellHeader />
                  {children}
                </main>
              </div>
            </VoiceProvider>
          </MerchantSessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk";
import { Toaster } from "sonner";
import { AppUpdates } from "@/components/app-updates";
import "./globals.css";
import "./member.css";

export const metadata: Metadata = {
  title: "BeyondMatrix | Gymatrix Member App",
  description: "View Gymatrix membership passes, gym visits, and assigned workouts.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppUpdates>
          {children}
          <Toaster position="top-center" richColors closeButton />
        </AppUpdates>
      </body>
    </html>
  );
}

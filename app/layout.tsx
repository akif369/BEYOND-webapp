import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk";
import { Toaster } from "sonner";
import { AppUpdates } from "@/components/app-updates";
import "./globals.css";
import "./member.css";

export const metadata: Metadata = {
  title: "BeyondMatrix | Gymatrix Member App",
  description: "Your Gymatrix gym passes, guided training, workout history and member shop.",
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

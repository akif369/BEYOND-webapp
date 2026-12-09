import type { Metadata } from "next";
import "@fontsource-variable/space-grotesk";
import { Toaster } from "sonner";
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
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}

import { StudentShell } from "@/components/StudentShell";
import { Presence } from "@/components/Presence";
import { appName, previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { MathBackdrop } from "@/components/MathBackdrop";
import type { Metadata, Viewport } from "next";
import { Noto_Sans, Noto_Sans_Hebrew } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { PREFS_SCRIPT } from "@/lib/prefs";

// Itay's summaries use Noto Sans Hebrew for text; self-hosted by Next.js at build time.
const hebrew = Noto_Sans_Hebrew({ variable: "--font-noto-hebrew", subsets: ["hebrew", "latin"] });
const latin = Noto_Sans({ variable: "--font-noto-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: appName(),
  description: "Study Notes - דפי סיכום ומבחנים לכל קורס",
  ...(studentCourse() ? { icons: { apple: "/icons/fourier-apple.png" } } : {}),
};

export const viewport: Viewport = {
  themeColor: studentCourse() ? "#4a2fa3" : "#1f3a5f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="he"
      dir="rtl"
      data-app={studentCourse() ? "student" : undefined}
      className={`${hebrew.variable} ${latin.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved theme and motion setting before the first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body className="min-h-full">
        {studentCourse() && <MathBackdrop />}
        <div className="mx-auto max-w-2xl px-4 pb-16">{studentCourse() ? <StudentShell slug={studentCourse()!} preview={previewCourse()} shops={[studentCourse()!, previewCourse()!].filter(shopEnabled)}>{children}</StudentShell> : children}</div>
        {studentCourse() && <Presence />}
      </body>
    </html>
  );
}

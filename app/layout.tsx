import type { Metadata } from "next";
import "@fontsource/vazirmatn/300.css";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/700.css";
import "@fontsource/vazirmatn/900.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "VillaCraft — استودیوی طراحی ویلا و محوطه",
  description:
    "ابزار حرفه‌ای طراحی سه‌بعدی ویلا، محوطه و باغ ایرانی با مقیاس واقعی؛ ساخت زمین، دیوارکشی، کاشت درخت، آبراه‌های سنتی و خروجی حرفه‌ای.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" className="h-full antialiased">
      <body className="h-full overflow-hidden bg-[#12161b] text-[#dde4ec]">{children}</body>
    </html>
  );
}

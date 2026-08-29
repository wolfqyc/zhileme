import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "值了么｜让每张会员卡都物有所值",
  description: "用语音轻松记录会员使用，直观看见单次成本下降。",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}

import type { Metadata } from "next";

import { CodenamesSetupShell } from "../../../../components/codenames-setup-shell";

interface PageProps {
  params: Promise<{ roomId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const roomId = resolvedParams?.roomId;

  return {
    title: `تجهيز الفرق - غرفة ${roomId || ""}`,
    description: "جهّز الفرق: اختر القائد والأعضاء واضبط إعدادات غرفة كود نيمز.",
    openGraph: {
      title: `تجهيز الفرق - غرفة ${roomId || ""}`,
      description: "جهّز الفرق: اختر القائد والأعضاء واضبط إعدادات غرفة كود نيمز.",
      images: [
        {
          url: "/bismar.jpg",
          alt: "بسمار",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `تجهيز الفرق - غرفة ${roomId || ""}`,
      description: "جهّز الفرق: اختر القائد والأعضاء واضبط إعدادات غرفة كود نيمز.",
      images: ["/bismar.jpg"],
    },
  };
}

export default async function CodenamesSetupPage({ params }: PageProps) {
  const resolvedParams = await params;
  const roomId = resolvedParams?.roomId;

  if (!roomId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F172A] text-[#F8FAFC]">
        <div className="text-center font-bold">معرف الغرفة غير صالح.</div>
      </div>
    );
  }

  return <CodenamesSetupShell roomId={roomId} />;
}

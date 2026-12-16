import { notFound } from "next/navigation";
import FeaturePage from "@/components/feature-page";
import { SITE_SECTIONS } from "@/lib/site-sections";

export function generateStaticParams() {
  return SITE_SECTIONS.map(section => ({ section: section.slug }));
}

export default async function SectionRoute({ params }: { params: Promise<{ section: string }> }) {
  const { section: slug } = await params;
  const section = SITE_SECTIONS.find(item => item.slug === slug);
  if (!section) notFound();
  return <FeaturePage section={section} />;
}

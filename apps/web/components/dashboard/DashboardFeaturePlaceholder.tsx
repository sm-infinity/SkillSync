import DashboardSidebar, { type DashboardSection } from "./DashboardSidebar";

type DashboardFeaturePlaceholderProps = {
  title: string;
  description: string;
  activeItem: DashboardSection;
};

export default function DashboardFeaturePlaceholder({
  title,
  description,
  activeItem,
}: DashboardFeaturePlaceholderProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] font-inter text-[#0F172A] md:flex-row">
      <DashboardSidebar activeItem={activeItem} />
      <main className="min-w-0 flex-1 px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4F46E5]">
            Career workspace
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#475569]">
            {description}
          </p>
          <section className="mt-7 max-w-3xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#4F46E5]">Your workspace</p>
            <h2 className="mt-3 text-lg font-semibold text-[#172554]">No activity yet</h2>
            <p className="mt-2 text-sm leading-6 text-[#64748B]">This area is ready for your data. Once the related service is connected, your saved records and progress will appear here.</p>
            <a href="/dashboard/profile" className="mt-5 inline-flex rounded-lg bg-[#4F46E5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4338CA]">Review your profile</a>
          </section>
        </div>
      </main>
    </div>
  );
}

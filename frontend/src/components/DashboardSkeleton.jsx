export default function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="border border-line bg-white px-5 py-4">
        <div className="h-3 w-16 animate-pulse bg-wash" />
        <div className="mt-3 h-4 w-4/5 animate-pulse bg-wash" />
      </div>
      <div className="border border-line bg-white px-5 py-5">
        <div className="h-3 w-24 animate-pulse bg-wash" />
        <div className="mt-5 h-16 w-36 animate-pulse bg-wash" />
        <div className="mt-5 h-6 w-56 animate-pulse bg-wash" />
      </div>
      <div className="h-24 border border-line bg-white" />
      <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 bg-white px-4 py-4">
            <div className="h-3 w-16 animate-pulse bg-wash" />
            <div className="mt-4 h-8 w-20 animate-pulse bg-wash" />
          </div>
        ))}
      </div>
      <p className="sr-only">Loading forecast</p>
    </div>
  );
}

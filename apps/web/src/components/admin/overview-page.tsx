import Link from "next/link";

const cards = [
  { title: "Users", description: "Manage accounts and roles", href: "/admin/users" },
  { title: "Orders", description: "Review purchases and payments", href: "/admin/orders" },
  { title: "Subscriptions", description: "Monitor active plans and renewals", href: "/admin/subscriptions" },
  { title: "System Status", description: "Realtime infrastructure health", href: "/admin/system" },
];

export function AdminOverviewPage() {
  return (
    <div className="text-neutral-50">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Admin Overview</h1>
        <p className="mt-2 text-neutral-300">Quick access to core SaaS controls.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="rounded-2xl border border-studio-border bg-studio-card p-6 shadow-sm transition hover:border-indigo-500/40 hover:shadow-md"
          >
            <h2 className="text-lg font-semibold">{card.title}</h2>
            <p className="mt-2 text-sm text-neutral-300">{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

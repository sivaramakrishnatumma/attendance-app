import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmployeeStatusButton } from "@/components/admin/employee-actions";
import { AdminShell } from "@/components/admin-shell";
import { LoadingScreen } from "@/components/ui";
import { requireAdminPage } from "@/lib/auth/guards";
import { countEmployees, listEmployees, type EmployeeListFilter, type PhoneState } from "@/lib/employees";

export const metadata: Metadata = { title: "Employees" };

export default function EmployeesPage(props: PageProps<"/admin/employees">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Employees {...props} />
    </Suspense>
  );
}

const PHONE: Record<PhoneState, { label: string; className: string }> = {
  approved: { label: "Approved", className: "bg-brand-soft text-good" },
  waiting: { label: "Waiting approval", className: "bg-warn-soft text-warn" },
  none: { label: "Not registered", className: "bg-[#f2f4f7] text-[#344054]" },
};

async function Employees({ searchParams }: PageProps<"/admin/employees">) {
  await requireAdminPage();
  const params = await searchParams;
  const show: EmployeeListFilter = params.show === "inactive" || params.show === "all" ? params.show : "active";
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const [rows, counts] = await Promise.all([listEmployees(show, q), countEmployees()]);

  const tab = (value: EmployeeListFilter, label: string) => {
    const query = new URLSearchParams({ ...(q ? { q } : {}), ...(value === "active" ? {} : { show: value }) });
    const href = `/admin/employees${query.size ? `?${query}` : ""}`;
    return (
      <Link
        href={href}
        aria-current={show === value ? "page" : undefined}
        className={`flex h-[34px] items-center rounded-md px-3.5 text-[13px] ${show === value ? "bg-white font-semibold text-ink" : "font-medium text-muted"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <AdminShell active="/admin/employees">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold">Employees</h1>
          <p className="mt-1 text-sm text-muted">
            {counts.active} active · {counts.inactive} inactive
          </p>
        </div>
        <Link
          href="/admin/employees/new"
          className="flex h-11 items-center gap-2 rounded-[10px] bg-brand px-[18px] text-[15px] font-semibold text-white hover:bg-brand-dark"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            +
          </span>
          Add employee
        </Link>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <form action="/admin/employees" className="flex gap-2">
          {show !== "active" ? <input type="hidden" name="show" value={show} /> : null}
          <input
            name="q"
            defaultValue={q}
            aria-label="Search by name or ID"
            placeholder="Search by name or ID"
            className="h-10 w-[260px] rounded-lg border border-field bg-white px-3 text-sm outline-none focus:border-brand"
          />
        </form>
        <nav aria-label="Show" className="flex rounded-lg bg-[#eaecf0] p-[3px]">
          {tab("active", "Active")}
          {tab("inactive", "Inactive")}
          {tab("all", "All")}
        </nav>
      </div>

      <section className="overflow-x-auto rounded-[14px] border border-line bg-white">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted">
            {q ? `No employees match "${q}".` : show === "inactive" ? "No inactive employees." : "No employees yet. Add your first one."}
          </p>
        ) : (
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="bg-[#f9fafb] text-left text-xs text-muted">
                <th className="px-4 py-2.5 font-semibold">Name</th>
                <th className="px-4 py-2.5 font-semibold">ID</th>
                <th className="px-4 py-2.5 font-semibold">Email</th>
                <th className="px-4 py-2.5 font-semibold">Mobile</th>
                <th className="px-4 py-2.5 font-semibold">Phone</th>
                <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[#f2f4f7]">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/admin/employees/${row.id}`} className="text-ink hover:underline">
                      {row.name}
                    </Link>
                    {!row.isActive ? <span className="ml-2 text-xs font-semibold text-muted">Inactive</span> : null}
                  </td>
                  <td className="px-4 py-3 text-muted">{row.employeeCode}</td>
                  <td className="px-4 py-3 text-muted">{row.email}</td>
                  <td className="px-4 py-3 text-muted">{row.mobile}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-[3px] text-xs font-semibold whitespace-nowrap ${PHONE[row.phone].className}`}>
                      {PHONE[row.phone].label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Link href={`/admin/employees/${row.id}`} className="mr-3.5 text-[13px] font-medium">
                      Edit
                    </Link>
                    <EmployeeStatusButton employeeId={row.id} name={row.name} active={row.isActive} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <p className="text-[13px] leading-[19px] text-muted">
        Deactivating signs the employee out at once and stops check-ins. Their attendance history is kept. You can
        reactivate them from the Inactive list.
      </p>
    </AdminShell>
  );
}

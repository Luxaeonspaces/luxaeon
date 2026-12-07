import SubmitButton from "@/app/components/SubmitButton";
// Uses the same batch flow as the Payroll page (HR prepares → Founder approves →
// Head of Finance disburses), so HR never creates payroll lines outside the approval chain.
import { preparePayroll } from "@/app/(app)/payroll/actions";

export default function PreparePayrollForm({ formKey, preparedBy }) {
  return (
    <form key={formKey} action={preparePayroll} className="glass-card space-y-3 p-5">
      <h2 className="font-semibold text-brown">Prepare payroll batch</h2>
      <input name="period" className="input" placeholder="Period e.g. August 2026" required />
      <SubmitButton className="btn-primary" pendingText="Generating...">
        Generate batch for all salaried staff &amp; send to Founder
      </SubmitButton>
      <p className="text-xs text-gray-500">
        Prepared by {preparedBy}. Add default allowances or deductions from the Payroll page.
      </p>
    </form>
  );
}
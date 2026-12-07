import { cookies } from "next/headers";
import SubmitButton from "@/app/components/SubmitButton";
import { dismissTempPassword } from "../actions";

/**
 * Shows the password just created or reset on this page. It is read from a short-lived
 * httpOnly cookie (never the URL) and disappears after 5 minutes or when dismissed.
 */
export default function TempPasswordNotice() {
  const raw = cookies().get("lx_temp_pw")?.value;
  if (!raw) return null;

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data?.username || !data?.password) return null;

  return (
    <div className="glass-card space-y-3 border border-gold/50 p-5">
      <h2 className="font-display font-semibold text-brown">Password for @{data.username}</h2>
      <p className="select-all rounded-xl bg-cream px-4 py-3 font-mono text-lg tracking-wider text-brown">
        {data.password}
      </p>
      <p className="text-xs text-gray-500">
        Give this to the staff member privately; it is shown only here and disappears within
        5 minutes. They can change it in Settings after signing in.
      </p>
      <form action={dismissTempPassword}>
        <SubmitButton className="btn-primary" pendingText="Hiding...">
          Done, hide it
        </SubmitButton>
      </form>
    </div>
  );
}

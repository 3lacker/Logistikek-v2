import { signOut } from "@/lib/auth";
import { getSession } from "@/core/authorization/session";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await getSession();
  if (!session?.user.id) redirect("/connexion");

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900 sm:px-8">
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold">Compte connecté</h1>
        <p className="mt-2 text-sm text-slate-600">
          Vous êtes connecté. Voici les informations de votre compte.
        </p>
        <dl className="mt-6 divide-y divide-slate-100">
          <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm font-medium text-slate-500">Nom</dt>
            <dd className="break-all text-sm">{session.user.name ?? "—"}</dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm font-medium text-slate-500">Adresse email</dt>
            <dd className="break-all text-sm">{session.user.email ?? "—"}</dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm font-medium text-slate-500">Identifiant</dt>
            <dd className="break-all font-mono text-sm">{session.user.id}</dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm font-medium text-slate-500">Rôle</dt>
            <dd className="break-all text-sm">{session.user.role}</dd>
          </div>
          <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm font-medium text-slate-500">
              Permissions ({session.permissions.length})
            </dt>
            <dd className="flex flex-wrap gap-2">
              {session.permissions.length > 0 ? (
                session.permissions.map((permission) => (
                  <span
                    key={permission}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700"
                  >
                    {permission}
                  </span>
                ))
              ) : (
                <span className="text-sm text-slate-500">Aucune permission</span>
              )}
            </dd>
          </div>
        </dl>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/connexion" });
          }}
          className="mt-4"
        >
          <button className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700" type="submit">
            Se déconnecter
          </button>
        </form>
      </section>
    </main>
  );
}

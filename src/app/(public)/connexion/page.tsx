import { LoginTopLinks } from "@/modules/auth/components/LoginTopLinks";
import { LoginForm } from "@/modules/auth/forms/LoginForm";
import { getSession } from "@/core/authorization/session";
import { redirect } from "next/navigation";

export const metadata = {
    title: "Connexion - Logistikek Platform",
    description: "Connexion à votre espace métier Logistikek Delivery.",
};

export default async function LoginPage({
}: {}) {
    const session = await getSession();
    if (session?.user.id) redirect("/");

    return (
        <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4 sm:p-10">
                <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
                    <LoginTopLinks />

                    <div className="space-y-1.5">
                        <h2 className="text-xl font-bold">
                            Connexion à la plateforme
                        </h2>
                        <p className="text-xs text-slate-500">
                            Saisissez vos identifiants.
                        </p>
                    </div>

                    <LoginForm />
                </div>
        </main>
    );
}

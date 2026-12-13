"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Field,
    FieldGroup,
    FieldLabel,
    FieldError,
} from "@/components/ui/field";

import { loginAction } from "../actions";

export function LoginForm({ from }: { from?: string }) {
    const [state, formAction, pending] = useActionState(
        loginAction,
        { error: null }
    );

    return (
        <form action={formAction}>
            <Input type="hidden" name="from" value={from ?? ""} />

            <FieldGroup>
                <Field>
                    <FieldLabel htmlFor="email">
                        Adresse email
                    </FieldLabel>
                    <Input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        disabled={pending}
                        required
                    />
                </Field>

                <Field>
                    <FieldLabel htmlFor="password">
                        Mot de passe
                    </FieldLabel>
                    <Input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        disabled={pending}
                        required
                    />
                </Field>

                {state.error && (
                    <FieldError>{state.error}</FieldError>
                )}

                <Field>
                    <Button type="submit" disabled={pending}>
                        {pending && (
                            <Loader2 className="size-4 animate-spin" />
                        )}
                        {pending ? "Connexion..." : "Se connecter"}
                    </Button>
                </Field>
            </FieldGroup>
        </form>
    );
}